import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BUILT_IN_TEMPLATES } from '@lux-prism/shared';
import type { DbExecutor } from './pool.js';
import { createPool } from './pool.js';
import 'dotenv/config';

export async function seedBuiltInTemplates(db: DbExecutor): Promise<number> {
  let count = 0;
  for (const tpl of BUILT_IN_TEMPLATES) {
    const existing = await db.query<{ id: string }>(
      'SELECT id FROM message_templates WHERE guild_id IS NULL AND slug = $1 LIMIT 1',
      [tpl.slug],
    );
    if (existing.rows.length > 0) {
      await db.query(
        `UPDATE message_templates
         SET name = $1, description = $2, category = $3, is_system = TRUE, payload = $4::jsonb, updated_at = NOW()
         WHERE id = $5`,
        [tpl.name, tpl.description, tpl.category, JSON.stringify(tpl.payload), existing.rows[0].id],
      );
    } else {
      await db.query(
        `INSERT INTO message_templates (id, guild_id, slug, name, description, category, is_system, payload, created_by)
         VALUES ($1, NULL, $2, $3, $4, $5, TRUE, $6::jsonb, NULL)`,
        [crypto.randomUUID(), tpl.slug, tpl.name, tpl.description, tpl.category, JSON.stringify(tpl.payload)],
      );
    }
    count++;
  }
  return count;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('DATABASE_URL is required to seed templates');
    process.exit(1);
  }
  const pool = createPool(databaseUrl, process.env.DATABASE_SSL === 'true');
  seedBuiltInTemplates(pool)
    .then((count) => {
      console.log(`Seeded ${count} built-in Lux Prism Guardian templates.`);
      return pool.end();
    })
    .catch((err) => {
      console.error('Template seeding failed:', err);
      process.exit(1);
    });
}
