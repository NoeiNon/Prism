import type { GuildSettings } from '@lux-prism/shared';
import type { DbExecutor } from '../pool.js';

type GuildSettingsRow = {
  guild_id: string;
  admin_role_ids: string[];
  self_assignable_role_ids: string[];
  ticket_category_id: string | null;
  ticket_support_role_id: string | null;
  ticket_log_channel_id: string | null;
  suggestion_channel_id: string | null;
  verified_role_id: string | null;
  verification_log_channel_id: string | null;
  audit_log_channel_id: string | null;
  default_embed_color: number;
  updated_at: Date | string;
};

function mapRow(row: GuildSettingsRow): GuildSettings {
  return {
    guildId: row.guild_id,
    adminRoleIds: Array.isArray(row.admin_role_ids) ? row.admin_role_ids : [],
    selfAssignableRoleIds: Array.isArray(row.self_assignable_role_ids) ? row.self_assignable_role_ids : [],
    ticketCategoryId: row.ticket_category_id,
    ticketSupportRoleId: row.ticket_support_role_id,
    ticketLogChannelId: row.ticket_log_channel_id,
    suggestionChannelId: row.suggestion_channel_id,
    verifiedRoleId: row.verified_role_id,
    verificationLogChannelId: row.verification_log_channel_id,
    auditLogChannelId: row.audit_log_channel_id,
    defaultEmbedColor: row.default_embed_color ?? 0x9333ea,
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export function defaultGuildSettings(guildId: string): GuildSettings {
  return {
    guildId,
    adminRoleIds: [],
    selfAssignableRoleIds: [],
    ticketCategoryId: null,
    ticketSupportRoleId: null,
    ticketLogChannelId: null,
    suggestionChannelId: null,
    verifiedRoleId: null,
    verificationLogChannelId: null,
    auditLogChannelId: null,
    defaultEmbedColor: 0x9333ea,
    updatedAt: new Date().toISOString(),
  };
}

export class GuildSettingsRepository {
  constructor(private readonly db: DbExecutor) {}

  async get(guildId: string): Promise<GuildSettings> {
    const res = await this.db.query<GuildSettingsRow>(
      'SELECT * FROM guild_settings WHERE guild_id = $1 LIMIT 1',
      [guildId],
    );
    if (res.rows.length === 0) {
      return defaultGuildSettings(guildId);
    }
    return mapRow(res.rows[0]);
  }

  async upsert(
    guildId: string,
    patch: Partial<Omit<GuildSettings, 'guildId' | 'updatedAt'>>,
  ): Promise<GuildSettings> {
    const current = await this.get(guildId);
    const merged: GuildSettings = {
      ...current,
      ...patch,
      guildId,
      updatedAt: new Date().toISOString(),
    };

    const res = await this.db.query<GuildSettingsRow>(
      `INSERT INTO guild_settings (
        guild_id, admin_role_ids, self_assignable_role_ids,
        ticket_category_id, ticket_support_role_id, ticket_log_channel_id,
        suggestion_channel_id, verified_role_id, verification_log_channel_id,
        audit_log_channel_id, default_embed_color, updated_at
      ) VALUES ($1, $2::jsonb, $3::jsonb, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
      ON CONFLICT (guild_id) DO UPDATE SET
        admin_role_ids = EXCLUDED.admin_role_ids,
        self_assignable_role_ids = EXCLUDED.self_assignable_role_ids,
        ticket_category_id = EXCLUDED.ticket_category_id,
        ticket_support_role_id = EXCLUDED.ticket_support_role_id,
        ticket_log_channel_id = EXCLUDED.ticket_log_channel_id,
        suggestion_channel_id = EXCLUDED.suggestion_channel_id,
        verified_role_id = EXCLUDED.verified_role_id,
        verification_log_channel_id = EXCLUDED.verification_log_channel_id,
        audit_log_channel_id = EXCLUDED.audit_log_channel_id,
        default_embed_color = EXCLUDED.default_embed_color,
        updated_at = NOW()
      RETURNING *`,
      [
        guildId,
        JSON.stringify(merged.adminRoleIds),
        JSON.stringify(merged.selfAssignableRoleIds),
        merged.ticketCategoryId,
        merged.ticketSupportRoleId,
        merged.ticketLogChannelId,
        merged.suggestionChannelId,
        merged.verifiedRoleId,
        merged.verificationLogChannelId,
        merged.auditLogChannelId,
        merged.defaultEmbedColor,
      ],
    );
    return mapRow(res.rows[0]);
  }
}
