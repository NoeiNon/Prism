import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Fastify, { type FastifyInstance } from 'fastify';
import fastifyCookie from '@fastify/cookie';
import fastifyCors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import type { Client } from 'discord.js';
import type { AppConfig } from '../config/env.js';
import type { DbExecutor } from '../db/pool.js';
import { GuildSettingsRepository } from '../db/repositories/guildSettingsRepo.js';
import { TemplatesRepository } from '../db/repositories/templatesRepo.js';
import { WebhooksRepository } from '../db/repositories/webhooksRepo.js';
import { MessagesRepository } from '../db/repositories/messagesRepo.js';
import { ComponentBindingsRepository } from '../db/repositories/componentBindingsRepo.js';
import { SessionsRepository } from '../db/repositories/sessionsRepo.js';
import { makeAuthMiddleware } from '../security/auth.js';
import { DiscordPermissionError } from '../bot/permissions.js';
import { safeErrorMessage } from '../security/redact.js';
import { GuildResourceService } from '../services/guildResourceService.js';
import { DiscordMessageService } from '../services/discordMessageService.js';
import { WebhookService } from '../services/webhookService.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerGuildRoutes } from './routes/guilds.js';
import { registerMessageRoutes } from './routes/messages.js';
import { registerWebhookRoutes } from './routes/webhooks.js';
import { registerTemplateRoutes } from './routes/templates.js';
import { registerHistoryAndSettingsRoutes } from './routes/historyAndSettings.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export type AppContainer = {
  app: FastifyInstance;
  repos: {
    settingsRepo: GuildSettingsRepository;
    templatesRepo: TemplatesRepository;
    webhooksRepo: WebhooksRepository;
    messagesRepo: MessagesRepository;
    bindingsRepo: ComponentBindingsRepository;
    sessionsRepo: SessionsRepository;
  };
};

export async function createServerApp(params: {
  config: AppConfig;
  db: DbExecutor;
  discordClient: Client;
}): Promise<AppContainer> {
  const app = Fastify({
    logger: {
      level: params.config.NODE_ENV === 'test' ? 'silent' : 'info',
      redact: [
        'req.headers.cookie',
        'req.headers.authorization',
        '*.token',
        '*.encrypted_token',
        '*.oauthAccessToken',
      ],
    },
    bodyLimit: 2 * 1024 * 1024,
  });

  await app.register(fastifyCookie);
  await app.register(fastifyCors, {
    origin: params.config.APP_URL,
    credentials: true,
  });

  const settingsRepo = new GuildSettingsRepository(params.db);
  const templatesRepo = new TemplatesRepository(params.db);
  const webhooksRepo = new WebhooksRepository(params.db, params.config.ENCRYPTION_KEY);
  const messagesRepo = new MessagesRepository(params.db);
  const bindingsRepo = new ComponentBindingsRepository(params.db);
  const sessionsRepo = new SessionsRepository(params.db, params.config.ENCRYPTION_KEY);

  const guildResources = new GuildResourceService(params.discordClient);
  const messageService = new DiscordMessageService(
    params.discordClient,
    messagesRepo,
    webhooksRepo,
    settingsRepo,
  );
  const webhookService = new WebhookService(params.discordClient, webhooksRepo);

  const { requireGuildAdmin } = makeAuthMiddleware({
    sessionsRepo,
    settingsRepo,
    discordClient: params.discordClient,
    config: params.config,
  });

  app.setErrorHandler((err, _request, reply) => {
    if (err instanceof DiscordPermissionError) {
      return reply.code(err.statusCode).send({ error: safeErrorMessage(err) });
    }
    const maybeDiscord = err as { status?: number; code?: number };
    if (maybeDiscord?.status && maybeDiscord.status >= 400 && maybeDiscord.status < 500) {
      return reply.code(maybeDiscord.status).send({ error: safeErrorMessage(err) });
    }
    app.log.error({ err: safeErrorMessage(err) }, 'Unhandled API error');
    return reply.code(500).send({ error: 'Internal server error' });
  });

  app.get('/api/health', async () => ({
    ok: true,
    service: 'lux-prism-guardian',
    botReady: params.discordClient.isReady(),
    uptimeSeconds: Math.floor(process.uptime()),
  }));

  await registerAuthRoutes(app, {
    config: params.config,
    sessionsRepo,
    settingsRepo,
    discordClient: params.discordClient,
  });

  await registerGuildRoutes(app, {
    requireGuildAdmin,
    guildResources,
    bindingsRepo,
    templatesRepo,
    webhooksRepo,
    messagesRepo,
    discordClient: params.discordClient,
  });

  await registerMessageRoutes(app, {
    requireGuildAdmin,
    messageService,
  });

  await registerWebhookRoutes(app, {
    requireGuildAdmin,
    webhookService,
  });

  await registerTemplateRoutes(app, {
    requireGuildAdmin,
    templatesRepo,
  });

  await registerHistoryAndSettingsRoutes(app, {
    requireGuildAdmin,
    messagesRepo,
    settingsRepo,
  });

  const webDistDir = path.resolve(__dirname, '../../../web/dist');
  if (fs.existsSync(webDistDir)) {
    await app.register(fastifyStatic, {
      root: webDistDir,
      prefix: '/',
      wildcard: false,
    });

    app.setNotFoundHandler((request, reply) => {
      if (request.url.startsWith('/api/')) {
        return reply.code(404).send({ error: 'API route not found' });
      }
      return reply.sendFile('index.html');
    });
  }

  return {
    app,
    repos: {
      settingsRepo,
      templatesRepo,
      webhooksRepo,
      messagesRepo,
      bindingsRepo,
      sessionsRepo,
    },
  };
}
