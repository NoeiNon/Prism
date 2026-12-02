import { z } from 'zod';
import type { EmbedData, MessagePayload, ValidationIssue } from './types.js';

export const DISCORD_LIMITS = {
  CONTENT_MAX: 2000,
  USERNAME_MAX: 80,
  EMBEDS_MAX: 10,
  EMBED_TOTAL_CHARS_MAX: 6000,
  EMBED_TITLE_MAX: 256,
  EMBED_DESCRIPTION_MAX: 4096,
  EMBED_AUTHOR_NAME_MAX: 256,
  EMBED_FOOTER_TEXT_MAX: 2048,
  EMBED_FIELDS_MAX: 25,
  EMBED_FIELD_NAME_MAX: 256,
  EMBED_FIELD_VALUE_MAX: 1024,
  ACTION_ROWS_MAX: 5,
  BUTTONS_PER_ROW_MAX: 5,
  BUTTON_LABEL_MAX: 80,
  CUSTOM_ID_MAX: 100,
  SELECT_PLACEHOLDER_MAX: 150,
  SELECT_OPTIONS_MAX: 25,
  SELECT_OPTION_LABEL_MAX: 100,
  SELECT_OPTION_VALUE_MAX: 100,
  SELECT_OPTION_DESCRIPTION_MAX: 100,
  SELECT_VALUES_MAX: 25,
  ALLOWED_MENTIONS_IDS_MAX: 100,
} as const;

const SNOWFLAKE_REGEX = /^\d{17,20}$/;

export function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const httpUrlSchema = z
  .string()
  .trim()
  .refine(isValidHttpUrl, { message: 'Must be a valid http:// or https:// URL' });

const snowflakeSchema = z
  .string()
  .trim()
  .regex(SNOWFLAKE_REGEX, { message: 'Must be a valid Discord snowflake ID (17-20 digits)' });

const componentEmojiSchema = z
  .object({
    id: snowflakeSchema.optional(),
    name: z.string().min(1).max(64).optional(),
    animated: z.boolean().optional(),
  })
  .refine((e) => Boolean(e.id || e.name), {
    message: 'Emoji must specify either name or id',
  });

const embedFieldSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Field name cannot be empty')
    .max(DISCORD_LIMITS.EMBED_FIELD_NAME_MAX, `Field name must be ${DISCORD_LIMITS.EMBED_FIELD_NAME_MAX} characters or fewer`),
  value: z
    .string()
    .trim()
    .min(1, 'Field value cannot be empty')
    .max(DISCORD_LIMITS.EMBED_FIELD_VALUE_MAX, `Field value must be ${DISCORD_LIMITS.EMBED_FIELD_VALUE_MAX} characters or fewer`),
  inline: z.boolean().optional(),
});

const embedAuthorSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Author name is required when author is set')
    .max(DISCORD_LIMITS.EMBED_AUTHOR_NAME_MAX, `Author name must be ${DISCORD_LIMITS.EMBED_AUTHOR_NAME_MAX} characters or fewer`),
  url: httpUrlSchema.optional(),
  icon_url: httpUrlSchema.optional(),
});

const embedFooterSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Footer text is required when footer is set')
    .max(DISCORD_LIMITS.EMBED_FOOTER_TEXT_MAX, `Footer text must be ${DISCORD_LIMITS.EMBED_FOOTER_TEXT_MAX} characters or fewer`),
  icon_url: httpUrlSchema.optional(),
});

const embedMediaSchema = z.object({
  url: httpUrlSchema,
});

export const embedSchema = z
  .object({
    title: z
      .string()
      .max(DISCORD_LIMITS.EMBED_TITLE_MAX, `Title must be ${DISCORD_LIMITS.EMBED_TITLE_MAX} characters or fewer`)
      .optional(),
    description: z
      .string()
      .max(DISCORD_LIMITS.EMBED_DESCRIPTION_MAX, `Description must be ${DISCORD_LIMITS.EMBED_DESCRIPTION_MAX} characters or fewer`)
      .optional(),
    url: httpUrlSchema.optional(),
    color: z
      .number()
      .int('Embed color must be an integer')
      .min(0, 'Embed color must be >= 0')
      .max(0xffffff, 'Embed color must be <= 16777215 (#FFFFFF)')
      .optional(),
    timestamp: z
      .string()
      .refine((ts) => !Number.isNaN(Date.parse(ts)), { message: 'Timestamp must be a valid ISO-8601 date string' })
      .optional(),
    author: embedAuthorSchema.optional(),
    footer: embedFooterSchema.optional(),
    thumbnail: embedMediaSchema.optional(),
    image: embedMediaSchema.optional(),
    fields: z
      .array(embedFieldSchema)
      .max(DISCORD_LIMITS.EMBED_FIELDS_MAX, `Embeds support at most ${DISCORD_LIMITS.EMBED_FIELDS_MAX} fields`)
      .optional(),
  })
  .superRefine((embed, ctx) => {
    const hasContent = Boolean(
      embed.title?.trim() ||
        embed.description?.trim() ||
        embed.author?.name?.trim() ||
        embed.footer?.text?.trim() ||
        embed.image?.url ||
        embed.thumbnail?.url ||
        (embed.fields && embed.fields.length > 0),
    );
    if (!hasContent) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Embed cannot be completely empty',
      });
    }
    if (embed.url && !embed.title?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['url'],
        message: 'Embed title URL requires a non-empty embed title',
      });
    }
  });

const buttonSchema = z.object({
  type: z.literal(2),
  style: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  label: z
    .string()
    .max(DISCORD_LIMITS.BUTTON_LABEL_MAX, `Button label must be ${DISCORD_LIMITS.BUTTON_LABEL_MAX} characters or fewer`)
    .optional(),
  emoji: componentEmojiSchema.optional(),
  custom_id: z
    .string()
    .max(DISCORD_LIMITS.CUSTOM_ID_MAX, `custom_id must be ${DISCORD_LIMITS.CUSTOM_ID_MAX} characters or fewer`)
    .optional(),
  url: httpUrlSchema.optional(),
  disabled: z.boolean().optional(),
});

const selectOptionSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, 'Option label cannot be empty')
    .max(DISCORD_LIMITS.SELECT_OPTION_LABEL_MAX, `Option label must be ${DISCORD_LIMITS.SELECT_OPTION_LABEL_MAX} characters or fewer`),
  value: z
    .string()
    .trim()
    .min(1, 'Option value cannot be empty')
    .max(DISCORD_LIMITS.SELECT_OPTION_VALUE_MAX, `Option value must be ${DISCORD_LIMITS.SELECT_OPTION_VALUE_MAX} characters or fewer`),
  description: z
    .string()
    .max(DISCORD_LIMITS.SELECT_OPTION_DESCRIPTION_MAX, `Option description must be ${DISCORD_LIMITS.SELECT_OPTION_DESCRIPTION_MAX} characters or fewer`)
    .optional(),
  emoji: componentEmojiSchema.optional(),
  default: z.boolean().optional(),
});

const stringSelectSchema = z.object({
  type: z.literal(3),
  custom_id: z
    .string()
    .trim()
    .min(1, 'Select menu custom_id is required')
    .max(DISCORD_LIMITS.CUSTOM_ID_MAX, `custom_id must be ${DISCORD_LIMITS.CUSTOM_ID_MAX} characters or fewer`),
  placeholder: z
    .string()
    .max(DISCORD_LIMITS.SELECT_PLACEHOLDER_MAX, `Placeholder must be ${DISCORD_LIMITS.SELECT_PLACEHOLDER_MAX} characters or fewer`)
    .optional(),
  min_values: z.number().int().min(0).max(DISCORD_LIMITS.SELECT_VALUES_MAX).optional(),
  max_values: z.number().int().min(1).max(DISCORD_LIMITS.SELECT_VALUES_MAX).optional(),
  disabled: z.boolean().optional(),
  options: z
    .array(selectOptionSchema)
    .min(1, 'String select menu requires at least 1 option')
    .max(DISCORD_LIMITS.SELECT_OPTIONS_MAX, `String select menu supports at most ${DISCORD_LIMITS.SELECT_OPTIONS_MAX} options`),
});

const entitySelectSchemaBase = z.object({
  custom_id: z
    .string()
    .trim()
    .min(1, 'Select menu custom_id is required')
    .max(DISCORD_LIMITS.CUSTOM_ID_MAX, `custom_id must be ${DISCORD_LIMITS.CUSTOM_ID_MAX} characters or fewer`),
  placeholder: z
    .string()
    .max(DISCORD_LIMITS.SELECT_PLACEHOLDER_MAX, `Placeholder must be ${DISCORD_LIMITS.SELECT_PLACEHOLDER_MAX} characters or fewer`)
    .optional(),
  min_values: z.number().int().min(0).max(DISCORD_LIMITS.SELECT_VALUES_MAX).optional(),
  max_values: z.number().int().min(1).max(DISCORD_LIMITS.SELECT_VALUES_MAX).optional(),
  disabled: z.boolean().optional(),
});

const userSelectSchema = entitySelectSchemaBase.extend({ type: z.literal(5) });
const roleSelectSchema = entitySelectSchemaBase.extend({ type: z.literal(6) });

const componentSchema = z
  .discriminatedUnion('type', [
    buttonSchema,
    stringSelectSchema,
    userSelectSchema,
    roleSelectSchema,
  ])
  .superRefine((comp, ctx) => {
    if (comp.type === 2) {
      if (!comp.label?.trim() && !comp.emoji) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['label'],
          message: 'Button must have a label or an emoji',
        });
      }
      if (comp.style === 5) {
        if (!comp.url) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['url'],
            message: 'Link buttons (style 5) require a valid URL',
          });
        }
        if (comp.custom_id) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['custom_id'],
            message: 'Link buttons (style 5) cannot have a custom_id',
          });
        }
      } else {
        if (!comp.custom_id?.trim()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['custom_id'],
            message: 'Interactive buttons require a non-empty custom_id',
          });
        }
        if (comp.url) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['url'],
            message: 'Interactive buttons cannot have a url',
          });
        }
      }
      return;
    }

    const minVal = comp.min_values ?? 1;
    const maxVal = comp.max_values ?? 1;
    if (minVal > maxVal) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['min_values'],
        message: 'min_values cannot exceed max_values',
      });
    }

    if (comp.type === 3) {
      if (maxVal > comp.options.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['max_values'],
          message: `max_values (${maxVal}) cannot exceed option count (${comp.options.length})`,
        });
      }
      const seen = new Set<string>();
      comp.options.forEach((opt, idx) => {
        if (seen.has(opt.value)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['options', idx, 'value'],
            message: `Duplicate option value "${opt.value}"`,
          });
        }
        seen.add(opt.value);
      });
    }
  });

export const actionRowSchema = z
  .object({
    type: z.literal(1),
    components: z
      .array(componentSchema)
      .min(1, 'Action row must contain at least 1 component')
      .max(DISCORD_LIMITS.BUTTONS_PER_ROW_MAX, `Action row supports at most ${DISCORD_LIMITS.BUTTONS_PER_ROW_MAX} buttons`),
  })
  .superRefine((row, ctx) => {
    const hasSelect = row.components.some((c) => c.type !== 2);
    if (hasSelect && row.components.length > 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['components'],
        message: 'A select menu must be the only component in its action row',
      });
    }
  });

export const allowedMentionsSchema = z
  .object({
    parse: z.array(z.enum(['users', 'roles', 'everyone'])).optional(),
    users: z.array(snowflakeSchema).max(DISCORD_LIMITS.ALLOWED_MENTIONS_IDS_MAX).optional(),
    roles: z.array(snowflakeSchema).max(DISCORD_LIMITS.ALLOWED_MENTIONS_IDS_MAX).optional(),
    replied_user: z.boolean().optional(),
  })
  .superRefine((am, ctx) => {
    const parseSet = new Set(am.parse ?? []);
    if (parseSet.has('users') && am.users && am.users.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['users'],
        message: 'Cannot specify both "users" in parse and an explicit users ID list',
      });
    }
    if (parseSet.has('roles') && am.roles && am.roles.length > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['roles'],
        message: 'Cannot specify both "roles" in parse and an explicit roles ID list',
      });
    }
  });

export const messagePayloadSchema = z
  .object({
    content: z
      .string()
      .max(DISCORD_LIMITS.CONTENT_MAX, `Message content must be ${DISCORD_LIMITS.CONTENT_MAX} characters or fewer`)
      .optional(),
    username: z
      .string()
      .max(DISCORD_LIMITS.USERNAME_MAX, `Webhook username must be ${DISCORD_LIMITS.USERNAME_MAX} characters or fewer`)
      .refine(
        (name) => {
          const lower = name.toLowerCase();
          return !lower.includes('clyde') && !lower.includes('discord');
        },
        { message: 'Discord forbids "clyde" or "discord" in webhook usernames' },
      )
      .optional(),
    avatar_url: httpUrlSchema.optional(),
    embeds: z
      .array(embedSchema)
      .max(DISCORD_LIMITS.EMBEDS_MAX, `Messages support at most ${DISCORD_LIMITS.EMBEDS_MAX} embeds`)
      .optional(),
    components: z
      .array(actionRowSchema)
      .max(DISCORD_LIMITS.ACTION_ROWS_MAX, `Messages support at most ${DISCORD_LIMITS.ACTION_ROWS_MAX} action rows`)
      .optional(),
    allowed_mentions: allowedMentionsSchema.optional(),
  })
  .superRefine((msg, ctx) => {
    // 6000-character combined embed limit
    if (msg.embeds && msg.embeds.length > 0) {
      const totalEmbedChars = countEmbedsCharacters(msg.embeds);
      if (totalEmbedChars > DISCORD_LIMITS.EMBED_TOTAL_CHARS_MAX) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['embeds'],
          message: `Combined embed character count (${totalEmbedChars}) exceeds Discord's ${DISCORD_LIMITS.EMBED_TOTAL_CHARS_MAX} character limit`,
        });
      }
    }

    // Unique custom_ids across entire message
    if (msg.components && msg.components.length > 0) {
      const seenCustomIds = new Set<string>();
      msg.components.forEach((row, rIdx) => {
        row.components.forEach((comp, cIdx) => {
          if ('custom_id' in comp && comp.custom_id) {
            if (seenCustomIds.has(comp.custom_id)) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['components', rIdx, 'components', cIdx, 'custom_id'],
                message: `Duplicate custom_id "${comp.custom_id}" — every interactive component in a message must have a unique custom_id`,
              });
            }
            seenCustomIds.add(comp.custom_id);
          }
        });
      });
    }
  });

export function countEmbedCharacters(embed: EmbedData): number {
  let total = 0;
  total += embed.title?.length ?? 0;
  total += embed.description?.length ?? 0;
  total += embed.author?.name?.length ?? 0;
  total += embed.footer?.text?.length ?? 0;
  if (embed.fields) {
    for (const f of embed.fields) {
      total += f.name.length + f.value.length;
    }
  }
  return total;
}

export function countEmbedsCharacters(embeds: EmbedData[]): number {
  return embeds.reduce((acc, embed) => acc + countEmbedCharacters(embed), 0);
}

export function validateMessagePayload(
  payload: unknown,
  options: { requireBody?: boolean } = { requireBody: true },
): { valid: boolean; data?: MessagePayload; issues: ValidationIssue[] } {
  const result = messagePayloadSchema.safeParse(payload);
  const issues: ValidationIssue[] = [];

  if (!result.success) {
    for (const err of result.error.issues) {
      issues.push({
        path: err.path.length > 0 ? formatPath(err.path) : 'message',
        message: err.message,
      });
    }
    return { valid: false, issues };
  }

  const data = result.data;
  if (options.requireBody) {
    const hasBody = Boolean(
      data.content?.trim() ||
        (data.embeds && data.embeds.length > 0) ||
        (data.components && data.components.length > 0),
    );
    if (!hasBody) {
      issues.push({
        path: 'message',
        message: 'Message must contain text content, at least one embed, or at least one component',
      });
      return { valid: false, issues };
    }
  }

  return { valid: true, data, issues: [] };
}

function formatPath(path: (string | number)[]): string {
  return path
    .map((seg, idx) => (typeof seg === 'number' ? `[${seg}]` : idx === 0 ? seg : `.${seg}`))
    .join('');
}
