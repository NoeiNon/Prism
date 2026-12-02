import { getConfig } from './config/env.js';
import { closePool, getPool } from './db/pool.js';
import { runMigrations } from './db/migrate.js';
import { seedBuiltInTemplates } from './db/seed.js';
import { GuildSettingsRepository } from './db/repositories/guildSettingsRepo.js';
import { ComponentBindingsRepository } from './db/repositories/componentBindingsRepo.js';
import { createPrismBot } from './bot/client.js';
import { createServerApp } from './api/app.js';

async function main() {
  const config = getConfig();
  const pool = getPool(config.DATABASE_URL, config.DATABASE_SSL);

  console.log('Running PostgreSQL migrations...');
  const applied = await runMigrations(pool);
  if (applied.length > 0) {
    console.log(`Applied migrations: ${applied.join(', ')}`);
  }

  const seeded = await seedBuiltInTemplates(pool);
  console.log(`Verified ${seeded} built-in Lux Prism templates.`);

  const settingsRepo = new GuildSettingsRepository(pool);
  const bindingsRepo = new ComponentBindingsRepository(pool);

  // Create lightweight logger before Fastify boots
  const botRuntime = createPrismBot({
    config,
    db: pool,
    bindingsRepo,
    settingsRepo,
    logger: {
      info: (obj, msg) => console.log(msg || '', obj),
      warn: (obj, msg) => console.warn(msg || '', obj),
      error: (obj, msg) => console.error(msg || '', obj),
    },
  });

  const { app, repos } = await createServerApp({
    config,
    db: pool,
    discordClient: botRuntime.client,
  });

  // Periodic session pruning (every hour)
  const pruneTimer = setInterval(() => {
    repos.sessionsRepo.pruneExpired().catch(() => undefined);
  }, 60 * 60 * 1000);

  await botRuntime.start();
  await app.listen({ port: config.PORT, host: config.HOST });
  console.log(`Lux Prism Guardian Dashboard API listening on http://${config.HOST}:${config.PORT}`);

  const shutdown = async () => {
    clearInterval(pruneTimer);
    await app.close().catch(() => undefined);
    await botRuntime.stop();
    await closePool();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
