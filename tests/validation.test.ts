import { describe, expect, it } from 'vitest';
import {
  BUILT_IN_TEMPLATES,
  decodeBuiltInCustomId,
  encodeBuiltInActionCustomId,
  parseDiscordOrDiscohookJson,
  toDiscohookJson,
  toDiscordApiPayload,
  validateMessagePayload,
} from '@lux-prism/shared';

describe('Discord Message & Embed Validation', () => {
  it('validates all 13 built-in Lux Prism Guardian templates', () => {
    expect(BUILT_IN_TEMPLATES).toHaveLength(13);
    for (const tpl of BUILT_IN_TEMPLATES) {
      const result = validateMessagePayload(tpl.payload, { requireBody: true });
      expect(result.valid, `Template ${tpl.slug} failed: ${JSON.stringify(result.issues)}`).toBe(true);
    }
  });

  it('rejects empty messages when requireBody is true', () => {
    const res = validateMessagePayload({}, { requireBody: true });
    expect(res.valid).toBe(false);
    expect(res.issues[0]?.path).toBe('message');
  });

  it('enforces the 6000-character combined embed limit', () => {
    const bigEmbed = {
      title: 'A'.repeat(256),
      description: 'B'.repeat(4096),
      fields: [{ name: 'F', value: 'C'.repeat(1024) }],
    };
    const res = validateMessagePayload({
      embeds: [bigEmbed, { description: 'D'.repeat(1000) }],
    });
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.message.includes('6000'))).toBe(true);
  });

  it('enforces link button vs interactive button rules and unique custom_ids', () => {
    const badLink = validateMessagePayload({
      components: [
        {
          type: 1,
          components: [
            { type: 2, style: 5, label: 'Invalid Link', url: 'javascript:alert(1)' },
          ],
        },
      ],
    });
    expect(badLink.valid).toBe(false);

    const dupIds = validateMessagePayload({
      components: [
        {
          type: 1,
          components: [
            { type: 2, style: 1, label: 'One', custom_id: 'same_id' },
            { type: 2, style: 2, label: 'Two', custom_id: 'same_id' },
          ],
        },
      ],
    });
    expect(dupIds.valid).toBe(false);
    expect(dupIds.issues.some((i) => i.message.includes('Duplicate custom_id'))).toBe(true);
  });

  it('enforces Discord allowed_mentions mutual exclusivity', () => {
    const conflict = validateMessagePayload({
      content: 'Hello <@123456789012345678>',
      allowed_mentions: {
        parse: ['users'],
        users: ['123456789012345678'],
      },
    });
    expect(conflict.valid).toBe(false);
  });

  it('rejects webhook usernames containing discord or clyde', () => {
    const res = validateMessagePayload({
      content: 'Hello',
      username: 'Fake Discord Bot',
    });
    expect(res.valid).toBe(false);
  });
});

describe('JSON Import/Export & Discohook Compatibility', () => {
  it('parses Discohook export JSON with hex colors and converts to Discord API payload', () => {
    const discohook = JSON.stringify({
      messages: [
        {
          data: {
            content: 'Realm announcement',
            embeds: [
              {
                title: 'Royal Decree',
                color: '#9333ea',
                fields: [{ name: 'Rule 1', value: 'Honor the citadel', inline: true }],
              },
            ],
            components: [
              {
                type: 1,
                components: [
                  { type: 5, custom_id: 'lpg:user_picker:inspect', placeholder: 'Pick user' },
                ],
              },
            ],
          },
        },
      ],
    });

    const imported = parseDiscordOrDiscohookJson(discohook);
    expect(imported.valid).toBe(true);
    expect(imported.payload?.embeds?.[0]?.color).toBe(0x9333ea);

    const apiJson = toDiscordApiPayload(imported.payload!, 'bot');
    expect(apiJson.content).toBe('Realm announcement');

    const roundTrip = parseDiscordOrDiscohookJson(toDiscohookJson(imported.payload!));
    expect(roundTrip.valid).toBe(true);
    expect(roundTrip.payload?.embeds?.[0]?.title).toBe('Royal Decree');
  });

  it('reports clear syntax and schema errors for invalid JSON', () => {
    const badSyntax = parseDiscordOrDiscohookJson('{bad');
    expect(badSyntax.valid).toBe(false);
    expect(badSyntax.issues[0]?.path).toBe('json');
  });
});

describe('Component Action Encoding', () => {
  it('round-trips built-in interactive action custom_ids', () => {
    const roleId = '123456789012345678';
    const customId = encodeBuiltInActionCustomId({ kind: 'role_toggle', roleId });
    expect(customId).toBe(`lpg:role_toggle:${roleId}`);
    expect(decodeBuiltInCustomId(customId)).toEqual({ kind: 'role_toggle', roleId });

    const ticketId = encodeBuiltInActionCustomId({ kind: 'ticket_open', categoryLabel: 'Appeals' });
    expect(decodeBuiltInCustomId(ticketId)).toEqual({
      kind: 'ticket_open',
      categoryLabel: 'appeals',
    });
  });
});
