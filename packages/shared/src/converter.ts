import type {
  ActionRowData,
  AllowedMentionsData,
  EmbedData,
  MessageComponentData,
  MessagePayload,
  ValidationIssue,
} from './types.js';
import { validateMessagePayload } from './validation.js';

export type JsonImportResult = {
  valid: boolean;
  payload?: MessagePayload;
  issues: ValidationIssue[];
  warnings: string[];
};

export function parseColorValue(raw: unknown): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const int = Math.trunc(raw);
    if (int >= 0 && int <= 0xffffff) return int;
    return undefined;
  }
  if (typeof raw === 'string') {
    const cleaned = raw.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
      return Number.parseInt(cleaned, 16);
    }
    if (/^\d+$/.test(cleaned)) {
      const int = Number.parseInt(cleaned, 10);
      if (int >= 0 && int <= 0xffffff) return int;
    }
  }
  return undefined;
}

export function colorIntToHex(color?: number): string {
  if (color === undefined || color === null || Number.isNaN(color)) {
    return '#9333ea';
  }
  return `#${Math.max(0, Math.min(0xffffff, Math.trunc(color)))
    .toString(16)
    .padStart(6, '0')}`;
}

function cleanOptionalString(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return trimmed.length > 0 ? val : undefined;
}

function normalizeEmbed(raw: unknown): EmbedData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const embed: EmbedData = {};

  const title = cleanOptionalString(obj.title);
  if (title !== undefined) embed.title = title;

  const description = cleanOptionalString(obj.description);
  if (description !== undefined) embed.description = description;

  const url = cleanOptionalString(obj.url);
  if (url !== undefined) embed.url = url.trim();

  if (obj.color !== undefined && obj.color !== null && obj.color !== '') {
    const parsedColor = parseColorValue(obj.color);
    embed.color = parsedColor ?? (obj.color as number);
  }

  const timestamp = cleanOptionalString(obj.timestamp);
  if (timestamp !== undefined) embed.timestamp = timestamp.trim();

  if (obj.author && typeof obj.author === 'object') {
    const a = obj.author as Record<string, unknown>;
    const name = cleanOptionalString(a.name);
    const authorUrl = cleanOptionalString(a.url);
    const iconUrl = cleanOptionalString(a.icon_url);
    if (name !== undefined || authorUrl !== undefined || iconUrl !== undefined) {
      embed.author = {
        name: name ?? '',
        ...(authorUrl ? { url: authorUrl.trim() } : {}),
        ...(iconUrl ? { icon_url: iconUrl.trim() } : {}),
      };
    }
  }

  if (obj.footer && typeof obj.footer === 'object') {
    const f = obj.footer as Record<string, unknown>;
    const text = cleanOptionalString(f.text);
    const iconUrl = cleanOptionalString(f.icon_url);
    if (text !== undefined || iconUrl !== undefined) {
      embed.footer = {
        text: text ?? '',
        ...(iconUrl ? { icon_url: iconUrl.trim() } : {}),
      };
    }
  }

  if (obj.thumbnail && typeof obj.thumbnail === 'object') {
    const tUrl = cleanOptionalString((obj.thumbnail as Record<string, unknown>).url);
    if (tUrl) embed.thumbnail = { url: tUrl.trim() };
  }

  if (obj.image && typeof obj.image === 'object') {
    const iUrl = cleanOptionalString((obj.image as Record<string, unknown>).url);
    if (iUrl) embed.image = { url: iUrl.trim() };
  }

  if (Array.isArray(obj.fields) && obj.fields.length > 0) {
    embed.fields = obj.fields.map((f) => {
      const fieldObj = (f && typeof f === 'object' ? f : {}) as Record<string, unknown>;
      return {
        name: typeof fieldObj.name === 'string' ? fieldObj.name : '',
        value: typeof fieldObj.value === 'string' ? fieldObj.value : '',
        ...(typeof fieldObj.inline === 'boolean' ? { inline: fieldObj.inline } : {}),
      };
    });
  }

  return embed;
}

function normalizeComponent(raw: unknown): MessageComponentData | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const type = obj.type;

  if (type === 2) {
    return {
      type: 2,
      style: (typeof obj.style === 'number' ? obj.style : 1) as 1 | 2 | 3 | 4 | 5,
      ...(cleanOptionalString(obj.label) ? { label: String(obj.label) } : {}),
      ...(obj.emoji && typeof obj.emoji === 'object' ? { emoji: obj.emoji as { id?: string; name?: string; animated?: boolean } } : {}),
      ...(cleanOptionalString(obj.custom_id) ? { custom_id: String(obj.custom_id).trim() } : {}),
      ...(cleanOptionalString(obj.url) ? { url: String(obj.url).trim() } : {}),
      ...(typeof obj.disabled === 'boolean' ? { disabled: obj.disabled } : {}),
    };
  }

  if (type === 3) {
    const options = Array.isArray(obj.options)
      ? obj.options.map((o) => {
          const opt = (o && typeof o === 'object' ? o : {}) as Record<string, unknown>;
          return {
            label: typeof opt.label === 'string' ? opt.label : '',
            value: typeof opt.value === 'string' ? opt.value : '',
            ...(cleanOptionalString(opt.description) ? { description: String(opt.description) } : {}),
            ...(opt.emoji && typeof opt.emoji === 'object' ? { emoji: opt.emoji as { id?: string; name?: string; animated?: boolean } } : {}),
            ...(typeof opt.default === 'boolean' ? { default: opt.default } : {}),
          };
        })
      : [];
    return {
      type: 3,
      custom_id: typeof obj.custom_id === 'string' ? obj.custom_id.trim() : '',
      ...(cleanOptionalString(obj.placeholder) ? { placeholder: String(obj.placeholder) } : {}),
      ...(typeof obj.min_values === 'number' ? { min_values: obj.min_values } : {}),
      ...(typeof obj.max_values === 'number' ? { max_values: obj.max_values } : {}),
      ...(typeof obj.disabled === 'boolean' ? { disabled: obj.disabled } : {}),
      options,
    };
  }

  if (type === 5 || type === 6) {
    return {
      type,
      custom_id: typeof obj.custom_id === 'string' ? obj.custom_id.trim() : '',
      ...(cleanOptionalString(obj.placeholder) ? { placeholder: String(obj.placeholder) } : {}),
      ...(typeof obj.min_values === 'number' ? { min_values: obj.min_values } : {}),
      ...(typeof obj.max_values === 'number' ? { max_values: obj.max_values } : {}),
      ...(typeof obj.disabled === 'boolean' ? { disabled: obj.disabled } : {}),
    };
  }

  return obj as unknown as MessageComponentData;
}

export function normalizeMessagePayload(raw: unknown): MessagePayload {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const payload: MessagePayload = {};

  if (typeof obj.content === 'string' && obj.content.length > 0) {
    payload.content = obj.content;
  }
  const username = cleanOptionalString(obj.username);
  if (username !== undefined) payload.username = username.trim();

  const avatarUrl = cleanOptionalString(obj.avatar_url);
  if (avatarUrl !== undefined) payload.avatar_url = avatarUrl.trim();

  if (Array.isArray(obj.embeds) && obj.embeds.length > 0) {
    const normalized = obj.embeds.map(normalizeEmbed).filter((e): e is EmbedData => e !== null);
    if (normalized.length > 0) {
      payload.embeds = normalized;
    }
  }

  if (Array.isArray(obj.components) && obj.components.length > 0) {
    const rows: ActionRowData[] = obj.components
      .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
      .map((r) => ({
        type: 1 as const,
        components: Array.isArray(r.components)
          ? r.components.map(normalizeComponent).filter((c): c is MessageComponentData => c !== null)
          : [],
      }));
    if (rows.length > 0) {
      payload.components = rows;
    }
  }

  if (obj.allowed_mentions && typeof obj.allowed_mentions === 'object') {
    const am = obj.allowed_mentions as Record<string, unknown>;
    const normalizedAm: AllowedMentionsData = {};
    if (Array.isArray(am.parse)) {
      normalizedAm.parse = am.parse.filter(
        (v): v is 'users' | 'roles' | 'everyone' => v === 'users' || v === 'roles' || v === 'everyone',
      );
    }
    if (Array.isArray(am.users) && am.users.length > 0) {
      normalizedAm.users = am.users.map(String);
    }
    if (Array.isArray(am.roles) && am.roles.length > 0) {
      normalizedAm.roles = am.roles.map(String);
    }
    if (typeof am.replied_user === 'boolean') {
      normalizedAm.replied_user = am.replied_user;
    }
    payload.allowed_mentions = normalizedAm;
  }

  return payload;
}

/**
 * Imports either raw Discord API message JSON or Discohook export/backup JSON.
 */
export function parseDiscordOrDiscohookJson(input: string | unknown): JsonImportResult {
  const warnings: string[] = [];
  let parsed: unknown = input;

  if (typeof input === 'string') {
    try {
      parsed = JSON.parse(input);
    } catch (err) {
      return {
        valid: false,
        issues: [
          {
            path: 'json',
            message: err instanceof Error ? `Invalid JSON syntax: ${err.message}` : 'Invalid JSON syntax',
          },
        ],
        warnings,
      };
    }
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      valid: false,
      issues: [{ path: 'json', message: 'Root JSON value must be an object' }],
      warnings,
    };
  }

  const root = parsed as Record<string, unknown>;
  let rawMessage: unknown = root;

  // Support Discohook backup format: { backups: [{ messages: [{ data: {...} }] }] }
  if (Array.isArray(root.backups) && root.backups.length > 0) {
    const firstBackup = root.backups[0] as Record<string, unknown> | undefined;
    if (firstBackup && Array.isArray(firstBackup.messages) && firstBackup.messages.length > 0) {
      if (firstBackup.messages.length > 1) {
        warnings.push(`Backup contains ${firstBackup.messages.length} messages; imported the first message.`);
      }
      const firstMsg = firstBackup.messages[0] as Record<string, unknown>;
      rawMessage = firstMsg?.data ?? firstMsg;
    }
  } else if (Array.isArray(root.messages) && root.messages.length > 0) {
    // Support Discohook share/export format: { messages: [{ data: {...} }] }
    if (root.messages.length > 1) {
      warnings.push(`Payload contains ${root.messages.length} messages; imported the first message.`);
    }
    const firstMsg = root.messages[0] as Record<string, unknown>;
    rawMessage = firstMsg?.data ?? firstMsg;
  }

  const normalized = normalizeMessagePayload(rawMessage);
  const validation = validateMessagePayload(normalized, { requireBody: false });

  return {
    valid: validation.valid,
    payload: validation.valid ? validation.data : normalized,
    issues: validation.issues,
    warnings,
  };
}

export function toDiscordApiPayload(
  payload: MessagePayload,
  mode: 'bot' | 'webhook' = 'bot',
): Record<string, unknown> {
  const normalized = normalizeMessagePayload(payload);
  const out: Record<string, unknown> = {};

  if (normalized.content) out.content = normalized.content;
  if (mode === 'webhook') {
    if (normalized.username) out.username = normalized.username;
    if (normalized.avatar_url) out.avatar_url = normalized.avatar_url;
  }
  if (normalized.embeds && normalized.embeds.length > 0) {
    out.embeds = normalized.embeds;
  }
  if (normalized.components && normalized.components.length > 0) {
    out.components = normalized.components;
  }
  if (normalized.allowed_mentions) {
    out.allowed_mentions = normalized.allowed_mentions;
  }

  return out;
}

export function toDiscohookJson(payload: MessagePayload): string {
  const normalized = normalizeMessagePayload(payload);
  return JSON.stringify(
    {
      messages: [
        {
          data: {
            content: normalized.content ?? null,
            embeds: normalized.embeds ?? null,
            components: normalized.components ?? null,
            username: normalized.username ?? null,
            avatar_url: normalized.avatar_url ?? null,
            allowed_mentions: normalized.allowed_mentions ?? null,
          },
        },
      ],
    },
    null,
    2,
  );
}
