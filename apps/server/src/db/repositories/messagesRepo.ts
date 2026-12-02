import crypto from 'node:crypto';
import type { MessagePayload, SentMessageRecord } from '@lux-prism/shared';
import type { DbExecutor } from '../pool.js';

type SentMessageRow = {
  id: string;
  guild_id: string;
  channel_id: string;
  channel_name: string;
  discord_message_id: string;
  sender_type: 'bot' | 'webhook';
  webhook_id: string | null;
  webhook_name: string | null;
  payload: MessagePayload;
  status: 'sent' | 'edited' | 'deleted';
  jump_url: string;
  created_by: string;
  created_by_tag: string | null;
  created_at: Date | string;
  updated_at: Date | string;
};

function mapRow(row: SentMessageRow): SentMessageRecord {
  return {
    id: row.id,
    guildId: row.guild_id,
    channelId: row.channel_id,
    channelName: row.channel_name,
    discordMessageId: row.discord_message_id,
    senderType: row.sender_type,
    webhookId: row.webhook_id,
    webhookName: row.webhook_name,
    payload: row.payload,
    status: row.status,
    jumpUrl: row.jump_url,
    createdBy: row.created_by,
    createdByTag: row.created_by_tag,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export class MessagesRepository {
  constructor(private readonly db: DbExecutor) {}

  async listByGuild(
    guildId: string,
    opts: { limit?: number; status?: string; channelId?: string } = {},
  ): Promise<SentMessageRecord[]> {
    const conditions = ['guild_id = $1'];
    const params: unknown[] = [guildId];

    if (opts.status && opts.status !== 'all') {
      params.push(opts.status);
      conditions.push(`status = $${params.length}`);
    }
    if (opts.channelId) {
      params.push(opts.channelId);
      conditions.push(`channel_id = $${params.length}`);
    }

    const limit = Math.max(1, Math.min(200, opts.limit ?? 50));
    params.push(limit);

    const res = await this.db.query<SentMessageRow>(
      `SELECT * FROM sent_messages
       WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC
       LIMIT $${params.length}`,
      params,
    );
    return res.rows.map(mapRow);
  }

  async getById(id: string, guildId: string): Promise<SentMessageRecord | null> {
    const res = await this.db.query<SentMessageRow>(
      'SELECT * FROM sent_messages WHERE id = $1 AND guild_id = $2 LIMIT 1',
      [id, guildId],
    );
    return res.rows[0] ? mapRow(res.rows[0]) : null;
  }

  async create(input: {
    guildId: string;
    channelId: string;
    channelName: string;
    discordMessageId: string;
    senderType: 'bot' | 'webhook';
    webhookId: string | null;
    webhookName: string | null;
    payload: MessagePayload;
    jumpUrl: string;
    createdBy: string;
    createdByTag: string | null;
  }): Promise<SentMessageRecord> {
    const id = crypto.randomUUID();
    const res = await this.db.query<SentMessageRow>(
      `INSERT INTO sent_messages (
        id, guild_id, channel_id, channel_name, discord_message_id,
        sender_type, webhook_id, webhook_name, payload, status, jump_url,
        created_by, created_by_tag
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, 'sent', $10, $11, $12)
      RETURNING *`,
      [
        id,
        input.guildId,
        input.channelId,
        input.channelName,
        input.discordMessageId,
        input.senderType,
        input.webhookId,
        input.webhookName,
        JSON.stringify(input.payload),
        input.jumpUrl,
        input.createdBy,
        input.createdByTag,
      ],
    );
    return mapRow(res.rows[0]);
  }

  async markEdited(id: string, guildId: string, payload: MessagePayload): Promise<SentMessageRecord | null> {
    const res = await this.db.query<SentMessageRow>(
      `UPDATE sent_messages
       SET payload = $1::jsonb, status = 'edited', updated_at = NOW()
       WHERE id = $2 AND guild_id = $3
       RETURNING *`,
      [JSON.stringify(payload), id, guildId],
    );
    return res.rows[0] ? mapRow(res.rows[0]) : null;
  }

  async markDeleted(id: string, guildId: string): Promise<SentMessageRecord | null> {
    const res = await this.db.query<SentMessageRow>(
      `UPDATE sent_messages
       SET status = 'deleted', updated_at = NOW()
       WHERE id = $1 AND guild_id = $2
       RETURNING *`,
      [id, guildId],
    );
    return res.rows[0] ? mapRow(res.rows[0]) : null;
  }
}
