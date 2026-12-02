import { ChannelType, type Client } from 'discord.js';
import type { WebhookSummary } from '@lux-prism/shared';
import { assertBotChannelPermissions, DiscordPermissionError } from '../bot/permissions.js';
import type { WebhooksRepository } from '../db/repositories/webhooksRepo.js';

export class WebhookService {
  constructor(
    private readonly client: Client,
    private readonly webhooksRepo: WebhooksRepository,
  ) {}

  private getGuildOrThrow(guildId: string) {
    const guild = this.client.guilds.cache.get(guildId);
    if (!guild) {
      throw new DiscordPermissionError('Lux Prism Guardian is not connected to this guild', 404);
    }
    return guild;
  }

  async listAndSyncGuildWebhooks(guildId: string): Promise<WebhookSummary[]> {
    const guild = this.getGuildOrThrow(guildId);
    try {
      const discordWebhooks = await guild.fetchWebhooks();
      for (const wh of discordWebhooks.values()) {
        if (!wh.token || !wh.channelId) continue;
        const ch = guild.channels.cache.get(wh.channelId);
        await this.webhooksRepo.upsertWebhook({
          guildId,
          channelId: wh.channelId,
          channelName: ch?.name ?? 'unknown',
          discordWebhookId: wh.id,
          name: wh.name,
          avatarUrl: wh.avatarURL() ?? null,
          token: wh.token,
          createdBy: wh.owner?.id ?? null,
        });
      }
    } catch {
      // If bot lacks global ManageWebhooks in some channels, still return stored DB webhooks
    }
    return this.webhooksRepo.listByGuild(guildId);
  }

  async createWebhook(params: {
    guildId: string;
    channelId: string;
    name: string;
    avatarUrl?: string | null;
    userId: string;
  }): Promise<WebhookSummary> {
    const guild = this.getGuildOrThrow(params.guildId);
    const channel = await assertBotChannelPermissions(guild, params.channelId, {
      requireManageWebhooks: true,
    });

    if (
      channel.type !== ChannelType.GuildText &&
      channel.type !== ChannelType.GuildAnnouncement
    ) {
      throw new DiscordPermissionError(
        'Discord webhooks can only be created on standard Text or Announcement channels (not threads)',
        400,
      );
    }

    const created = await channel.createWebhook({
      name: params.name.trim(),
      avatar: params.avatarUrl?.trim() || undefined,
      reason: `Created via Lux Prism Guardian Dashboard by ${params.userId}`,
    });

    if (!created.token) {
      throw new DiscordPermissionError('Discord did not return a webhook token', 502);
    }

    return this.webhooksRepo.upsertWebhook({
      guildId: params.guildId,
      channelId: channel.id,
      channelName: channel.name,
      discordWebhookId: created.id,
      name: created.name,
      avatarUrl: created.avatarURL() ?? params.avatarUrl ?? null,
      token: created.token,
      createdBy: params.userId,
    });
  }

  async updateWebhookProfile(params: {
    guildId: string;
    id: string;
    name?: string;
    avatarUrl?: string | null;
  }): Promise<WebhookSummary> {
    const creds = await this.webhooksRepo.getCredentialsById(params.id, params.guildId);
    if (!creds) {
      throw new DiscordPermissionError('Webhook not found', 404);
    }

    const guild = this.getGuildOrThrow(params.guildId);
    const channel = await assertBotChannelPermissions(guild, creds.summary.channelId, {
      requireManageWebhooks: true,
    });

    const webhooks = await guild.fetchWebhooks();
    const target = webhooks.get(creds.summary.discordWebhookId);
    if (!target) {
      throw new DiscordPermissionError('Webhook no longer exists on Discord', 404);
    }

    const edited = await target.edit({
      name: params.name?.trim() || creds.summary.name,
      avatar: params.avatarUrl === '' || params.avatarUrl === null ? null : params.avatarUrl,
      reason: 'Updated via Lux Prism Guardian Dashboard',
    });

    const updated = await this.webhooksRepo.updateMetadata(params.id, params.guildId, {
      name: edited.name,
      avatarUrl: edited.avatarURL() ?? null,
      channelName: channel.name,
    });

    if (!updated) {
      throw new Error('Failed to update webhook metadata');
    }
    return updated;
  }

  async deleteWebhook(params: { guildId: string; id: string }): Promise<void> {
    const creds = await this.webhooksRepo.getCredentialsById(params.id, params.guildId);
    if (!creds) {
      throw new DiscordPermissionError('Webhook not found', 404);
    }

    const guild = this.getGuildOrThrow(params.guildId);
    const webhooks = await guild.fetchWebhooks().catch(() => null);
    const target = webhooks?.get(creds.summary.discordWebhookId);
    if (target) {
      await target.delete('Deleted via Lux Prism Guardian Dashboard').catch((err) => {
        const code = (err as { code?: number })?.code;
        if (code !== 10015) throw err; // 10015 = Unknown Webhook
      });
    }

    await this.webhooksRepo.deleteById(params.id, params.guildId);
  }
}
