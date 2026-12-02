import crypto from 'node:crypto';
import type { MessagePayload, MessageTemplate, TemplateCategory } from '@lux-prism/shared';
import type { DbExecutor } from '../pool.js';

type TemplateRow = {
  id: string;
  guild_id: string | null;
  slug: string;
  name: string;
  description: string;
  category: TemplateCategory;
  is_system: boolean;
  payload: MessagePayload;
  created_by: string | null;
  created_at: Date | string;
  updated_at: Date | string;
};

function mapRow(row: TemplateRow): MessageTemplate {
  return {
    id: row.id,
    guildId: row.guild_id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    category: row.category,
    isSystem: row.is_system,
    payload: row.payload,
    createdBy: row.created_by,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80);
  return base || 'template';
}

export class TemplatesRepository {
  constructor(private readonly db: DbExecutor) {}

  async listForGuild(guildId: string): Promise<MessageTemplate[]> {
    const res = await this.db.query<TemplateRow>(
      `SELECT * FROM message_templates
       WHERE guild_id IS NULL OR guild_id = $1
       ORDER BY is_system DESC, category ASC, name ASC`,
      [guildId],
    );
    return res.rows.map(mapRow);
  }

  async getById(id: string): Promise<MessageTemplate | null> {
    const res = await this.db.query<TemplateRow>(
      'SELECT * FROM message_templates WHERE id = $1 LIMIT 1',
      [id],
    );
    return res.rows[0] ? mapRow(res.rows[0]) : null;
  }

  async create(input: {
    guildId: string;
    name: string;
    description?: string;
    category?: TemplateCategory;
    payload: MessagePayload;
    createdBy: string;
    slug?: string;
  }): Promise<MessageTemplate> {
    const id = crypto.randomUUID();
    const baseSlug = slugify(input.slug || input.name);
    const uniqueSlug = `${baseSlug}-${id.slice(0, 6)}`;

    const res = await this.db.query<TemplateRow>(
      `INSERT INTO message_templates (
        id, guild_id, slug, name, description, category, is_system, payload, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, FALSE, $7::jsonb, $8)
      RETURNING *`,
      [
        id,
        input.guildId,
        uniqueSlug,
        input.name.trim(),
        (input.description ?? '').trim(),
        input.category ?? 'custom',
        JSON.stringify(input.payload),
        input.createdBy,
      ],
    );
    return mapRow(res.rows[0]);
  }

  async update(
    id: string,
    guildId: string,
    patch: {
      name?: string;
      description?: string;
      category?: TemplateCategory;
      payload?: MessagePayload;
    },
  ): Promise<MessageTemplate | null> {
    const existing = await this.getById(id);
    if (!existing) return null;

    // System templates are global; editing one clones it as a guild-specific template
    if (existing.isSystem && existing.guildId === null) {
      return this.create({
        guildId,
        name: patch.name ?? `${existing.name} (Custom)`,
        description: patch.description ?? existing.description,
        category: patch.category ?? existing.category,
        payload: patch.payload ?? existing.payload,
        createdBy: 'system-override',
      });
    }

    if (existing.guildId !== guildId) {
      return null;
    }

    const res = await this.db.query<TemplateRow>(
      `UPDATE message_templates
       SET name = $1,
           description = $2,
           category = $3,
           payload = $4::jsonb,
           updated_at = NOW()
       WHERE id = $5 AND guild_id = $6
       RETURNING *`,
      [
        (patch.name ?? existing.name).trim(),
        (patch.description ?? existing.description).trim(),
        patch.category ?? existing.category,
        JSON.stringify(patch.payload ?? existing.payload),
        id,
        guildId,
      ],
    );
    return res.rows[0] ? mapRow(res.rows[0]) : null;
  }

  async duplicate(id: string, guildId: string, createdBy: string): Promise<MessageTemplate | null> {
    const existing = await this.getById(id);
    if (!existing) return null;
    if (existing.guildId !== null && existing.guildId !== guildId) return null;

    return this.create({
      guildId,
      name: `${existing.name} (Copy)`,
      description: existing.description,
      category: existing.category,
      payload: existing.payload,
      createdBy,
    });
  }

  async delete(id: string, guildId: string): Promise<boolean> {
    const res = await this.db.query(
      'DELETE FROM message_templates WHERE id = $1 AND guild_id = $2 AND is_system = FALSE',
      [id, guildId],
    );
    return (res.rowCount ?? 0) > 0;
  }
}
