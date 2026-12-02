import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type Guild,
  type GuildMember,
  type Interaction,
  type ModalSubmitInteraction,
  type Role,
  type RoleSelectMenuInteraction,
  type StringSelectMenuInteraction,
  type UserSelectMenuInteraction,
} from 'discord.js';
import { decodeBuiltInCustomId, type ComponentBindingAction } from '@lux-prism/shared';
import type { DbExecutor } from '../db/pool.js';
import type { ComponentBindingsRepository } from '../db/repositories/componentBindingsRepo.js';
import type { GuildSettingsRepository } from '../db/repositories/guildSettingsRepo.js';
import { safeErrorMessage } from '../security/redact.js';

export type InteractionDeps = {
  db: DbExecutor;
  bindingsRepo: ComponentBindingsRepository;
  settingsRepo: GuildSettingsRepository;
  logger: {
    info: (obj: unknown, msg?: string) => void;
    warn: (obj: unknown, msg?: string) => void;
    error: (obj: unknown, msg?: string) => void;
  };
};

const BUILT_IN_EPHEMERAL_MESSAGES: Record<string, { title: string; message: string }> = {
  welcome_ack: {
    title: '✨ Sanctuary Greeting',
    message: 'Welcome to **Lux Prism Sanctuary**! Check the rules and self-roles channels to get started.',
  },
  rules_accept: {
    title: '📜 Guild Charter Acknowledged',
    message: 'Your oath to uphold the **Lux Prism Royal Decrees** has been recorded.',
  },
  event_rsvp: {
    title: '🎟️ Event RSVP',
    message: 'You are marked as interested! Keep an eye on the staging hall when the event begins.',
  },
};

function isRoleSafeToSelfAssign(role: Role, botMember: GuildMember): { ok: boolean; reason?: string } {
  if (role.id === role.guild.id) {
    return { ok: false, reason: 'Cannot assign @everyone' };
  }
  if (role.managed) {
    return { ok: false, reason: `Role **${role.name}** is managed by an integration` };
  }
  if (role.position >= botMember.roles.highest.position) {
    return { ok: false, reason: `Role **${role.name}** is above or equal to Lux Prism Guardian's highest role` };
  }
  if (
    role.permissions.has(PermissionFlagsBits.Administrator) ||
    role.permissions.has(PermissionFlagsBits.ManageGuild) ||
    role.permissions.has(PermissionFlagsBits.ManageRoles) ||
    role.permissions.has(PermissionFlagsBits.ManageWebhooks) ||
    role.permissions.has(PermissionFlagsBits.BanMembers) ||
    role.permissions.has(PermissionFlagsBits.KickMembers)
  ) {
    return { ok: false, reason: `Role **${role.name}** has elevated staff permissions and cannot be self-assigned` };
  }
  return { ok: true };
}

async function resolveAction(
  deps: InteractionDeps,
  guildId: string,
  customId: string,
): Promise<ComponentBindingAction | null> {
  const stored = await deps.bindingsRepo.getByCustomId(guildId, customId);
  if (stored) {
    return stored.action;
  }
  return decodeBuiltInCustomId(customId);
}

export function createInteractionHandler(deps: InteractionDeps) {
  return async function handleInteraction(interaction: Interaction): Promise<void> {
    try {
      if (interaction.isChatInputCommand()) {
        await handleSlashCommand(interaction);
        return;
      }
      if (interaction.isButton()) {
        await handleButton(interaction, deps);
        return;
      }
      if (interaction.isStringSelectMenu()) {
        await handleStringSelect(interaction, deps);
        return;
      }
      if (interaction.isRoleSelectMenu()) {
        await handleRoleSelect(interaction, deps);
        return;
      }
      if (interaction.isUserSelectMenu()) {
        await handleUserSelect(interaction, deps);
        return;
      }
      if (interaction.isModalSubmit()) {
        await handleModalSubmit(interaction, deps);
      }
    } catch (err) {
      deps.logger.error({ err: safeErrorMessage(err) }, 'Interaction handler failed');
      if (interaction.isRepliable()) {
        const msg = 'An arcane disturbance occurred while processing this interaction.';
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp({ content: msg, ephemeral: true }).catch(() => undefined);
        } else {
          await interaction.reply({ content: msg, ephemeral: true }).catch(() => undefined);
        }
      }
    }
  };
}

async function handleSlashCommand(interaction: ChatInputCommandInteraction): Promise<void> {
  if (interaction.commandName === 'prism-status') {
    const embed = new EmbedBuilder()
      .setTitle('🔮 Lux Prism Guardian Status')
      .setColor(0x9333ea)
      .setDescription('The Message & Embed Builder system is online and guarding this realm.')
      .addFields(
        { name: 'Gateway Ping', value: `${interaction.client.ws.ping} ms`, inline: true },
        { name: 'Guilds Guarded', value: `${interaction.client.guilds.cache.size}`, inline: true },
      )
      .setTimestamp();
    await interaction.reply({ embeds: [embed], ephemeral: true });
  }
}

async function handleButton(interaction: ButtonInteraction, deps: InteractionDeps): Promise<void> {
  if (!interaction.guild || !interaction.member) {
    await interaction.reply({ content: 'This action can only be used inside a Discord server.', ephemeral: true });
    return;
  }

  const guild = interaction.guild;
  const member = await guild.members.fetch(interaction.user.id);
  const action = await resolveAction(deps, guild.id, interaction.customId);

  if (!action) {
    if (interaction.customId.startsWith('lpg:ephemeral:')) {
      const key = interaction.customId.slice('lpg:ephemeral:'.length);
      const preset = BUILT_IN_EPHEMERAL_MESSAGES[key];
      if (preset) {
        const embed = new EmbedBuilder()
          .setTitle(preset.title)
          .setDescription(preset.message)
          .setColor(0x9333ea);
        await interaction.reply({ embeds: [embed], ephemeral: true });
        return;
      }
    }
    await interaction.reply({
      content: 'This interactive component is not bound to an action in Guild Settings / Builder yet.',
      ephemeral: true,
    });
    return;
  }

  switch (action.kind) {
    case 'role_toggle':
    case 'role_add':
    case 'role_remove': {
      const botMember = guild.members.me ?? (await guild.members.fetchMe());
      const role = guild.roles.cache.get(action.roleId) ?? (await guild.roles.fetch(action.roleId).catch(() => null));
      if (!role) {
        await interaction.reply({ content: 'Configured role no longer exists in this server.', ephemeral: true });
        return;
      }
      const safety = isRoleSafeToSelfAssign(role, botMember);
      if (!safety.ok) {
        await interaction.reply({ content: safety.reason ?? 'Cannot assign this role.', ephemeral: true });
        return;
      }

      const hasRole = member.roles.cache.has(role.id);
      if (action.kind === 'role_add' || (action.kind === 'role_toggle' && !hasRole)) {
        await member.roles.add(role, 'Lux Prism Guardian component interaction');
        await interaction.reply({ content: `✨ Granted role **${role.name}**.`, ephemeral: true });
      } else if (action.kind === 'role_remove' || (action.kind === 'role_toggle' && hasRole)) {
        await member.roles.remove(role, 'Lux Prism Guardian component interaction');
        await interaction.reply({ content: `🌙 Removed role **${role.name}**.`, ephemeral: true });
      }
      return;
    }

    case 'ticket_open': {
      await openTicketChannel(interaction, guild, member, action.categoryLabel ?? 'support', action.welcomeMessage, deps);
      return;
    }

    case 'ticket_close': {
      await closeTicketChannel(interaction, guild, deps);
      return;
    }

    case 'suggestion_open': {
      const modal = new ModalBuilder()
        .setCustomId('lpg:modal:suggestion')
        .setTitle('Submit Sanctuary Suggestion');
      const titleInput = new TextInputBuilder()
        .setCustomId('suggestion_title')
        .setLabel('Suggestion Title')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(120)
        .setRequired(true);
      const bodyInput = new TextInputBuilder()
        .setCustomId('suggestion_body')
        .setLabel('Proposal Details')
        .setStyle(TextInputStyle.Paragraph)
        .setMaxLength(1500)
        .setRequired(true);
      modal.addComponents(
        new ActionRowBuilder<TextInputBuilder>().addComponents(titleInput),
        new ActionRowBuilder<TextInputBuilder>().addComponents(bodyInput),
      );
      await interaction.showModal(modal);
      return;
    }

    case 'suggestion_vote': {
      await handleSuggestionVote(interaction, guild.id, action.direction, deps);
      return;
    }

    case 'verify_roblox': {
      const modal = new ModalBuilder()
        .setCustomId('lpg:modal:roblox_verify')
        .setTitle('Roblox Realm Verification');
      const usernameInput = new TextInputBuilder()
        .setCustomId('roblox_username')
        .setLabel('Your Roblox Username')
        .setPlaceholder('e.g. Builderman')
        .setStyle(TextInputStyle.Short)
        .setMinLength(3)
        .setMaxLength(20)
        .setRequired(true);
      modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(usernameInput));
      await interaction.showModal(modal);
      return;
    }

    case 'ephemeral_reply': {
      const embed = new EmbedBuilder()
        .setTitle(action.title || '🔮 Lux Prism Guardian')
        .setDescription(action.message)
        .setColor(0x9333ea);
      await interaction.reply({ embeds: [embed], ephemeral: true });
      return;
    }

    default:
      await interaction.reply({ content: 'Action received.', ephemeral: true });
  }
}

async function openTicketChannel(
  interaction: ButtonInteraction,
  guild: Guild,
  member: GuildMember,
  categoryLabel: string,
  welcomeMessage: string | undefined,
  deps: InteractionDeps,
): Promise<void> {
  await interaction.deferReply({ ephemeral: true });
  const settings = await deps.settingsRepo.get(guild.id);
  const botMember = guild.members.me ?? (await guild.members.fetchMe());

  if (!botMember.permissions.has(PermissionFlagsBits.ManageChannels)) {
    await interaction.editReply('Lux Prism Guardian needs the **Manage Channels** permission to open ticket channels.');
    return;
  }

  const safeUser = member.user.username.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'user';
  const suffix = Math.floor(1000 + Math.random() * 9000);
  const channelName = `ticket-${safeUser}-${suffix}`;

  const overwrites = [
    {
      id: guild.id,
      deny: [PermissionFlagsBits.ViewChannel],
    },
    {
      id: member.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
      ],
    },
    {
      id: botMember.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.EmbedLinks,
      ],
    },
  ];

  if (settings.ticketSupportRoleId) {
    overwrites.push({
      id: settings.ticketSupportRoleId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles,
      ],
    });
  }

  const ticketChannel = await guild.channels.create({
    name: channelName,
    type: ChannelType.GuildText,
    parent: settings.ticketCategoryId ?? undefined,
    topic: `Lux Prism Ticket (${categoryLabel}) opened by ${member.user.tag} (${member.id})`,
    permissionOverwrites: overwrites,
  });

  const embed = new EmbedBuilder()
    .setTitle(`🎫 Ticket Opened — ${categoryLabel.toUpperCase()}`)
    .setColor(settings.defaultEmbedColor || 0x9333ea)
    .setDescription(
      welcomeMessage ||
        `Greetings <@${member.id}>. A Warden will attend to your **${categoryLabel}** inquiry shortly.\nPlease describe your request clearly below.`,
    )
    .setFooter({ text: `Ticket Owner ID: ${member.id}` })
    .setTimestamp();

  const closeRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId('lpg:ticket_close')
      .setLabel('Close Ticket')
      .setEmoji('🔒')
      .setStyle(ButtonStyle.Danger),
  );

  const supportPing = settings.ticketSupportRoleId ? `<@&${settings.ticketSupportRoleId}> ` : '';
  await ticketChannel.send({
    content: `${supportPing}<@${member.id}>`,
    embeds: [embed],
    components: [closeRow],
  });

  await interaction.editReply(`✨ Your private ticket chamber has been summoned: <#${ticketChannel.id}>`);
}

async function closeTicketChannel(
  interaction: ButtonInteraction,
  guild: Guild,
  deps: InteractionDeps,
): Promise<void> {
  const channel = interaction.channel;
  if (!channel || channel.type !== ChannelType.GuildText || !channel.name.startsWith('ticket-')) {
    await interaction.reply({ content: 'This button can only close a Lux Prism ticket channel.', ephemeral: true });
    return;
  }

  await interaction.reply({ content: '🔒 Closing this ticket chamber in 3 seconds...' });
  const settings = await deps.settingsRepo.get(guild.id);
  if (settings.ticketLogChannelId) {
    const logChannel = await guild.channels.fetch(settings.ticketLogChannelId).catch(() => null);
    if (logChannel && logChannel.isTextBased()) {
      const logEmbed = new EmbedBuilder()
        .setTitle('🔒 Ticket Closed')
        .setColor(0xd4af37)
        .addFields(
          { name: 'Channel', value: `#${channel.name}`, inline: true },
          { name: 'Closed By', value: `<@${interaction.user.id}>`, inline: true },
        )
        .setTimestamp();
      await logChannel.send({ embeds: [logEmbed] }).catch(() => undefined);
    }
  }

  setTimeout(() => {
    channel.delete(`Ticket closed by ${interaction.user.tag}`).catch(() => undefined);
  }, 3000);
}

async function handleSuggestionVote(
  interaction: ButtonInteraction,
  guildId: string,
  direction: 'up' | 'down',
  deps: InteractionDeps,
): Promise<void> {
  const messageId = interaction.message.id;
  const userId = interaction.user.id;

  const existing = await deps.db.query<{ vote: 'up' | 'down' }>(
    'SELECT vote FROM suggestion_votes WHERE guild_id = $1 AND message_id = $2 AND user_id = $3',
    [guildId, messageId, userId],
  );

  if (existing.rows[0]?.vote === direction) {
    await deps.db.query(
      'DELETE FROM suggestion_votes WHERE guild_id = $1 AND message_id = $2 AND user_id = $3',
      [guildId, messageId, userId],
    );
  } else {
    await deps.db.query(
      `INSERT INTO suggestion_votes (guild_id, message_id, user_id, vote)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (guild_id, message_id, user_id) DO UPDATE SET vote = EXCLUDED.vote`,
      [guildId, messageId, userId, direction],
    );
  }

  const countsRes = await deps.db.query<{ vote: 'up' | 'down'; total: string }>(
    'SELECT vote, COUNT(*)::text AS total FROM suggestion_votes WHERE guild_id = $1 AND message_id = $2 GROUP BY vote',
    [guildId, messageId],
  );

  let up = 0;
  let down = 0;
  for (const row of countsRes.rows) {
    if (row.vote === 'up') up = Number(row.total);
    if (row.vote === 'down') down = Number(row.total);
  }

  const voteRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId('lpg:suggestion_vote:up')
      .setLabel(`Support (${up})`)
      .setEmoji('👍')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId('lpg:suggestion_vote:down')
      .setLabel(`Oppose (${down})`)
      .setEmoji('👎')
      .setStyle(ButtonStyle.Danger),
  );

  await interaction.update({ components: [voteRow] });
}

async function handleStringSelect(interaction: StringSelectMenuInteraction, deps: InteractionDeps): Promise<void> {
  if (!interaction.guild) {
    await interaction.reply({ content: 'This menu can only be used in a server.', ephemeral: true });
    return;
  }

  const guild = interaction.guild;
  const member = await guild.members.fetch(interaction.user.id);
  const botMember = guild.members.me ?? (await guild.members.fetchMe());
  const action = await resolveAction(deps, guild.id, interaction.customId);
  const roleMap = action?.kind === 'role_select_menu' ? action.roleMap ?? {} : {};

  // Resolve values to role IDs if mapped, prefixed with "role:", or raw snowflake
  const resolvedRoleIds: string[] = [];
  for (const val of interaction.values) {
    const mapped = roleMap[val];
    if (mapped) {
      resolvedRoleIds.push(mapped);
    } else if (val.startsWith('role:')) {
      resolvedRoleIds.push(val.slice('role:'.length));
    } else if (/^\d{17,20}$/.test(val)) {
      resolvedRoleIds.push(val);
    }
  }

  if (resolvedRoleIds.length === 0) {
    await interaction.reply({
      content: `Selected: **${interaction.values.join(', ')}**. (Configure role IDs on option values or in component bindings to auto-assign roles.)`,
      ephemeral: true,
    });
    return;
  }

  const added: string[] = [];
  const skipped: string[] = [];
  for (const roleId of resolvedRoleIds) {
    const role = guild.roles.cache.get(roleId) ?? (await guild.roles.fetch(roleId).catch(() => null));
    if (!role) continue;
    const safety = isRoleSafeToSelfAssign(role, botMember);
    if (!safety.ok) {
      skipped.push(role.name);
      continue;
    }
    if (!member.roles.cache.has(role.id)) {
      await member.roles.add(role, 'Lux Prism StringSelect role menu');
      added.push(role.name);
    }
  }

  const lines: string[] = [];
  if (added.length > 0) lines.push(`✨ Added roles: **${added.join(', ')}**`);
  if (skipped.length > 0) lines.push(`⚠️ Restricted roles skipped: **${skipped.join(', ')}**`);
  if (lines.length === 0) lines.push('Your selected roles are already active.');

  await interaction.reply({ content: lines.join('\n'), ephemeral: true });
}

async function handleRoleSelect(interaction: RoleSelectMenuInteraction, deps: InteractionDeps): Promise<void> {
  if (!interaction.guild) {
    await interaction.reply({ content: 'This role menu can only be used in a server.', ephemeral: true });
    return;
  }

  const guild = interaction.guild;
  const member = await guild.members.fetch(interaction.user.id);
  const botMember = guild.members.me ?? (await guild.members.fetchMe());
  const settings = await deps.settingsRepo.get(guild.id);
  const action = await resolveAction(deps, guild.id, interaction.customId);

  const allowList =
    action?.kind === 'role_picker' && action.allowedRoleIds && action.allowedRoleIds.length > 0
      ? action.allowedRoleIds
      : settings.selfAssignableRoleIds;

  if (allowList.length === 0) {
    await interaction.reply({
      content:
        'No self-assignable roles are configured yet. An administrator must allowlist roles in **Guild Settings → Self-Assignable Roles** before members can self-assign via Role Select Menus.',
      ephemeral: true,
    });
    return;
  }

  const allowedSet = new Set(allowList);
  const added: string[] = [];
  const denied: string[] = [];

  for (const selected of interaction.roles.values()) {
    const role = guild.roles.cache.get(selected.id) ?? (await guild.roles.fetch(selected.id).catch(() => null));
    if (!role) continue;
    if (!allowedSet.has(role.id)) {
      denied.push(role.name);
      continue;
    }
    const safety = isRoleSafeToSelfAssign(role, botMember);
    if (!safety.ok) {
      denied.push(role.name);
      continue;
    }
    if (!member.roles.cache.has(role.id)) {
      await member.roles.add(role, 'Lux Prism RoleSelect menu');
      added.push(role.name);
    }
  }

  const summary: string[] = [];
  if (added.length > 0) summary.push(`✨ Granted: **${added.join(', ')}**`);
  if (denied.length > 0) summary.push(`🛡️ Not self-assignable: **${denied.join(', ')}**`);
  if (summary.length === 0) summary.push('No role changes were applied.');

  await interaction.reply({ content: summary.join('\n'), ephemeral: true });
}

async function handleUserSelect(interaction: UserSelectMenuInteraction, deps: InteractionDeps): Promise<void> {
  if (!interaction.guild) {
    await interaction.reply({ content: 'This user menu can only be used in a server.', ephemeral: true });
    return;
  }

  const action = await resolveAction(deps, interaction.guild.id, interaction.customId);
  const mode = action?.kind === 'user_picker' ? action.mode ?? 'inspect' : 'inspect';
  const selectedUsers = Array.from(interaction.users.values());

  if (mode === 'ticket_add' && interaction.channel?.type === ChannelType.GuildText && interaction.channel.name.startsWith('ticket-')) {
    for (const user of selectedUsers) {
      await interaction.channel.permissionOverwrites.edit(user.id, {
        ViewChannel: true,
        SendMessages: true,
        ReadMessageHistory: true,
      });
    }
    await interaction.reply({
      content: `✨ Added ${selectedUsers.map((u) => `<@${u.id}>`).join(', ')} to this ticket channel.`,
      ephemeral: true,
    });
    return;
  }

  const lines: string[] = [];
  for (const user of selectedUsers.slice(0, 5)) {
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    const joined = member?.joinedTimestamp ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>` : 'Unknown';
    const rolesCount = member ? Math.max(0, member.roles.cache.size - 1) : 0;
    lines.push(`• <@${user.id}> (\`${user.tag}\`) — Joined: ${joined}, Roles: **${rolesCount}**`);
  }

  const embed = new EmbedBuilder()
    .setTitle('👤 Selected Realm Members')
    .setDescription(lines.join('\n') || 'No users selected.')
    .setColor(0x9333ea);
  await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleModalSubmit(interaction: ModalSubmitInteraction, deps: InteractionDeps): Promise<void> {
  if (!interaction.guild) {
    await interaction.reply({ content: 'Modals must be submitted inside a server.', ephemeral: true });
    return;
  }

  const guild = interaction.guild;
  const settings = await deps.settingsRepo.get(guild.id);

  if (interaction.customId === 'lpg:modal:suggestion') {
    const title = interaction.fields.getTextInputValue('suggestion_title').trim();
    const body = interaction.fields.getTextInputValue('suggestion_body').trim();

    const targetChannelId = settings.suggestionChannelId ?? interaction.channelId;
    const channel = targetChannelId ? await guild.channels.fetch(targetChannelId).catch(() => null) : null;
    if (!channel || !channel.isTextBased()) {
      await interaction.reply({ content: 'Suggestion destination channel is unavailable.', ephemeral: true });
      return;
    }

    const embed = new EmbedBuilder()
      .setTitle(`💡 ${title}`)
      .setDescription(body)
      .setColor(0x10b981)
      .setAuthor({
        name: interaction.user.tag,
        iconURL: interaction.user.displayAvatarURL(),
      })
      .setFooter({ text: 'Vote using the buttons below • Lux Prism Suggestion Sanctum' })
      .setTimestamp();

    const voteRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId('lpg:suggestion_vote:up')
        .setLabel('Support (0)')
        .setEmoji('👍')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('lpg:suggestion_vote:down')
        .setLabel('Oppose (0)')
        .setEmoji('👎')
        .setStyle(ButtonStyle.Danger),
    );

    const posted = await channel.send({ embeds: [embed], components: [voteRow] });
    await interaction.reply({
      content: `✨ Your suggestion has been inscribed in <#${channel.id}> (${posted.url}).`,
      ephemeral: true,
    });
    return;
  }

  if (interaction.customId === 'lpg:modal:roblox_verify') {
    const username = interaction.fields.getTextInputValue('roblox_username').trim();
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
      await interaction.reply({
        content: 'Invalid Roblox username format. Usernames must be 3-20 alphanumeric or underscore characters.',
        ephemeral: true,
      });
      return;
    }

    await interaction.deferReply({ ephemeral: true });

    let robloxProfile: { id: number; name: string; displayName: string } | null = null;
    try {
      const resp = await fetch('https://users.roblox.com/v1/usernames/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usernames: [username], excludeBannedUsers: true }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as { data?: Array<{ id: number; name: string; displayName: string }> };
        robloxProfile = json.data?.[0] ?? null;
      }
    } catch {
      // Network check fallback handled below
    }

    if (!robloxProfile) {
      await interaction.editReply(
        `⚠️ Could not verify Roblox account **${username}**. Confirm the spelling and ensure the account is active.`,
      );
      return;
    }

    const member = await guild.members.fetch(interaction.user.id);
    let roleNote = 'Configure a **Verified Role** in Guild Settings to grant it automatically.';
    if (settings.verifiedRoleId) {
      const role = guild.roles.cache.get(settings.verifiedRoleId) ?? (await guild.roles.fetch(settings.verifiedRoleId).catch(() => null));
      const botMember = guild.members.me ?? (await guild.members.fetchMe());
      if (role && isRoleSafeToSelfAssign(role, botMember).ok) {
        await member.roles.add(role, `Roblox verified as ${robloxProfile.name} (${robloxProfile.id})`);
        roleNote = `Granted role **${role.name}**.`;
      }
    }

    if (settings.verificationLogChannelId) {
      const logChannel = await guild.channels.fetch(settings.verificationLogChannelId).catch(() => null);
      if (logChannel && logChannel.isTextBased()) {
        const logEmbed = new EmbedBuilder()
          .setTitle('🛡️ Roblox Verification Completed')
          .setColor(0x10b981)
          .addFields(
            { name: 'Discord Member', value: `<@${member.id}> (\`${member.user.tag}\`)`, inline: true },
            { name: 'Roblox Account', value: `[${robloxProfile.name}](https://www.roblox.com/users/${robloxProfile.id}/profile) (\`${robloxProfile.id}\`)`, inline: true },
          )
          .setTimestamp();
        await logChannel.send({ embeds: [logEmbed] }).catch(() => undefined);
      }
    }

    await interaction.editReply(
      `🛡️ Verified as Roblox user **${robloxProfile.displayName}** (\`@${robloxProfile.name}\`, ID \`${robloxProfile.id}\`).\n${roleNote}`,
    );
  }
}
