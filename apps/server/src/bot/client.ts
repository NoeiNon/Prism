import {
  Client,
  Events,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
} from 'discord.js';
import type { AppConfig } from '../config/env.js';
import type { DbExecutor } from '../db/pool.js';
import type { ComponentBindingsRepository } from '../db/repositories/componentBindingsRepo.js';
import type { GuildSettingsRepository } from '../db/repositories/guildSettingsRepo.js';
import { createInteractionHandler } from './interactions.js';
import { safeErrorMessage } from '../security/redact.js';

export type PrismBotRuntime = {
  client: Client;
  start: () => Promise<void>;
  stop: () => Promise<void>;
};

export function createPrismBot(params: {
  config: AppConfig;
  db: DbExecutor;
  bindingsRepo: ComponentBindingsRepository;
  settingsRepo: GuildSettingsRepository;
  logger: {
    info: (obj: unknown, msg?: string) => void;
    warn: (obj: unknown, msg?: string) => void;
    error: (obj: unknown, msg?: string) => void;
  };
}): PrismBotRuntime {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.GuildEmojisAndStickers,
    ],
  });

  const interactionHandler = createInteractionHandler({
    db: params.db,
    bindingsRepo: params.bindingsRepo,
    settingsRepo: params.settingsRepo,
    logger: params.logger,
  });

  client.on(Events.InteractionCreate, interactionHandler);

  client.once(Events.ClientReady, async (readyClient) => {
    params.logger.info(
      { botTag: readyClient.user.tag, guilds: readyClient.guilds.cache.size },
      'Lux Prism Guardian is online',
    );

    try {
      const commands = [
        new SlashCommandBuilder()
          .setName('prism-status')
          .setDescription('Display Lux Prism Guardian status and latency')
          .toJSON(),
      ];
      const rest = new REST({ version: '10' }).setToken(params.config.DISCORD_TOKEN);
      await rest.put(Routes.applicationCommands(params.config.DISCORD_CLIENT_ID), { body: commands });
    } catch (err) {
      params.logger.warn({ err: safeErrorMessage(err) }, 'Could not register slash commands');
    }
  });

  client.on(Events.Error, (err) => {
    params.logger.error({ err: safeErrorMessage(err) }, 'Discord client error');
  });

  return {
    client,
    async start() {
      await client.login(params.config.DISCORD_TOKEN);
    },
    async stop() {
      client.destroy();
    },
  };
}
