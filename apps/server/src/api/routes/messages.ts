import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { parseDiscordOrDiscohookJson, validateMessagePayload } from '@lux-prism/shared';
import type { DashboardSession } from '../../db/repositories/sessionsRepo.js';
import type { DiscordMessageService } from '../../services/discordMessageService.js';

const sendBodySchema = z.object({
  channelId: z.string().regex(/^\d{17,20}$/, 'Valid destination channel ID is required'),
  senderType: z.enum(['bot', 'webhook']),
  webhookId: z.string().uuid().nullable().optional(),
  payload: z.unknown(),
});

const editBodySchema = z.object({
  payload: z.unknown(),
});

const duplicateBodySchema = z.object({
  targetChannelId: z.string().regex(/^\d{17,20}$/).optional(),
});

export async function registerMessageRoutes(
  app: FastifyInstance,
  deps: {
    requireGuildAdmin: (
      req: FastifyRequest<{ Params: { guildId: string } }>,
      reply: FastifyReply,
    ) => Promise<DashboardSession | null>;
    messageService: DiscordMessageService;
  },
): Promise<void> {
  app.post<{ Params: { guildId: string }; Body: { json?: string; payload?: unknown } }>(
    '/api/guilds/:guildId/messages/validate',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;

      const body = request.body ?? {};
      if (typeof body.json === 'string') {
        return parseDiscordOrDiscohookJson(body.json);
      }
      return validateMessagePayload(body.payload, { requireBody: true });
    },
  );

  app.post<{ Params: { guildId: string }; Body: unknown }>(
    '/api/guilds/:guildId/messages/send',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;

      const parsed = sendBodySchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: parsed.error.issues[0]?.message || 'Invalid send request',
          issues: parsed.error.issues,
        });
      }

      const record = await deps.messageService.sendMessage({
        guildId: request.params.guildId,
        channelId: parsed.data.channelId,
        senderType: parsed.data.senderType,
        webhookId: parsed.data.webhookId,
        payload: parsed.data.payload as never,
        userId: session.userId,
        userTag: session.globalName || session.username,
      });
      return reply.code(201).send({ message: record });
    },
  );

  app.patch<{ Params: { guildId: string; recordId: string }; Body: unknown }>(
    '/api/guilds/:guildId/messages/:recordId',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;

      const parsed = editBodySchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Invalid edit request' });
      }

      const record = await deps.messageService.editMessage({
        guildId: request.params.guildId,
        recordId: request.params.recordId,
        payload: parsed.data.payload as never,
        userId: session.userId,
      });
      return { message: record };
    },
  );

  app.post<{ Params: { guildId: string; recordId: string }; Body: unknown }>(
    '/api/guilds/:guildId/messages/:recordId/duplicate',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;

      const parsed = duplicateBodySchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Invalid duplicate request' });
      }

      const record = await deps.messageService.duplicateMessage({
        guildId: request.params.guildId,
        recordId: request.params.recordId,
        targetChannelId: parsed.data.targetChannelId,
        userId: session.userId,
        userTag: session.globalName || session.username,
      });
      return reply.code(201).send({ message: record });
    },
  );

  app.delete<{ Params: { guildId: string; recordId: string } }>(
    '/api/guilds/:guildId/messages/:recordId',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;

      const record = await deps.messageService.deleteMessage({
        guildId: request.params.guildId,
        recordId: request.params.recordId,
        userId: session.userId,
      });
      return { message: record };
    },
  );
}
