import type { FastifyInstance } from 'fastify';
import type { Client } from 'discord.js';
import type { AppConfig } from '../../config/env.js';
import type { GuildSettingsRepository } from '../../db/repositories/guildSettingsRepo.js';
import type { SessionsRepository } from '../../db/repositories/sessionsRepo.js';
import {
  buildDiscordAuthorizeUrl,
  createSignedCookieValue,
  exchangeDiscordOAuthCode,
  fetchDiscordOAuthGuilds,
  fetchDiscordOAuthUser,
  generateRandomState,
  OAUTH_STATE_COOKIE_NAME,
  resolveAuthenticatedSession,
  SESSION_COOKIE_NAME,
  verifySignedCookieValue,
} from '../../security/auth.js';
import { isUserAuthorizedGuildAdmin } from '../../bot/permissions.js';
import { safeErrorMessage } from '../../security/redact.js';

export async function registerAuthRoutes(
  app: FastifyInstance,
  deps: {
    config: AppConfig;
    sessionsRepo: SessionsRepository;
    settingsRepo: GuildSettingsRepository;
    discordClient: Client;
  },
): Promise<void> {
  app.get('/api/auth/login', async (_request, reply) => {
    const state = generateRandomState();
    const signedState = createSignedCookieValue(state, deps.config.SESSION_SECRET);
    reply.setCookie(OAUTH_STATE_COOKIE_NAME, signedState, {
      httpOnly: true,
      sameSite: 'lax',
      secure: deps.config.NODE_ENV === 'production',
      path: '/',
      maxAge: 600,
    });
    return reply.redirect(buildDiscordAuthorizeUrl(deps.config, state));
  });

  app.get<{ Querystring: { code?: string; state?: string; error?: string } }>(
    '/api/auth/callback',
    async (request, reply) => {
      const { code, state, error } = request.query;
      if (error) {
        return reply.redirect(`${deps.config.APP_URL}/login?error=${encodeURIComponent(error)}`);
      }

      const signedState = request.cookies?.[OAUTH_STATE_COOKIE_NAME];
      const expectedState = verifySignedCookieValue(signedState, deps.config.SESSION_SECRET);
      reply.clearCookie(OAUTH_STATE_COOKIE_NAME, { path: '/' });

      if (!code || !state || !expectedState || state !== expectedState) {
        return reply.redirect(`${deps.config.APP_URL}/login?error=invalid_oauth_state`);
      }

      try {
        const tokenData = await exchangeDiscordOAuthCode(deps.config, code);
        const [profile, guilds] = await Promise.all([
          fetchDiscordOAuthUser(tokenData.access_token),
          fetchDiscordOAuthGuilds(tokenData.access_token),
        ]);

        const session = await deps.sessionsRepo.create({
          userId: profile.id,
          username: profile.username,
          globalName: profile.global_name,
          avatar: profile.avatar,
          oauthAccessToken: tokenData.access_token,
          guilds,
        });

        const signedSession = createSignedCookieValue(session.id, deps.config.SESSION_SECRET);
        reply.setCookie(SESSION_COOKIE_NAME, signedSession, {
          httpOnly: true,
          sameSite: 'lax',
          secure: deps.config.NODE_ENV === 'production',
          path: '/',
          maxAge: 7 * 24 * 60 * 60,
        });

        return reply.redirect(deps.config.APP_URL);
      } catch (err) {
        app.log.error({ err: safeErrorMessage(err) }, 'OAuth callback error');
        return reply.redirect(`${deps.config.APP_URL}/login?error=oauth_failed`);
      }
    },
  );

  app.get('/api/auth/me', async (request, reply) => {
    const session = await resolveAuthenticatedSession(
      request,
      deps.sessionsRepo,
      deps.config.SESSION_SECRET,
    );
    if (!session) {
      return reply.code(401).send({ authenticated: false });
    }

    const authorizedGuilds: Array<{
      id: string;
      name: string;
      iconUrl: string | null;
      memberCount: number;
    }> = [];

    for (const guild of deps.discordClient.guilds.cache.values()) {
      const settings = await deps.settingsRepo.get(guild.id);
      const allowed = await isUserAuthorizedGuildAdmin({
        client: deps.discordClient,
        guildId: guild.id,
        userId: session.userId,
        oauthGuilds: session.guilds,
        settings,
        superAdminIds: deps.config.SUPER_ADMIN_IDS,
      });
      if (allowed) {
        authorizedGuilds.push({
          id: guild.id,
          name: guild.name,
          iconUrl: guild.iconURL({ size: 128 }),
          memberCount: guild.memberCount,
        });
      }
    }

    return {
      authenticated: true,
      csrfToken: session.csrfToken,
      user: {
        id: session.userId,
        username: session.username,
        globalName: session.globalName,
        avatarUrl: session.avatar
          ? `https://cdn.discordapp.com/avatars/${session.userId}/${session.avatar}.png?size=128`
          : null,
      },
      guilds: authorizedGuilds,
      bot: deps.discordClient.user
        ? {
            id: deps.discordClient.user.id,
            username: deps.discordClient.user.username,
            avatarUrl: deps.discordClient.user.displayAvatarURL({ size: 128 }),
            online: deps.discordClient.isReady(),
            ping: deps.discordClient.ws.ping,
          }
        : null,
    };
  });

  app.post('/api/auth/logout', async (request, reply) => {
    const session = await resolveAuthenticatedSession(
      request,
      deps.sessionsRepo,
      deps.config.SESSION_SECRET,
    );
    if (session) {
      await deps.sessionsRepo.deleteById(session.id);
    }
    reply.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    return { ok: true };
  });
}
