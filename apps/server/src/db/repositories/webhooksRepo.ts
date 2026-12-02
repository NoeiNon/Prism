import crypto from 'node:crypto';
import type { WebhookSummary } from '@lux-prism/shared';
import type { DbExecutor } from '../pool.js';
import { buildTokenHint, decryptSecret, encryptSecret } from '../../security/crypto.js';

type WebhookRow = {
  id: string;
  guild_id: string;
  channel_id: string;
  channel_name: string;
  discord_webhook_id: string;
  name: string;
  avatar_url: string | null;
  encrypted_token: string;
  token_hint: string;
  created_by: string | null;
  created_at: Date | string;
  updated_at: Date | string;
};

function toSummary(row: WebhookRow): WebhookSummary {
  return {
    id: row.id,
    guildId: row.guild_id,
    channelId: row.channel_id,
    channelName: row.channel_name,
    discordWebhookId: row.discord_webhook_id,
    name: row.name,
    avatarUrl: row.avatar_url,
    hasToken: Boolean(row.encrypted_token),
    tokenHint: row.token_hint,
    createdBy: row.created_by,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export class WebhooksRepository {
  constructor(
    private readonly db: DbExecutor,
    private readonly encryptionKey: string,
  ) {}

  async listByGuild(guildId: string): Promise<WebhookSummary[]> {
    const res = await this.db.query<WebhookRow>(
      'SELECT * FROM webhooks WHERE guild_id = $1 ORDER BY created_at DESC',
      [guildId],
    );
    return res.rows.map(toSummary);
  }

  async getSummaryById(id: string, guildId: string): Promise<WebhookSummary | null> {
    const res = await this.db.query<WebhookRow>(
      'SELECT * FROM webhooks WHERE id = $1 AND guild_id = $2 LIMIT 1',
      [id, guildId],
    );
    return res.rows[0] ? toSummary(res.rows[0]) : null;
  }

  /**
   * Internal-only method returning decrypted token for Discord Webhook API execution.
   * Never return this object over HTTP or log it.
   */
  async getCredentialsById(
    id: string,
    guildId: string,
  ): Promise<{ summary: WebhookSummary; token: string } | null> {
    const res = await this.db.query<WebhookRow>(
      'SELECT * FROM webhooks WHERE id = $1 AND guild_id = $2 LIMIT 1',
      [id, guildId],
    );
    const row = res.rows[0];
    if (!row) return null;

    return {
      summary: toSummary(row),
      token: decryptSecret(row.encrypted_token, this.encryptionKey),
    };
  }

  async upsertWebhook(input: {
    guildId: string;
    channelId: string;
    channelName: string;
    discordWebhookId: string;
    name: string;
    avatarUrl: string | null;
    token: string;
    createdBy: string | null;
  }): Promise<WebhookSummary> {
    const encryptedToken = encryptSecret(input.token, this.encryptionKey);
    const tokenHint = buildTokenHint(input.token);
    const id = crypto.randomUUID();

    const res = await this.db.query<WebhookRow>(
      `INSERT INTO webhooks (
        id, guild_id, channel_id, channel_name, discord_webhook_id,
        name, avatar_url, encrypted_token, token_hint, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT (guild_id, discord_webhook_id) DO UPDATE SET
        channel_id = EXCLUDED.channel_id,
        channel_name = EXCLUDED.channel_name,
        name = EXCLUDED.name,
        avatar_url = EXCLUDED.avatar_url,
        encrypted_token = EXCLUDED.encrypted_token,
        token_hint = EXCLUDED.token_hint,
        updated_at = NOW()
      RETURNING *`,
      [
        id,
        input.guildId,
        input.channelId,
        input.channelName,
        input.discordWebhookId,
        input.name,
        input.avatarUrl,
        encryptedToken,
        tokenHint,
        input.createdBy,
      ],
    );
    return toSummary(res.rows[0]);
  }

  async updateMetadata(
    id: string,
    guildId: string,
    patch: { name?: string; avatarUrl?: string | null; channelName?: string },
  ): Promise<WebhookSummary | null> {
    const existing = await this.getSummaryById(id, guildId);
    if (!existing) return null;

    const res = await this.db.query<WebhookRow>(
      `UPDATE webhooks
       SET name = $1, avatar_url = $2, channel_name = $3, updated_at = NOW()
       WHERE id = $4 AND guild_id = $5
       RETURNING *`,
      [
        patch.name ?? existing.name,
        patch.avatarUrl !== undefined ? patch.avatarUrl : existing.avatarUrl,
        patch.channelName ?? existing.channelName,
        id,
        guildId,
      ],
    );
    return res.rows[0] ? toSummary(res.rows[0]) : null;
  }

  async deleteById(id: string, guildId: string): Promise<boolean> {
    const res = await this.db.query(
      'DELETE FROM webhooks WHERE id = $1 AND guild_id = $2',
      [id, guildId],
    );
    return (res.rowCount ?? 0) > 0;
  }
}
