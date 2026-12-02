import crypto from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Client } from 'discord.js';
import type { AppConfig } from '../config/env.js';
import type { GuildSettingsRepository } from '../db/repositories/guildSettingsRepo.js';
import type {
  DashboardSession,
  OAuthGuildSnapshot,
  SessionsRepository,
} from '../db/repositories/sessionsRepo.js';
import { isUserAuthorizedGuildAdmin } from '../bot/permissions.js';
import { signHmac, verifyHmac } from './crypto.js';

export const SESSION_COOKIE_NAME = 'lpg_session';
export const OAUTH_STATE_COOKIE_NAME = 'lpg_oauth_state';

export type DiscordUserProfile = {
  id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
};

export function buildDiscordAuthorizeUrl(config: AppConfig, state: string): string {
  const params = new URLSearchParams({
    client_id: config.DISCORD_CLIENT_ID,
    redirect_uri: config.DISCORD_REDIRECT_URI,
    response_type: 'code',
    scope: 'identify guilds',
    state,
    prompt: 'consent',
  });
  return `https://discord.com/api/oauth2/authorize?${params.toString()}`;
}

export async function exchangeDiscordOAuthCode(
  config: AppConfig,
  code: string,
): Promise<{ access_token: string; token_type: string; expires_in: number }> {
  const body = new URLSearchParams({
    client_id: config.DISCORD_CLIENT_ID,
    client_secret: config.DISCORD_CLIENT_SECRET,
    grant_type: 'authorization_code',
    code,
    redirect_uri: config.DISCORD_REDIRECT_URI,
  });

  const resp = await fetch('https://discord.com/api/v10/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!resp.ok) {
    throw new Error(`Discord OAuth token exchange failed (${resp.status})`);
  }
  return (await resp.json()) as { access_token: string; token_type: string; expires_in: number };
}

export async function fetchDiscordOAuthUser(accessToken: string): Promise<DiscordUserProfile> {
  const resp = await fetch('https://discord.com/api/v10/users/@me', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!resp.ok) {
    throw new Error(`Failed to fetch Discord user profile (${resp.status})`);
  }
  return (await resp.json()) as DiscordUserProfile;
}

export async function fetchDiscordOAuthGuilds(accessToken: string): Promise<OAuthGuildSnapshot[]> {
  const resp = await fetch('https://discord.com/api/v10/users/@me/guilds', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!resp.ok) {
    throw new Error(`Failed to fetch Discord user guilds (${resp.status})`);
  }
  return (await resp.json()) as OAuthGuildSnapshot[];
}

export function createSignedCookieValue(raw: string, secret: string): string {
  return `${raw}.${signHmac(raw, secret)}`;
}

export function verifySignedCookieValue(signed: string | undefined, secret: string): string | null {
  if (!signed) return null;
  const idx = signed.lastIndexOf('.');
  if (idx <= 0) return null;
  const raw = signed.slice(0, idx);
  const sig = signed.slice(idx + 1);
  if (!verifyHmac(raw, sig, secret)) return null;
  return raw;
}

export function generateRandomState(): string {
  return crypto.randomBytes(24).toString('hex');
}

export async function resolveAuthenticatedSession(
  request: FastifyRequest,
  sessionsRepo: SessionsRepository,
  sessionSecret: string,
): Promise<DashboardSession | null> {
  const signedCookie = request.cookies?.[SESSION_COOKIE_NAME];
  const sessionId = verifySignedCookieValue(signedCookie, sessionSecret);
  if (!sessionId) return null;
  return sessionsRepo.getValidById(sessionId);
}

export function makeAuthMiddleware(deps: {
  sessionsRepo: SessionsRepository;
  settingsRepo: GuildSettingsRepository;
  discordClient: Client;
  config: AppConfig;
}) {
  async function requireSession(request: FastifyRequest, reply: FastifyReply): Promise<DashboardSession | null> {
    const session = await resolveAuthenticatedSession(request, deps.sessionsRepo, deps.config.SESSION_SECRET);
    if (!session) {
      reply.code(401).send({ error: 'Authentication required. Please sign in with Discord.' });
      return null;
    }

    const method = request.method.toUpperCase();
    if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
      const csrfHeader = request.headers['x-csrf-token'];
      if (typeof csrfHeader !== 'string' || csrfHeader !== session.csrfToken) {
        reply.code(403).send({ error: 'Invalid or missing CSRF token' });
        return null;
      }
    }
    return session;
  }

  async function requireGuildAdmin(
    request: FastifyRequest<{ Params: { guildId: string } }>,
    reply: FastifyReply,
  ): Promise<DashboardSession | null> {
    const session = await requireSession(request, reply);
    if (!session) return null;

    const { guildId } = request.params;
    if (!/^\d{17,20}$/.test(guildId)) {
      reply.code(400).send({ error: 'Invalid Discord guild ID' });
      return null;
    }

    const settings = await deps.settingsRepo.get(guildId);
    const authorized = await isUserAuthorizedGuildAdmin({
      client: deps.discordClient,
      guildId,
      userId: session.userId,
      oauthGuilds: session.guilds,
      settings,
      superAdminIds: deps.config.SUPER_ADMIN_IDS,
    });

    if (!authorized) {
      reply.code(403).send({ error: 'You do not have administrator permissions for this Discord server.' });
      return null;
    }

    return session;
  }

  return { requireSession, requireGuildAdmin };
}
