import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { DashboardSession } from '../../db/repositories/sessionsRepo.js';
import type { MessagesRepository } from '../../db/repositories/messagesRepo.js';
import type { GuildSettingsRepository } from '../../db/repositories/guildSettingsRepo.js';

const snowflakeOptional = z.string().regex(/^\d{17,20}$/).nullable().optional();

const updateSettingsSchema = z.object({
  adminRoleIds: z.array(z.string().regex(/^\d{17,20}$/)).max(25).optional(),
  selfAssignableRoleIds: z.array(z.string().regex(/^\d{17,20}$/)).max(100).optional(),
  ticketCategoryId: snowflakeOptional,
  ticketSupportRoleId: snowflakeOptional,
  ticketLogChannelId: snowflakeOptional,
  suggestionChannelId: snowflakeOptional,
  verifiedRoleId: snowflakeOptional,
  verificationLogChannelId: snowflakeOptional,
  auditLogChannelId: snowflakeOptional,
  defaultEmbedColor: z.number().int().min(0).max(0xffffff).optional(),
});

export async function registerHistoryAndSettingsRoutes(
  app: FastifyInstance,
  deps: {
    requireGuildAdmin: (
      req: FastifyRequest<{ Params: { guildId: string } }>,
      reply: FastifyReply,
    ) => Promise<DashboardSession | null>;
    messagesRepo: MessagesRepository;
    settingsRepo: GuildSettingsRepository;
  },
): Promise<void> {
  app.get<{
    Params: { guildId: string };
    Querystring: { status?: string; channelId?: string; limit?: string };
  }>('/api/guilds/:guildId/history', async (request, reply) => {
    const session = await deps.requireGuildAdmin(request, reply);
    if (!session) return;

    const messages = await deps.messagesRepo.listByGuild(request.params.guildId, {
      status: request.query.status,
      channelId: request.query.channelId,
      limit: request.query.limit ? Number(request.query.limit) : 50,
    });
    return { messages };
  });

  app.get<{ Params: { guildId: string } }>(
    '/api/guilds/:guildId/settings',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;
      const settings = await deps.settingsRepo.get(request.params.guildId);
      return { settings };
    },
  );

  app.put<{ Params: { guildId: string }; Body: unknown }>(
    '/api/guilds/:guildId/settings',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;

      const parsed = updateSettingsSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Invalid guild settings', issues: parsed.error.issues });
      }

      const settings = await deps.settingsRepo.upsert(request.params.guildId, parsed.data);
      return { settings };
    },
  );
}
