import type {
  ComponentBindingAction,
  ComponentBindingRecord,
  GuildChannelInfo,
  GuildEmojiInfo,
  GuildMemberInfo,
  GuildRoleInfo,
  GuildSettings,
  MessagePayload,
  MessageTemplate,
  SentMessageRecord,
  TemplateCategory,
  ValidationIssue,
  WebhookSummary,
} from '@lux-prism/shared';

let currentCsrfToken = '';

export function setCsrfToken(token: string): void {
  currentCsrfToken = token;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly issues?: ValidationIssue[],
  ) {
    super(message);
  }
}

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const method = (init.method ?? 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD' && currentCsrfToken) {
    headers.set('x-csrf-token', currentCsrfToken);
  }

  const resp = await fetch(url, {
    ...init,
    headers,
    credentials: 'include',
  });

  const contentType = resp.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await resp.json() : null;

  if (!resp.ok) {
    throw new ApiError(
      data?.error || `Request failed (${resp.status})`,
      resp.status,
      data?.issues,
    );
  }
  return data as T;
}

export type AuthMeResponse = {
  authenticated: boolean;
  csrfToken: string;
  user: {
    id: string;
    username: string;
    globalName: string | null;
    avatarUrl: string | null;
  };
  guilds: Array<{
    id: string;
    name: string;
    iconUrl: string | null;
    memberCount: number;
  }>;
  bot: {
    id: string;
    username: string;
    avatarUrl: string;
    online: boolean;
    ping: number;
  } | null;
};

export type GuildResourcesResponse = {
  guild: {
    id: string;
    name: string;
    iconUrl: string | null;
    memberCount: number;
  } | null;
  channels: GuildChannelInfo[];
  categories: Array<{ id: string; name: string; position: number }>;
  roles: GuildRoleInfo[];
  emojis: GuildEmojiInfo[];
  stats: {
    templateCount: number;
    webhookCount: number;
    sentMessageCount: number;
    channelCount: number;
  };
  recentMessages: SentMessageRecord[];
};

export const api = {
  getMe: () => apiFetch<AuthMeResponse>('/api/auth/me'),
  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  getGuildResources: (guildId: string) =>
    apiFetch<GuildResourcesResponse>(`/api/guilds/${guildId}/resources`),

  searchMembers: (guildId: string, q = '') =>
    apiFetch<{ members: GuildMemberInfo[] }>(
      `/api/guilds/${guildId}/members?q=${encodeURIComponent(q)}`,
    ),

  listBindings: (guildId: string) =>
    apiFetch<{ bindings: ComponentBindingRecord[] }>(`/api/guilds/${guildId}/bindings`),

  upsertBinding: (
    guildId: string,
    body: { customId: string; componentType: 2 | 3 | 5 | 6; action: ComponentBindingAction },
  ) =>
    apiFetch<{ binding: ComponentBindingRecord }>(`/api/guilds/${guildId}/bindings`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  sendMessage: (
    guildId: string,
    body: {
      channelId: string;
      senderType: 'bot' | 'webhook';
      webhookId?: string | null;
      payload: MessagePayload;
    },
  ) =>
    apiFetch<{ message: SentMessageRecord }>(`/api/guilds/${guildId}/messages/send`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  editMessage: (guildId: string, recordId: string, payload: MessagePayload) =>
    apiFetch<{ message: SentMessageRecord }>(`/api/guilds/${guildId}/messages/${recordId}`, {
      method: 'PATCH',
      body: JSON.stringify({ payload }),
    }),

  duplicateMessage: (guildId: string, recordId: string, targetChannelId?: string) =>
    apiFetch<{ message: SentMessageRecord }>(
      `/api/guilds/${guildId}/messages/${recordId}/duplicate`,
      {
        method: 'POST',
        body: JSON.stringify({ targetChannelId }),
      },
    ),

  deleteMessage: (guildId: string, recordId: string) =>
    apiFetch<{ message: SentMessageRecord }>(`/api/guilds/${guildId}/messages/${recordId}`, {
      method: 'DELETE',
    }),

  listWebhooks: (guildId: string) =>
    apiFetch<{ webhooks: WebhookSummary[] }>(`/api/guilds/${guildId}/webhooks`),

  createWebhook: (
    guildId: string,
    body: { channelId: string; name: string; avatarUrl?: string | null },
  ) =>
    apiFetch<{ webhook: WebhookSummary }>(`/api/guilds/${guildId}/webhooks`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateWebhook: (
    guildId: string,
    id: string,
    body: { name?: string; avatarUrl?: string | null },
  ) =>
    apiFetch<{ webhook: WebhookSummary }>(`/api/guilds/${guildId}/webhooks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteWebhook: (guildId: string, id: string) =>
    apiFetch<{ ok: boolean }>(`/api/guilds/${guildId}/webhooks/${id}`, {
      method: 'DELETE',
    }),

  listTemplates: (guildId: string) =>
    apiFetch<{ templates: MessageTemplate[] }>(`/api/guilds/${guildId}/templates`),

  createTemplate: (
    guildId: string,
    body: {
      name: string;
      description?: string;
      category?: TemplateCategory;
      payload: MessagePayload;
    },
  ) =>
    apiFetch<{ template: MessageTemplate }>(`/api/guilds/${guildId}/templates`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateTemplate: (
    guildId: string,
    id: string,
    body: {
      name?: string;
      description?: string;
      category?: TemplateCategory;
      payload?: MessagePayload;
    },
  ) =>
    apiFetch<{ template: MessageTemplate }>(`/api/guilds/${guildId}/templates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  duplicateTemplate: (guildId: string, id: string) =>
    apiFetch<{ template: MessageTemplate }>(`/api/guilds/${guildId}/templates/${id}/duplicate`, {
      method: 'POST',
    }),

  importTemplate: (
    guildId: string,
    body: { name?: string; description?: string; category?: TemplateCategory; json: string },
  ) =>
    apiFetch<{ template: MessageTemplate; warnings: string[] }>(
      `/api/guilds/${guildId}/templates/import`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    ),

  exportTemplate: (guildId: string, id: string) =>
    apiFetch<{
      name: string;
      description: string;
      category: TemplateCategory;
      payload: MessagePayload;
    }>(`/api/guilds/${guildId}/templates/${id}/export`),

  deleteTemplate: (guildId: string, id: string) =>
    apiFetch<{ ok: boolean }>(`/api/guilds/${guildId}/templates/${id}`, {
      method: 'DELETE',
    }),

  listHistory: (guildId: string, params: { status?: string; channelId?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.channelId) qs.set('channelId', params.channelId);
    return apiFetch<{ messages: SentMessageRecord[] }>(
      `/api/guilds/${guildId}/history?${qs.toString()}`,
    );
  },

  getSettings: (guildId: string) =>
    apiFetch<{ settings: GuildSettings }>(`/api/guilds/${guildId}/settings`),

  updateSettings: (
    guildId: string,
    body: Partial<Omit<GuildSettings, 'guildId' | 'updatedAt'>>,
  ) =>
    apiFetch<{ settings: GuildSettings }>(`/api/guilds/${guildId}/settings`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
};
