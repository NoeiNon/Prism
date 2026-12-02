import {
  ChannelType,
  PermissionFlagsBits,
  type Client,
  type Guild,
} from 'discord.js';
import type {
  GuildChannelInfo,
  GuildEmojiInfo,
  GuildMemberInfo,
  GuildRoleInfo,
} from '@lux-prism/shared';
import { isSendableGuildChannel } from '../bot/permissions.js';

export class GuildResourceService {
  constructor(private readonly client: Client) {}

  getGuildOrThrow(guildId: string): Guild {
    const guild = this.client.guilds.cache.get(guildId);
    if (!guild) {
      throw new Error('Lux Prism Guardian is not currently in this Discord guild or bot is offline');
    }
    return guild;
  }

  async listChannels(guildId: string): Promise<{
    channels: GuildChannelInfo[];
    categories: Array<{ id: string; name: string; position: number }>;
  }> {
    const guild = this.getGuildOrThrow(guildId);
    const allChannels = await guild.channels.fetch();
    const botMember = guild.members.me ?? (await guild.members.fetchMe());

    const categories: Array<{ id: string; name: string; position: number }> = [];
    const categoryNames = new Map<string, string>();

    for (const ch of allChannels.values()) {
      if (ch && ch.type === ChannelType.GuildCategory) {
        categoryNames.set(ch.id, ch.name);
        categories.push({ id: ch.id, name: ch.name, position: ch.position });
      }
    }
    categories.sort((a, b) => a.position - b.position);

    const channels: GuildChannelInfo[] = [];
    for (const ch of allChannels.values()) {
      if (!ch || !isSendableGuildChannel(ch)) continue;
      const perms = ch.permissionsFor(botMember);
      const isThread = ch.isThread();
      channels.push({
        id: ch.id,
        name: ch.name,
        type: ch.type,
        parentId: ch.parentId ?? null,
        parentName: ch.parentId ? categoryNames.get(ch.parentId) ?? null : null,
        position: 'rawPosition' in ch ? ch.rawPosition : 0,
        canSend: Boolean(
          perms?.has(PermissionFlagsBits.ViewChannel) &&
            perms?.has(isThread ? PermissionFlagsBits.SendMessagesInThreads : PermissionFlagsBits.SendMessages),
        ),
        canEmbed: Boolean(perms?.has(PermissionFlagsBits.EmbedLinks)),
        canManageWebhooks: Boolean(perms?.has(PermissionFlagsBits.ManageWebhooks)),
        canMentionEveryone: Boolean(perms?.has(PermissionFlagsBits.MentionEveryone)),
      });
    }

    channels.sort((a, b) => a.position - b.position);
    return { channels, categories };
  }

  async listRoles(guildId: string): Promise<GuildRoleInfo[]> {
    const guild = this.getGuildOrThrow(guildId);
    const roles = await guild.roles.fetch();
    return Array.from(roles.values())
      .filter((r) => r.id !== guild.id)
      .sort((a, b) => b.position - a.position)
      .map((r) => ({
        id: r.id,
        name: r.name,
        color: r.color,
        position: r.position,
        managed: r.managed,
        mentionable: r.mentionable,
        isAdmin:
          r.permissions.has(PermissionFlagsBits.Administrator) ||
          r.permissions.has(PermissionFlagsBits.ManageGuild),
      }));
  }

  async listEmojis(guildId: string): Promise<GuildEmojiInfo[]> {
    const guild = this.getGuildOrThrow(guildId);
    const emojis = await guild.emojis.fetch();
    return Array.from(emojis.values()).map((e) => ({
      id: e.id,
      name: e.name ?? 'emoji',
      animated: Boolean(e.animated),
      url: e.imageURL(),
    }));
  }

  async searchMembers(guildId: string, query = ''): Promise<GuildMemberInfo[]> {
    const guild = this.getGuildOrThrow(guildId);
    const trimmed = query.trim();
    const members = trimmed
      ? await guild.members.search({ query: trimmed, limit: 25 })
      : await guild.members.list({ limit: 25 });

    return Array.from(members.values()).map((m) => ({
      id: m.id,
      username: m.user.username,
      displayName: m.displayName,
      avatarUrl: m.user.displayAvatarURL({ size: 64 }),
      bot: m.user.bot,
    }));
  }
}
