import { describe, expect, it, beforeAll } from 'vitest';
import { newDb } from 'pg-mem';
import { PermissionFlagsBits, type Client } from 'discord.js';
import { runMigrations } from '../apps/server/src/db/migrate.js';
import { seedBuiltInTemplates } from '../apps/server/src/db/seed.js';
import { createServerApp } from '../apps/server/src/api/app.js';
import { createSignedCookieValue, SESSION_COOKIE_NAME } from '../apps/server/src/security/auth.js';
import type { AppConfig } from '../apps/server/src/config/env.js';

const TEST_CONFIG: AppConfig = {
  NODE_ENV: 'test',
  PORT: 3000,
  HOST: '127.0.0.1',
  APP_URL: 'http://localhost:5173',
  API_PUBLIC_URL: 'http://localhost:3000',
  DATABASE_URL: 'postgresql://test:test@localhost:5432/test',
  DATABASE_SSL: false,
  ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  SESSION_SECRET: 'test-session-secret-at-least-32-characters-long',
  DISCORD_TOKEN: 'test-bot-token',
  DISCORD_CLIENT_ID: '111111111111111111',
  DISCORD_CLIENT_SECRET: 'test-client-secret',
  DISCORD_REDIRECT_URI: 'http://localhost:3000/api/auth/callback',
  SUPER_ADMIN_IDS: [],
};

const GUILD_ID = '900000000000000001';
const CHANNEL_ID = '900000000000000002';

function createTestDiscordClient(): {
  client: Client;
  sentPayloads: Array<{ channelId: string; body: unknown }>;
  editedPayloads: Array<{ messageId: string; body: unknown }>;
  deletedMessageIds: string[];
} {
  const sentPayloads: Array<{ channelId: string; body: unknown }> = [];
  const editedPayloads: Array<{ messageId: string; body: unknown }> = [];
  const deletedMessageIds: string[] = [];

  const mockPerms = {
    has: (flag: bigint) =>
      flag === PermissionFlagsBits.ViewChannel ||
      flag === PermissionFlagsBits.SendMessages ||
      flag === PermissionFlagsBits.EmbedLinks ||
      flag === PermissionFlagsBits.ManageWebhooks,
  };

  const mockChannel = {
    id: CHANNEL_ID,
    name: 'announcements',
    type: 0,
    parentId: null,
    rawPosition: 1,
    permissionsFor: () => mockPerms,
    send: async (body: unknown) => {
      sentPayloads.push({ channelId: CHANNEL_ID, body });
      return {
        id: '999000000000000001',
        url: `https://discord.com/channels/${GUILD_ID}/${CHANNEL_ID}/999000000000000001`,
      };
    },
    messages: {
      edit: async (messageId: string, body: unknown) => {
        editedPayloads.push({ messageId, body });
        return { id: messageId };
      },
      delete: async (messageId: string) => {
        deletedMessageIds.push(messageId);
      },
    },
    createWebhook: async (opts: { name: string }) => ({
      id: '888000000000000001',
      name: opts.name,
      token: 'discord-webhook-secret-token-9999',
      avatarURL: () => null,
    }),
  };

  const mockGuild = {
    id: GUILD_ID,
    name: 'Lux Prism Test Realm',
    memberCount: 42,
    iconURL: () => null,
    channels: {
      cache: new Map([[CHANNEL_ID, mockChannel]]),
      fetch: async (id?: string) => (id ? mockChannel : new Map([[CHANNEL_ID, mockChannel]])),
    },
    roles: {
      fetch: async () => new Map(),
    },
    emojis: {
      fetch: async () => new Map(),
    },
    members: {
      me: { id: '111111111111111111' },
      fetchMe: async () => ({ id: '111111111111111111' }),
      fetch: async () => null,
      list: async () => new Map(),
      search: async () => new Map(),
    },
    fetchWebhooks: async () => new Map(),
  };

  const client = {
    isReady: () => true,
    ws: { ping: 18 },
    user: {
      id: '111111111111111111',
      username: 'Lux Prism Guardian',
      displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png',
    },
    guilds: {
      cache: new Map([[GUILD_ID, mockGuild]]),
    },
  } as unknown as Client;

  return { client, sentPayloads, editedPayloads, deletedMessageIds };
}

describe('PostgreSQL Persistence, Security & REST API Integration', () => {
  let dbPool: ReturnType<ReturnType<typeof newDb>['adapters']['createPg']>['Pool'];

  beforeAll(async () => {
    const mem = newDb();
    const pg = mem.adapters.createPg();
    dbPool = new pg.Pool();
    await runMigrations(dbPool);
    const seeded = await seedBuiltInTemplates(dbPool);
    expect(seeded).toBe(13);
  });

  it('enforces auth & CSRF, persists templates/settings/messages, and never exposes webhook tokens', async () => {
    const { client, sentPayloads, editedPayloads, deletedMessageIds } = createTestDiscordClient();
    const { app, repos } = await createServerApp({
      config: TEST_CONFIG,
      db: dbPool,
      discordClient: client,
    });

    // Unauthenticated request must fail with 401
    const unauthRes = await app.inject({
      method: 'GET',
      url: `/api/guilds/${GUILD_ID}/templates`,
    });
    expect(unauthRes.statusCode).toBe(401);

    // Create authenticated guild admin session
    const session = await repos.sessionsRepo.create({
      userId: '777000000000000001',
      username: 'prismadmin',
      globalName: 'Archmage',
      avatar: null,
      oauthAccessToken: 'oauth-token-123',
      guilds: [
        {
          id: GUILD_ID,
          name: 'Lux Prism Test Realm',
          icon: null,
          owner: true,
          permissions: String(PermissionFlagsBits.Administrator),
        },
      ],
    });
    const cookieVal = createSignedCookieValue(session.id, TEST_CONFIG.SESSION_SECRET);
    const cookieHeader = `${SESSION_COOKIE_NAME}=${cookieVal}`;

    // 1. Templates: verify 13 seeded templates + create + duplicate + export
    const listTplRes = await app.inject({
      method: 'GET',
      url: `/api/guilds/${GUILD_ID}/templates`,
      headers: { cookie: cookieHeader },
    });
    expect(listTplRes.statusCode).toBe(200);
    const listTplBody = listTplRes.json();
    expect(listTplBody.templates).toHaveLength(13);

    // Missing CSRF header on POST must return 403
    const noCsrfRes = await app.inject({
      method: 'POST',
      url: `/api/guilds/${GUILD_ID}/templates`,
      headers: { cookie: cookieHeader },
      payload: {
        name: 'Custom Decree',
        payload: { content: 'Hello' },
      },
    });
    expect(noCsrfRes.statusCode).toBe(403);

    const createTplRes = await app.inject({
      method: 'POST',
      url: `/api/guilds/${GUILD_ID}/templates`,
      headers: { cookie: cookieHeader, 'x-csrf-token': session.csrfToken },
      payload: {
        name: 'Raid Callout',
        description: 'Custom template',
        category: 'announcements',
        payload: {
          embeds: [{ title: 'Midnight Raid', description: 'Gather at the gate', color: 0x9333ea }],
        },
      },
    });
    expect(createTplRes.statusCode).toBe(201);
    const createdTplId = createTplRes.json().template.id;

    const dupTplRes = await app.inject({
      method: 'POST',
      url: `/api/guilds/${GUILD_ID}/templates/${createdTplId}/duplicate`,
      headers: { cookie: cookieHeader, 'x-csrf-token': session.csrfToken },
    });
    expect(dupTplRes.statusCode).toBe(201);
    expect(dupTplRes.json().template.name).toContain('(Copy)');

    // 2. Webhooks: create webhook & verify raw token is NEVER leaked in API response
    const createWhRes = await app.inject({
      method: 'POST',
      url: `/api/guilds/${GUILD_ID}/webhooks`,
      headers: { cookie: cookieHeader, 'x-csrf-token': session.csrfToken },
      payload: {
        channelId: CHANNEL_ID,
        name: 'Prism Herald',
      },
    });
    expect(createWhRes.statusCode).toBe(201);
    const whBody = createWhRes.json().webhook;
    expect(whBody.tokenHint).toBe('••••9999');
    expect(JSON.stringify(whBody)).not.toContain('discord-webhook-secret-token-9999');

    // 3. Messages: send, edit, delete & verify history persistence
    const sendRes = await app.inject({
      method: 'POST',
      url: `/api/guilds/${GUILD_ID}/messages/send`,
      headers: { cookie: cookieHeader, 'x-csrf-token': session.csrfToken },
      payload: {
        channelId: CHANNEL_ID,
        senderType: 'bot',
        payload: {
          content: 'Greetings Guardians!',
          embeds: [{ title: 'Prism Update', description: 'Live dispatch', color: 0xd4af37 }],
        },
      },
    });
    expect(sendRes.statusCode).toBe(201);
    expect(sentPayloads).toHaveLength(1);
    const msgId = sendRes.json().message.id;

    const editRes = await app.inject({
      method: 'PATCH',
      url: `/api/guilds/${GUILD_ID}/messages/${msgId}`,
      headers: { cookie: cookieHeader, 'x-csrf-token': session.csrfToken },
      payload: {
        payload: {
          content: 'Greetings Guardians! (Updated)',
          embeds: [{ title: 'Prism Update v2', description: 'Edited live', color: 0x9333ea }],
        },
      },
    });
    expect(editRes.statusCode).toBe(200);
    expect(editRes.json().message.status).toBe('edited');
    expect(editedPayloads).toHaveLength(1);

    const delRes = await app.inject({
      method: 'DELETE',
      url: `/api/guilds/${GUILD_ID}/messages/${msgId}`,
      headers: { cookie: cookieHeader, 'x-csrf-token': session.csrfToken },
    });
    expect(delRes.statusCode).toBe(200);
    expect(delRes.json().message.status).toBe('deleted');
    expect(deletedMessageIds).toEqual(['999000000000000001']);

    // 4. Guild settings persistence
    const saveSettingsRes = await app.inject({
      method: 'PUT',
      url: `/api/guilds/${GUILD_ID}/settings`,
      headers: { cookie: cookieHeader, 'x-csrf-token': session.csrfToken },
      payload: {
        selfAssignableRoleIds: ['555000000000000001'],
        defaultEmbedColor: 0xd4af37,
      },
    });
    expect(saveSettingsRes.statusCode).toBe(200);
    expect(saveSettingsRes.json().settings.selfAssignableRoleIds).toEqual(['555000000000000001']);

    await app.close();
  });
});
