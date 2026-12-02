import {
  ChannelType,
  PermissionFlagsBits,
  type Client,
  type Guild,
  type GuildBasedChannel,
  type GuildTextBasedChannel,
} from 'discord.js';
import type { GuildSettings } from '@lux-prism/shared';
import type { OAuthGuildSnapshot } from '../db/repositories/sessionsRepo.js';

export class DiscordPermissionError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 403,
  ) {
    super(message);
    this.name = 'DiscordPermissionError';
  }
}

export function isSendableGuildChannel(channel: GuildBasedChannel | null | undefined): channel is GuildTextBasedChannel {
  if (!channel) return false;
  return (
    channel.type === ChannelType.GuildText ||
    channel.type === ChannelType.GuildAnnouncement ||
    channel.type === ChannelType.PublicThread ||
    channel.type === ChannelType.PrivateThread ||
    channel.type === ChannelType.AnnouncementThread
  );
}

export async function resolveSendableChannel(
  guild: Guild,
  channelId: string,
): Promise<GuildTextBasedChannel> {
  const cached = guild.channels.cache.get(channelId);
  const channel = cached ?? (await guild.channels.fetch(channelId).catch(() => null));
  if (!isSendableGuildChannel(channel)) {
    throw new DiscordPermissionError(
      'Destination channel does not exist in this guild or does not support text messages',
      400,
    );
  }
  return channel;
}

export async function assertBotChannelPermissions(
  guild: Guild,
  channelId: string,
  requirements: {
    requireSend?: boolean;
    requireEmbeds?: boolean;
    requireManageWebhooks?: boolean;
  },
): Promise<GuildTextBasedChannel> {
  const channel = await resolveSendableChannel(guild, channelId);
  const botMember = guild.members.me ?? (await guild.members.fetchMe());
  const perms = channel.permissionsFor(botMember);

  if (!perms) {
    throw new DiscordPermissionError('Unable to evaluate bot permissions in the target channel', 403);
  }

  const missing: string[] = [];
  if (!perms.has(PermissionFlagsBits.ViewChannel)) {
    missing.push('ViewChannel');
  }
  if (requirements.requireSend) {
    const isThread =
      channel.type === ChannelType.PublicThread ||
      channel.type === ChannelType.PrivateThread ||
      channel.type === ChannelType.AnnouncementThread;
    const sendFlag = isThread
      ? PermissionFlagsBits.SendMessagesInThreads
      : PermissionFlagsBits.SendMessages;
    if (!perms.has(sendFlag)) {
      missing.push(isThread ? 'SendMessagesInThreads' : 'SendMessages');
    }
  }
  if (requirements.requireEmbeds && !perms.has(PermissionFlagsBits.EmbedLinks)) {
    missing.push('EmbedLinks');
  }
  if (requirements.requireManageWebhooks && !perms.has(PermissionFlagsBits.ManageWebhooks)) {
    missing.push('ManageWebhooks');
  }

  if (missing.length > 0) {
    throw new DiscordPermissionError(
      `Lux Prism Guardian is missing required permissions in #${channel.name}: ${missing.join(', ')}`,
      403,
    );
  }

  return channel;
}

export function hasOAuthAdminPermission(guild: OAuthGuildSnapshot): boolean {
  if (guild.owner) return true;
  try {
    const perms = BigInt(guild.permissions);
    const admin = PermissionFlagsBits.Administrator;
    const manageGuild = PermissionFlagsBits.ManageGuild;
    return (perms & admin) === admin || (perms & manageGuild) === manageGuild;
  } catch {
    return false;
  }
}

export async function isUserAuthorizedGuildAdmin(params: {
  client: Client;
  guildId: string;
  userId: string;
  oauthGuilds: OAuthGuildSnapshot[];
  settings: GuildSettings;
  superAdminIds: string[];
}): Promise<boolean> {
  if (params.superAdminIds.includes(params.userId)) {
    return true;
  }

  const oauthMatch = params.oauthGuilds.find((g) => g.id === params.guildId);
  if (oauthMatch && hasOAuthAdminPermission(oauthMatch)) {
    return true;
  }

  const guild = params.client.guilds.cache.get(params.guildId);
  if (!guild) {
    return false;
  }

  const member = await guild.members.fetch(params.userId).catch(() => null);
  if (!member) {
    return false;
  }

  if (
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    member.permissions.has(PermissionFlagsBits.ManageGuild)
  ) {
    return true;
  }

  if (params.settings.adminRoleIds.length > 0) {
    return params.settings.adminRoleIds.some((roleId) => member.roles.cache.has(roleId));
  }

  return false;
}
