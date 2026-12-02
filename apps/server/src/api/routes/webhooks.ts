import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { isValidHttpUrl } from '@lux-prism/shared';
import type { DashboardSession } from '../../db/repositories/sessionsRepo.js';
import type { WebhookService } from '../../services/webhookService.js';

const createWebhookSchema = z.object({
  channelId: z.string().regex(/^\d{17,20}$/, 'Valid Discord channel ID is required'),
  name: z
    .string()
    .trim()
    .min(1, 'Webhook name is required')
    .max(80, 'Webhook name must be 80 characters or fewer')
    .refine((n) => !n.toLowerCase().includes('clyde') && !n.toLowerCase().includes('discord'), {
      message: 'Discord forbids "clyde" or "discord" in webhook names',
    }),
  avatarUrl: z
    .string()
    .trim()
    .refine((u) => u === '' || isValidHttpUrl(u), 'Avatar URL must be a valid http(s) URL')
    .nullable()
    .optional(),
});

const updateWebhookSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .refine((n) => !n.toLowerCase().includes('clyde') && !n.toLowerCase().includes('discord'), {
      message: 'Discord forbids "clyde" or "discord" in webhook names',
    })
    .optional(),
  avatarUrl: z
    .string()
    .trim()
    .refine((u) => u === '' || isValidHttpUrl(u), 'Avatar URL must be a valid http(s) URL')
    .nullable()
    .optional(),
});

export async function registerWebhookRoutes(
  app: FastifyInstance,
  deps: {
    requireGuildAdmin: (
      req: FastifyRequest<{ Params: { guildId: string } }>,
      reply: FastifyReply,
    ) => Promise<DashboardSession | null>;
    webhookService: WebhookService;
  },
): Promise<void> {
  app.get<{ Params: { guildId: string } }>(
    '/api/guilds/:guildId/webhooks',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;
      const webhooks = await deps.webhookService.listAndSyncGuildWebhooks(request.params.guildId);
      return { webhooks };
    },
  );

  app.post<{ Params: { guildId: string }; Body: unknown }>(
    '/api/guilds/:guildId/webhooks',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;

      const parsed = createWebhookSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: parsed.error.issues[0]?.message || 'Invalid webhook payload',
          issues: parsed.error.issues,
        });
      }

      const webhook = await deps.webhookService.createWebhook({
        guildId: request.params.guildId,
        channelId: parsed.data.channelId,
        name: parsed.data.name,
        avatarUrl: parsed.data.avatarUrl || null,
        userId: session.userId,
      });
      return reply.code(201).send({ webhook });
    },
  );

  app.patch<{ Params: { guildId: string; id: string }; Body: unknown }>(
    '/api/guilds/:guildId/webhooks/:id',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;

      const parsed = updateWebhookSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({
          error: parsed.error.issues[0]?.message || 'Invalid webhook update payload',
        });
      }

      const webhook = await deps.webhookService.updateWebhookProfile({
        guildId: request.params.guildId,
        id: request.params.id,
        name: parsed.data.name,
        avatarUrl: parsed.data.avatarUrl,
      });
      return { webhook };
    },
  );

  app.delete<{ Params: { guildId: string; id: string } }>(
    '/api/guilds/:guildId/webhooks/:id',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;

      await deps.webhookService.deleteWebhook({
        guildId: request.params.guildId,
        id: request.params.id,
      });
      return { ok: true };
    },
  );
}
