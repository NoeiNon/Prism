export type EmbedFieldData = {
  name: string;
  value: string;
  inline?: boolean;
};

export type EmbedAuthorData = {
  name: string;
  url?: string;
  icon_url?: string;
};

export type EmbedFooterData = {
  text: string;
  icon_url?: string;
};

export type EmbedMediaData = {
  url: string;
};

export type EmbedData = {
  title?: string;
  description?: string;
  url?: string;
  color?: number;
  timestamp?: string;
  footer?: EmbedFooterData;
  thumbnail?: EmbedMediaData;
  image?: EmbedMediaData;
  author?: EmbedAuthorData;
  fields?: EmbedFieldData[];
};

export type ComponentEmojiData = {
  id?: string;
  name?: string;
  animated?: boolean;
};

export type ButtonStyle = 1 | 2 | 3 | 4 | 5;

export type ButtonComponentData = {
  type: 2;
  style: ButtonStyle;
  label?: string;
  emoji?: ComponentEmojiData;
  custom_id?: string;
  url?: string;
  disabled?: boolean;
};

export type SelectOptionData = {
  label: string;
  value: string;
  description?: string;
  emoji?: ComponentEmojiData;
  default?: boolean;
};

export type StringSelectComponentData = {
  type: 3;
  custom_id: string;
  placeholder?: string;
  min_values?: number;
  max_values?: number;
  disabled?: boolean;
  options: SelectOptionData[];
};

export type UserSelectComponentData = {
  type: 5;
  custom_id: string;
  placeholder?: string;
  min_values?: number;
  max_values?: number;
  disabled?: boolean;
};

export type RoleSelectComponentData = {
  type: 6;
  custom_id: string;
  placeholder?: string;
  min_values?: number;
  max_values?: number;
  disabled?: boolean;
};

export type MessageComponentData =
  | ButtonComponentData
  | StringSelectComponentData
  | UserSelectComponentData
  | RoleSelectComponentData;

export type ActionRowData = {
  type: 1;
  components: MessageComponentData[];
};

export type AllowedMentionsParseType = 'users' | 'roles' | 'everyone';

export type AllowedMentionsData = {
  parse?: AllowedMentionsParseType[];
  users?: string[];
  roles?: string[];
  replied_user?: boolean;
};

export type MessagePayload = {
  content?: string;
  username?: string;
  avatar_url?: string;
  embeds?: EmbedData[];
  components?: ActionRowData[];
  allowed_mentions?: AllowedMentionsData;
};

export type ValidationIssue = {
  path: string;
  message: string;
};

export type ComponentBindingAction =
  | { kind: 'role_toggle'; roleId: string }
  | { kind: 'role_add'; roleId: string }
  | { kind: 'role_remove'; roleId: string }
  | { kind: 'ticket_open'; categoryLabel?: string; welcomeMessage?: string }
  | { kind: 'ticket_close' }
  | { kind: 'suggestion_open' }
  | { kind: 'suggestion_vote'; direction: 'up' | 'down' }
  | { kind: 'verify_roblox' }
  | { kind: 'ephemeral_reply'; title?: string; message: string }
  | { kind: 'role_select_menu'; exclusive?: boolean; roleMap?: Record<string, string> }
  | { kind: 'role_picker'; allowedRoleIds?: string[] }
  | { kind: 'user_picker'; mode?: 'inspect' | 'ticket_add' };

export type ComponentBindingRecord = {
  id: string;
  guildId: string;
  customId: string;
  componentType: 2 | 3 | 5 | 6;
  action: ComponentBindingAction;
  createdAt: string;
  updatedAt: string;
};

export type TemplateCategory =
  | 'onboarding'
  | 'governance'
  | 'announcements'
  | 'community'
  | 'panels'
  | 'custom';

export type MessageTemplate = {
  id: string;
  guildId: string | null;
  slug: string;
  name: string;
  description: string;
  category: TemplateCategory;
  isSystem: boolean;
  payload: MessagePayload;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type WebhookSummary = {
  id: string;
  guildId: string;
  channelId: string;
  channelName: string;
  discordWebhookId: string;
  name: string;
  avatarUrl: string | null;
  hasToken: boolean;
  tokenHint: string;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SentMessageRecord = {
  id: string;
  guildId: string;
  channelId: string;
  channelName: string;
  discordMessageId: string;
  senderType: 'bot' | 'webhook';
  webhookId: string | null;
  webhookName: string | null;
  payload: MessagePayload;
  status: 'sent' | 'edited' | 'deleted';
  jumpUrl: string;
  createdBy: string;
  createdByTag: string | null;
  createdAt: string;
  updatedAt: string;
};

export type GuildSettings = {
  guildId: string;
  adminRoleIds: string[];
  selfAssignableRoleIds: string[];
  ticketCategoryId: string | null;
  ticketSupportRoleId: string | null;
  ticketLogChannelId: string | null;
  suggestionChannelId: string | null;
  verifiedRoleId: string | null;
  verificationLogChannelId: string | null;
  auditLogChannelId: string | null;
  defaultEmbedColor: number;
  updatedAt: string;
};

export type GuildChannelInfo = {
  id: string;
  name: string;
  type: number;
  parentId: string | null;
  parentName: string | null;
  position: number;
  canSend: boolean;
  canEmbed: boolean;
  canManageWebhooks: boolean;
  canMentionEveryone: boolean;
};

export type GuildRoleInfo = {
  id: string;
  name: string;
  color: number;
  position: number;
  managed: boolean;
  mentionable: boolean;
  isAdmin: boolean;
};

export type GuildEmojiInfo = {
  id: string;
  name: string;
  animated: boolean;
  url: string;
};

export type GuildMemberInfo = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bot: boolean;
};
