import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
  parseDiscordOrDiscohookJson,
  validateMessagePayload,
  type TemplateCategory,
} from '@lux-prism/shared';
import type { DashboardSession } from '../../db/repositories/sessionsRepo.js';
import type { TemplatesRepository } from '../../db/repositories/templatesRepo.js';

const categoryEnum = z.enum([
  'onboarding',
  'governance',
  'announcements',
  'community',
  'panels',
  'custom',
]);

const createTemplateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(500).optional(),
  category: categoryEnum.optional(),
  payload: z.unknown(),
});

const updateTemplateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(500).optional(),
  category: categoryEnum.optional(),
  payload: z.unknown().optional(),
});

const importTemplateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(500).optional(),
  category: categoryEnum.optional(),
  json: z.string().min(2),
});

export async function registerTemplateRoutes(
  app: FastifyInstance,
  deps: {
    requireGuildAdmin: (
      req: FastifyRequest<{ Params: { guildId: string } }>,
      reply: FastifyReply,
    ) => Promise<DashboardSession | null>;
    templatesRepo: TemplatesRepository;
  },
): Promise<void> {
  app.get<{ Params: { guildId: string } }>(
    '/api/guilds/:guildId/templates',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;
      const templates = await deps.templatesRepo.listForGuild(request.params.guildId);
      return { templates };
    },
  );

  app.post<{ Params: { guildId: string }; Body: unknown }>(
    '/api/guilds/:guildId/templates',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;

      const parsed = createTemplateSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Invalid template metadata', issues: parsed.error.issues });
      }

      const check = validateMessagePayload(parsed.data.payload, { requireBody: true });
      if (!check.valid || !check.data) {
        return reply.code(400).send({ error: 'Invalid template message payload', issues: check.issues });
      }

      const template = await deps.templatesRepo.create({
        guildId: request.params.guildId,
        name: parsed.data.name,
        description: parsed.data.description,
        category: parsed.data.category as TemplateCategory | undefined,
        payload: check.data,
        createdBy: session.userId,
      });
      return reply.code(201).send({ template });
    },
  );

  app.patch<{ Params: { guildId: string; id: string }; Body: unknown }>(
    '/api/guilds/:guildId/templates/:id',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;

      const parsed = updateTemplateSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Invalid template update', issues: parsed.error.issues });
      }

      let validatedPayload;
      if (parsed.data.payload !== undefined) {
        const check = validateMessagePayload(parsed.data.payload, { requireBody: true });
        if (!check.valid || !check.data) {
          return reply.code(400).send({ error: 'Invalid message payload', issues: check.issues });
        }
        validatedPayload = check.data;
      }

      const template = await deps.templatesRepo.update(request.params.id, request.params.guildId, {
        name: parsed.data.name,
        description: parsed.data.description,
        category: parsed.data.category,
        payload: validatedPayload,
      });
      if (!template) {
        return reply.code(404).send({ error: 'Template not found' });
      }
      return { template };
    },
  );

  app.post<{ Params: { guildId: string; id: string } }>(
    '/api/guilds/:guildId/templates/:id/duplicate',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;

      const template = await deps.templatesRepo.duplicate(
        request.params.id,
        request.params.guildId,
        session.userId,
      );
      if (!template) {
        return reply.code(404).send({ error: 'Template not found' });
      }
      return reply.code(201).send({ template });
    },
  );

  app.post<{ Params: { guildId: string }; Body: unknown }>(
    '/api/guilds/:guildId/templates/import',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;

      const parsed = importTemplateSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.code(400).send({ error: 'Invalid import request' });
      }

      // Support either full exported template JSON ({ name, description, category, payload }) or Discord/Discohook JSON
      let importedName = parsed.data.name;
      let importedDesc = parsed.data.description;
      let importedCat = parsed.data.category;
      let rawPayloadInput: string | unknown = parsed.data.json;

      try {
        const rawObj = JSON.parse(parsed.data.json) as Record<string, unknown>;
        if (rawObj && typeof rawObj === 'object' && 'payload' in rawObj && rawObj.payload) {
          importedName = importedName || (typeof rawObj.name === 'string' ? rawObj.name : undefined);
          importedDesc = importedDesc || (typeof rawObj.description === 'string' ? rawObj.description : undefined);
          if (!importedCat && typeof rawObj.category === 'string') {
            const catParsed = categoryEnum.safeParse(rawObj.category);
            if (catParsed.success) importedCat = catParsed.data;
          }
          rawPayloadInput = rawObj.payload;
        }
      } catch {
        // Handled by parseDiscordOrDiscohookJson below
      }

      const result = parseDiscordOrDiscohookJson(rawPayloadInput);
      if (!result.valid || !result.payload) {
        return reply.code(400).send({ error: 'Imported JSON failed Discord validation', issues: result.issues });
      }

      const template = await deps.templatesRepo.create({
        guildId: request.params.guildId,
        name: importedName || `Imported Template ${new Date().toISOString().slice(0, 10)}`,
        description: importedDesc || 'Imported via JSON',
        category: (importedCat as TemplateCategory) || 'custom',
        payload: result.payload,
        createdBy: session.userId,
      });
      return reply.code(201).send({ template, warnings: result.warnings });
    },
  );

  app.get<{ Params: { guildId: string; id: string } }>(
    '/api/guilds/:guildId/templates/:id/export',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;

      const tpl = await deps.templatesRepo.getById(request.params.id);
      if (!tpl || (tpl.guildId !== null && tpl.guildId !== request.params.guildId)) {
        return reply.code(404).send({ error: 'Template not found' });
      }

      return {
        name: tpl.name,
        description: tpl.description,
        category: tpl.category,
        payload: tpl.payload,
      };
    },
  );

  app.delete<{ Params: { guildId: string; id: string } }>(
    '/api/guilds/:guildId/templates/:id',
    async (request, reply) => {
      const session = await deps.requireGuildAdmin(request, reply);
      if (!session) return;

      const deleted = await deps.templatesRepo.delete(request.params.id, request.params.guildId);
      if (!deleted) {
        return reply.code(404).send({ error: 'Custom template not found (system templates cannot be deleted)' });
      }
      return { ok: true };
    },
  );
}
