import crypto from 'node:crypto';
import type { ComponentBindingAction, ComponentBindingRecord } from '@lux-prism/shared';
import type { DbExecutor } from '../pool.js';

type BindingRow = {
  id: string;
  guild_id: string;
  custom_id: string;
  component_type: number;
  action: ComponentBindingAction;
  created_at: Date | string;
  updated_at: Date | string;
};

function mapRow(row: BindingRow): ComponentBindingRecord {
  return {
    id: row.id,
    guildId: row.guild_id,
    customId: row.custom_id,
    componentType: row.component_type as 2 | 3 | 5 | 6,
    action: row.action,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export class ComponentBindingsRepository {
  constructor(private readonly db: DbExecutor) {}

  async getByCustomId(guildId: string, customId: string): Promise<ComponentBindingRecord | null> {
    const res = await this.db.query<BindingRow>(
      'SELECT * FROM component_bindings WHERE guild_id = $1 AND custom_id = $2 LIMIT 1',
      [guildId, customId],
    );
    return res.rows[0] ? mapRow(res.rows[0]) : null;
  }

  async listByGuild(guildId: string): Promise<ComponentBindingRecord[]> {
    const res = await this.db.query<BindingRow>(
      'SELECT * FROM component_bindings WHERE guild_id = $1 ORDER BY updated_at DESC',
      [guildId],
    );
    return res.rows.map(mapRow);
  }

  async upsert(input: {
    guildId: string;
    customId: string;
    componentType: 2 | 3 | 5 | 6;
    action: ComponentBindingAction;
  }): Promise<ComponentBindingRecord> {
    const id = crypto.randomUUID();
    const res = await this.db.query<BindingRow>(
      `INSERT INTO component_bindings (id, guild_id, custom_id, component_type, action)
       VALUES ($1, $2, $3, $4, $5::jsonb)
       ON CONFLICT (guild_id, custom_id) DO UPDATE SET
         component_type = EXCLUDED.component_type,
         action = EXCLUDED.action,
         updated_at = NOW()
       RETURNING *`,
      [id, input.guildId, input.customId, input.componentType, JSON.stringify(input.action)],
    );
    return mapRow(res.rows[0]);
  }
}
