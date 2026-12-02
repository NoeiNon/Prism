import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { Client } from 'discord.js';
import type { ComponentBindingsRepository } from '../../db/repositories/componentBindingsRepo.js';
import type { MessagesRepository } from '../../db/repositories/messagesRepo.js';
import type { TemplatesRepository } from '../../db/repositories/templatesRepo.js';
import type { WebhooksRepository } from '../../db/repositories/webhooksRepo.js';
import type { GuildResourceService } from '../../services/guildResourceService.js';
import type { DashboardSession } from '../../db/repositories/sessionsRepo.js';

const bindingActionSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('role_toggle'), roleId: z.string().regex(/^\d{17,20}$/) }),
  z.object({ kind: z.literal('role_add'), roleId: z.string().regex(/^\d{17,20}$/) }),
  z.object({ kind: z.literal('role_remove'), roleId: z.string().regex(/^\d{17,20}$/) }),
  z.object({
    kind: z.literal('ticket_open'),
    categoryLabel: z.string().max(40).optional(),
    welcomeMessage: z.string().max(1000).optional(),
  }),
  z.object({ kind: z.literal('ticket_close') }),
  z.object({ kind: z.literal('suggestion_open') }),
  z.object({ kind: z.literal('suggestion_vote'), direction: z.enum(['up', 'down']) }),
  z.object({ kind: z.literal('verify_roblox') }),
  z.object({
    kind: z.literal('ephemeral_reply'),
    title: z.string().max(150).optional(),
    message: z.string().min(1).max(1800),
  }),
  z.object({
    kind: z.literal('role_select_menu'),
    exclusive: z.boolean().optional(),
    roleMap: z.record(z.string(), z.string().regex(/^\d{17,20}$/)).optional(),
  }),
  z.object({
    kind: z.literal('role_picker'),
    allowedRoleIds: z.array(z.string().regex(/^\d{17,20}$/)).optional(),
  }),
  z.object({
    kind: z.literal('user_picker'),
    mode: z.enum(['inspect', 'ticket_add']).optional(),
  }),
]);

const upsertBindingBodySchema = z.object({
  customId: z.string().min(1).max(100),
  componentType: z.union([z.literal(2), z.literal(3), z.literal(5), z.literal(6)]),
  action: bindingActionSchema,
});

export async function registerGuildRoutes(
  app: FastifyInstance,
  deps: {
    requireGuildAdmin: (
      req: FastifyRequest<{ Params: { guildId: string } }>,
      reply: FastifyReply,
    ) => Promise<DashboardSession | null>;
    guildResources: GuildResourceService;
    bindingsRepo: ComponentBindingsRepository;
    templatesRepo: TemplatesRepository;
    webhooksRepo: WebhooksRepository;
    messagesRepo: MessagesRepository;
    discordClient: Client;
  },
): Promise<void> {
  app.get<{ Params: { guildId: string } }>(
    '/api/guilds/:guildId/resources',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;
      const { guildId } = request.params;

      const [{ channels, categories }, roles, emojis, templates, webhooks, recentMessages] =
        await Promise.all([
          deps.guildResources.listChannels(guildId),
          deps.guildResources.listRoles(guildId),
          deps.guildResources.listEmojis(guildId),
          deps.templatesRepo.listForGuild(guildId),
          deps.webhooksRepo.listByGuild(guildId),
          deps.messagesRepo.listByGuild(guildId, { limit: 10 }),
        ]);

      const guild = deps.discordClient.guilds.cache.get(guildId);

      return {
        guild: guild
          ? {
              id: guild.id,
              name: guild.name,
              iconUrl: guild.iconURL({ size: 128 }),
              memberCount: guild.memberCount,
            }
          : null,
        channels,
        categories,
        roles,
        emojis,
        stats: {
          templateCount: templates.length,
          webhookCount: webhooks.length,
          sentMessageCount: recentMessages.length,
          channelCount: channels.length,
        },
        recentMessages,
      };
    },
  );

  app.get<{ Params: { guildId: string }; Querystring: { q?: string } }>(
    '/api/guilds/:guildId/members',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;
      const members = await deps.guildResources.searchMembers(
        request.params.guildId,
        request.query.q ?? '',
      );
      return { members };
    },
  );

  app.get<{ Params: { guildId: string } }>(
    '/api/guilds/:guildId/bindings',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;
      const bindings = await deps.bindingsRepo.listByGuild(request.params.guildId);
      return { bindings };
    },
  );

  app.put<{ Params: { guildId: string }; Body: unknown }>(
    '/api/guilds/:guildId/bindings',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;

      const parsed = upsertBindingBodySchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Invalid binding payload', issues: parsed.error.issues });
      }

      const binding = await deps.bindingsRepo.upsert({
        guildId: request.params.guildId,
        ...parsed.data,
      });
      return { binding };
    },
  );
}
