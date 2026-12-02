import {
  EmbedBuilder,
  WebhookClient,
  type Client,
  type Message,
} from 'discord.js';
import {
  toDiscordApiPayload,
  validateMessagePayload,
  type MessagePayload,
  type SentMessageRecord,
} from '@lux-prism/shared';
import { assertBotChannelPermissions, DiscordPermissionError, resolveSendableChannel } from '../bot/permissions.js';
import type { MessagesRepository } from '../db/repositories/messagesRepo.js';
import type { WebhooksRepository } from '../db/repositories/webhooksRepo.js';
import type { GuildSettingsRepository } from '../db/repositories/guildSettingsRepo.js';
import { safeErrorMessage } from '../security/redact.js';

export class DiscordMessageService {
  constructor(
    private readonly client: Client,
    private readonly messagesRepo: MessagesRepository,
    private readonly webhooksRepo: WebhooksRepository,
    private readonly settingsRepo: GuildSettingsRepository,
  ) {}

  private getGuildOrThrow(guildId: string) {
    const guild = this.client.guilds.cache.get(guildId);
    if (!guild) {
      throw new DiscordPermissionError('Lux Prism Guardian is not connected to this guild', 404);
    }
    return guild;
  }

  async sendMessage(params: {
    guildId: string;
    channelId: string;
    senderType: 'bot' | 'webhook';
    webhookId?: string | null;
    payload: MessagePayload;
    userId: string;
    userTag: string;
  }): Promise<SentMessageRecord> {
    const validation = validateMessagePayload(params.payload, { requireBody: true });
    if (!validation.valid || !validation.data) {
      const firstErr = validation.issues[0];
      throw new DiscordPermissionError(
        `Invalid Discord message payload (${firstErr?.path}: ${firstErr?.message})`,
        400,
      );
    }

    const validatedPayload = validation.data;
    const guild = this.getGuildOrThrow(params.guildId);
    const hasEmbeds = Boolean(validatedPayload.embeds && validatedPayload.embeds.length > 0);

    if (params.senderType === 'webhook') {
      if (!params.webhookId) {
        throw new DiscordPermissionError('webhookId is required when sending via webhook', 400);
      }
      const creds = await this.webhooksRepo.getCredentialsById(params.webhookId, params.guildId);
      if (!creds) {
        throw new DiscordPermissionError('Configured webhook not found for this guild', 404);
      }

      const channel = await resolveSendableChannel(guild, creds.summary.channelId);
      const webhookClient = new WebhookClient({
        id: creds.summary.discordWebhookId,
        token: creds.token,
      });

      try {
        const apiBody = toDiscordApiPayload(validatedPayload, 'webhook');
        const sent = await webhookClient.send(apiBody as Parameters<WebhookClient['send']>[0]);
        const jumpUrl = `https://discord.com/channels/${params.guildId}/${creds.summary.channelId}/${sent.id}`;

        const record = await this.messagesRepo.create({
          guildId: params.guildId,
          channelId: creds.summary.channelId,
          channelName: channel.name,
          discordMessageId: sent.id,
          senderType: 'webhook',
          webhookId: creds.summary.id,
          webhookName: validatedPayload.username || creds.summary.name,
          payload: validatedPayload,
          jumpUrl,
          createdBy: params.userId,
          createdByTag: params.userTag,
        });

        await this.logAuditEvent(params.guildId, 'Message Sent via Webhook', channel.id, params.userId, jumpUrl);
        return record;
      } finally {
        webhookClient.destroy();
      }
    }

    // Bot sending mode
    const channel = await assertBotChannelPermissions(guild, params.channelId, {
      requireSend: true,
      requireEmbeds: hasEmbeds,
    });

    const apiBody = toDiscordApiPayload(validatedPayload, 'bot');
    const sent: Message = await channel.send(apiBody as Parameters<typeof channel.send>[0]);

    const record = await this.messagesRepo.create({
      guildId: params.guildId,
      channelId: channel.id,
      channelName: channel.name,
      discordMessageId: sent.id,
      senderType: 'bot',
      webhookId: null,
      webhookName: null,
      payload: validatedPayload,
      jumpUrl: sent.url,
      createdBy: params.userId,
      createdByTag: params.userTag,
    });

    await this.logAuditEvent(params.guildId, 'Message Sent via Bot', channel.id, params.userId, sent.url);
    return record;
  }

  async editMessage(params: {
    guildId: string;
    recordId: string;
    payload: MessagePayload;
    userId: string;
  }): Promise<SentMessageRecord> {
    const existing = await this.messagesRepo.getById(params.recordId, params.guildId);
    if (!existing) {
      throw new DiscordPermissionError('Sent message record not found', 404);
    }
    if (existing.status === 'deleted') {
      throw new DiscordPermissionError('Cannot edit a message that has already been deleted', 400);
    }

    const validation = validateMessagePayload(params.payload, { requireBody: true });
    if (!validation.valid || !validation.data) {
      const firstErr = validation.issues[0];
      throw new DiscordPermissionError(
        `Invalid Discord message payload (${firstErr?.path}: ${firstErr?.message})`,
        400,
      );
    }
    const validatedPayload = validation.data;
    const guild = this.getGuildOrThrow(params.guildId);

    if (existing.senderType === 'webhook') {
      if (!existing.webhookId) {
        throw new DiscordPermissionError('Original webhook record is no longer linked', 400);
      }
      const creds = await this.webhooksRepo.getCredentialsById(existing.webhookId, params.guildId);
      if (!creds) {
        throw new DiscordPermissionError('Webhook credentials no longer exist', 404);
      }
      const webhookClient = new WebhookClient({
        id: creds.summary.discordWebhookId,
        token: creds.token,
      });
      try {
        const apiBody = toDiscordApiPayload(validatedPayload, 'webhook');
        await webhookClient.editMessage(
          existing.discordMessageId,
          apiBody as Parameters<WebhookClient['editMessage']>[1],
        );
      } finally {
        webhookClient.destroy();
      }
    } else {
      const channel = await assertBotChannelPermissions(guild, existing.channelId, {
        requireSend: true,
        requireEmbeds: Boolean(validatedPayload.embeds && validatedPayload.embeds.length > 0),
      });
      const apiBody = toDiscordApiPayload(validatedPayload, 'bot');
      await channel.messages.edit(
        existing.discordMessageId,
        apiBody as Parameters<typeof channel.messages.edit>[1],
      );
    }

    const updated = await this.messagesRepo.markEdited(existing.id, params.guildId, validatedPayload);
    if (!updated) {
      throw new Error('Failed to update message history record');
    }

    await this.logAuditEvent(
      params.guildId,
      `Message Edited (${existing.senderType})`,
      existing.channelId,
      params.userId,
      existing.jumpUrl,
    );
    return updated;
  }

  async deleteMessage(params: {
    guildId: string;
    recordId: string;
    userId: string;
  }): Promise<SentMessageRecord> {
    const existing = await this.messagesRepo.getById(params.recordId, params.guildId);
    if (!existing) {
      throw new DiscordPermissionError('Sent message record not found', 404);
    }
    if (existing.status === 'deleted') {
      return existing;
    }

    const guild = this.getGuildOrThrow(params.guildId);

    if (existing.senderType === 'webhook' && existing.webhookId) {
      const creds = await this.webhooksRepo.getCredentialsById(existing.webhookId, params.guildId);
      if (creds) {
        const webhookClient = new WebhookClient({
          id: creds.summary.discordWebhookId,
          token: creds.token,
        });
        try {
          await webhookClient.deleteMessage(existing.discordMessageId).catch((err) => {
            const code = (err as { code?: number })?.code;
            // 10008 = Unknown Message (already deleted in Discord)
            if (code !== 10008) throw err;
          });
        } finally {
          webhookClient.destroy();
        }
      }
    } else {
      const channel = await resolveSendableChannel(guild, existing.channelId);
      await channel.messages.delete(existing.discordMessageId).catch((err) => {
        const code = (err as { code?: number })?.code;
        if (code !== 10008) throw err;
      });
    }

    const updated = await this.messagesRepo.markDeleted(existing.id, params.guildId);
    if (!updated) {
      throw new Error('Failed to update message history record');
    }

    await this.logAuditEvent(
      params.guildId,
      `Message Deleted (${existing.senderType})`,
      existing.channelId,
      params.userId,
    );
    return updated;
  }

  async duplicateMessage(params: {
    guildId: string;
    recordId: string;
    targetChannelId?: string;
    userId: string;
    userTag: string;
  }): Promise<SentMessageRecord> {
    const existing = await this.messagesRepo.getById(params.recordId, params.guildId);
    if (!existing) {
      throw new DiscordPermissionError('Message record not found', 404);
    }

    return this.sendMessage({
      guildId: params.guildId,
      channelId: params.targetChannelId || existing.channelId,
      senderType: existing.senderType,
      webhookId: existing.webhookId,
      payload: existing.payload,
      userId: params.userId,
      userTag: params.userTag,
    });
  }

  private async logAuditEvent(
    guildId: string,
    action: string,
    channelId: string,
    userId: string,
    jumpUrl?: string,
  ): Promise<void> {
    try {
      const settings = await this.settingsRepo.get(guildId);
      if (!settings.auditLogChannelId) return;
      const guild = this.client.guilds.cache.get(guildId);
      if (!guild) return;
      const logChannel = await guild.channels.fetch(settings.auditLogChannelId).catch(() => null);
      if (!logChannel || !logChannel.isTextBased()) return;

      const embed = new EmbedBuilder()
        .setTitle(`🔮 ${action}`)
        .setColor(0x9333ea)
        .addFields(
          { name: 'Administrator', value: `<@${userId}>`, inline: true },
          { name: 'Channel', value: `<#${channelId}>`, inline: true },
        )
        .setTimestamp();

      if (jumpUrl) {
        embed.addFields({ name: 'Message Link', value: `[Jump to Message](${jumpUrl})`, inline: false });
      }
      await logChannel.send({ embeds: [embed] });
    } catch (err) {
      // Never fail main action because of optional audit logging
      console.warn('Audit log skipped:', safeErrorMessage(err));
    }
  }
}
