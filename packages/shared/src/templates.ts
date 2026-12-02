import type { MessagePayload, TemplateCategory } from './types.js';

export type BuiltInTemplateSeed = {
  slug: string;
  name: string;
  description: string;
  category: TemplateCategory;
  payload: MessagePayload;
};

const ROYAL_AMETHYST = 0x7c3aed;
const DEEP_PRISM = 0x9333ea;
const GILDED_GOLD = 0xd4af37;
const CRIMSON_ROSE = 0xbe123c;
const EMERALD_WARD = 0x10b981;
const SILVER_MIST = 0x94a3b8;

export const BUILT_IN_TEMPLATES: BuiltInTemplateSeed[] = [
  {
    slug: 'welcome-message',
    name: 'Welcome Message',
    description: 'Royal greeting scroll for newly arrived realm members with onboarding quick links.',
    category: 'onboarding',
    payload: {
      content: 'Welcome to the Sanctuary, <@USER_ID>. The Prism Gate opens before you.',
      embeds: [
        {
          title: '✦ Welcome to Lux Prism Sanctuary ✦',
          description:
            'Step beneath the amethyst spires and claim your place among the **Guardians**.\n\nBegin by reviewing the guild laws, verifying your identity, and choosing your realm roles.',
          color: DEEP_PRISM,
          fields: [
            { name: '📜 Charter & Laws', value: 'Read <#RULES_CHANNEL_ID> before posting.', inline: true },
            { name: '🛡️ Verification', value: 'Complete verification in <#VERIFY_CHANNEL_ID>.', inline: true },
            { name: '🎭 Realm Roles', value: 'Select your badges in <#ROLES_CHANNEL_ID>.', inline: true },
          ],
          footer: { text: 'Lux Prism Guardian • Citadel Gatekeeper' },
        },
      ],
      components: [
        {
          type: 1,
          components: [
            {
              type: 2,
              style: 1,
              label: 'Acknowledge Arrival',
              custom_id: 'lpg:ephemeral:welcome_ack',
              emoji: { name: '✨' },
            },
            {
              type: 2,
              style: 5,
              label: 'Lux Prism Portal',
              url: 'https://discord.com',
              emoji: { name: '🌐' },
            },
          ],
        },
      ],
      allowed_mentions: { parse: ['users'] },
    },
  },
  {
    slug: 'goodbye-message',
    name: 'Goodbye Message',
    description: 'Dignified farewell notice when a member departs the realm.',
    category: 'onboarding',
    payload: {
      embeds: [
        {
          title: '🌙 A Traveler Departs the Citadel',
          description:
            '**{username}** has stepped beyond the Prism Veil. May their path be illuminated wherever they wander next.',
          color: SILVER_MIST,
          fields: [
            { name: 'Farewell Note', value: 'The gates remain open should you choose to return.', inline: false },
          ],
          footer: { text: 'Lux Prism Guardian • Hall of Records' },
        },
      ],
    },
  },
  {
    slug: 'guild-rules',
    name: 'Guild Rules',
    description: 'Structured Code of Conduct embed with silver & gold decree formatting and acknowledgment button.',
    category: 'governance',
    payload: {
      embeds: [
        {
          title: '⚖️ Royal Decrees & Guild Rules',
          description:
            'Every member of **Lux Prism** is bound by honor and mutual respect. Ignorance of these decrees does not excuse their violation.',
          color: GILDED_GOLD,
          fields: [
            {
              name: 'I. Respect & Honor',
              value: 'Harassment, hate speech, slurs, doxxing, or targeted hostility are strictly forbidden.',
              inline: false,
            },
            {
              name: 'II. Channel Discipline',
              value: 'Keep discussions in their designated halls. No spam, mass pings, or unsolicited advertising.',
              inline: false,
            },
            {
              name: 'III. Safe & Lawful Content',
              value: 'NSFW material, malicious links, scam attempts, and exploits result in immediate exile.',
              inline: false,
            },
            {
              name: 'IV. Staff Authority',
              value: 'Respect the decisions of Wardens and Officers. Open a ticket if you wish to appeal.',
              inline: false,
            },
          ],
          footer: { text: 'Lux Prism Guardian • By Order of the High Council' },
        },
      ],
      components: [
        {
          type: 1,
          components: [
            {
              type: 2,
              style: 3,
              label: 'I Agree to the Guild Rules',
              custom_id: 'lpg:ephemeral:rules_accept',
              emoji: { name: '📜' },
            },
          ],
        },
      ],
    },
  },
  {
    slug: 'guild-information',
    name: 'Guild Information',
    description: 'Comprehensive guild directory showcasing hierarchy, divisions, and navigation links.',
    category: 'governance',
    payload: {
      embeds: [
        {
          title: '🏰 Lux Prism Guild Codex',
          description:
            'Welcome to the official archive of **Lux Prism**. Explore our divisions, leadership structure, and active operations.',
          color: ROYAL_AMETHYST,
          fields: [
            { name: '👑 High Council', value: 'Guild Sovereign, Grand Wardens, and Arch-Officers.', inline: true },
            { name: '⚔️ Vanguard Division', value: 'Competitive raids, tournaments, and guild events.', inline: true },
            { name: '🔮 Arcane Crafters', value: 'Builders, artists, developers, and community creators.', inline: true },
            { name: '📅 Weekly Schedule', value: '• Friday Trials — 20:00 UTC\n• Sunday Council — 18:00 UTC', inline: false },
          ],
          footer: { text: 'Lux Prism Guardian • Guild Archive' },
        },
      ],
    },
  },
  {
    slug: 'roblox-verification',
    name: 'Roblox Verification',
    description: 'Interactive verification panel with a live modal trigger to link Roblox accounts and grant verified roles.',
    category: 'panels',
    payload: {
      embeds: [
        {
          title: '🛡️ Roblox Realm Verification',
          description:
            'Link your **Roblox** identity to unlock full citadel channels, events, and division rosters.\n\nClick **Verify Roblox Account** below and enter your Roblox username in the secure verification scroll.',
          color: EMERALD_WARD,
          fields: [
            { name: 'Requirements', value: '• Valid Roblox account\n• Account age & standing verified by Wardens', inline: true },
            { name: 'Security Notice', value: 'We will **never** ask for your password or cookies.', inline: true },
          ],
          footer: { text: 'Lux Prism Guardian • Verification Ward' },
        },
      ],
      components: [
        {
          type: 1,
          components: [
            {
              type: 2,
              style: 3,
              label: 'Verify Roblox Account',
              custom_id: 'lpg:verify_roblox',
              emoji: { name: '🛡️' },
            },
            {
              type: 2,
              style: 5,
              label: 'Roblox Group',
              url: 'https://www.roblox.com',
              emoji: { name: '🔗' },
            },
          ],
        },
      ],
    },
  },
  {
    slug: 'recruitment-announcement',
    name: 'Recruitment Announcement',
    description: 'Call-to-arms recruitment banner for new guild initiates and officers.',
    category: 'announcements',
    payload: {
      content: '📣 **The Prism Banner Rises!** Recruitment is officially **OPEN**.',
      embeds: [
        {
          title: '⚔️ Recruitment: Join the Ranks of Lux Prism',
          description:
            'We seek dedicated warriors, tacticians, and creators ready to forge their legend alongside an active, disciplined guild.',
          color: GILDED_GOLD,
          fields: [
            { name: 'Open Divisions', value: '• Combat Vanguard\n• Logistics & Diplomacy\n• Event Heralds', inline: true },
            { name: 'What We Offer', value: '• Organized raids & events\n• Mentorship & progression\n• Active voice & citadel perks', inline: true },
            { name: 'How to Enlist', value: 'Open an enlistment ticket below or contact a Recruitment Officer.', inline: false },
          ],
          footer: { text: 'Lux Prism Guardian • Office of Recruitment' },
        },
      ],
      components: [
        {
          type: 1,
          components: [
            {
              type: 2,
              style: 1,
              label: 'Apply via Ticket',
              custom_id: 'lpg:ticket_open:recruitment',
              emoji: { name: '⚔️' },
            },
          ],
        },
      ],
      allowed_mentions: { parse: [] },
    },
  },
  {
    slug: 'event-announcement',
    name: 'Event Announcement',
    description: 'Royal tournament or community gathering announcement with schedule and RSVP action.',
    category: 'announcements',
    payload: {
      embeds: [
        {
          title: '🌟 Grand Realm Event: Eclipse Tournament',
          description:
            'Prepare your banners and sharpen your resolve. All Guardians are summoned for this season’s flagship guild event!',
          color: DEEP_PRISM,
          fields: [
            { name: '📆 Date & Time', value: 'Saturday at 19:00 UTC', inline: true },
            { name: '📍 Staging Hall', value: '<#EVENTS_CHANNEL_ID>', inline: true },
            { name: '🏆 Spoils of Victory', value: 'Exclusive **Eclipse Champion** role & treasury rewards.', inline: false },
          ],
          footer: { text: 'Lux Prism Guardian • Herald of Events' },
        },
      ],
      components: [
        {
          type: 1,
          components: [
            {
              type: 2,
              style: 1,
              label: 'RSVP / More Info',
              custom_id: 'lpg:ephemeral:event_rsvp',
              emoji: { name: '🎟️' },
            },
          ],
        },
      ],
    },
  },
  {
    slug: 'partnership-announcement',
    name: 'Partnership Announcement',
    description: 'Diplomatic alliance announcement celebrating a new partner community.',
    category: 'announcements',
    payload: {
      embeds: [
        {
          title: '🤝 Royal Alliance Forged',
          description:
            '**Lux Prism** proudly announces a formal partnership with **Partner Guild Name**. Together our realms stand stronger.',
          color: GILDED_GOLD,
          fields: [
            { name: 'About Our Allies', value: 'Describe the partner community, shared events, and mutual benefits.', inline: false },
            { name: 'Envoy Representative', value: '<@ENVOY_USER_ID>', inline: true },
            { name: 'Alliance Banner', value: 'Visit their citadel via the portal button below.', inline: true },
          ],
          footer: { text: 'Lux Prism Guardian • Diplomatic Corps' },
        },
      ],
      components: [
        {
          type: 1,
          components: [
            {
              type: 2,
              style: 5,
              label: 'Visit Partner Realm',
              url: 'https://discord.com',
              emoji: { name: '🏰' },
            },
          ],
        },
      ],
    },
  },
  {
    slug: 'donation-announcement',
    name: 'Donation Announcement',
    description: 'Gratitude proclamation honoring patrons and boosters supporting the guild treasury.',
    category: 'community',
    payload: {
      embeds: [
        {
          title: '💎 Patron of the Prism Treasury',
          description:
            'Raise your banners in gratitude! A generous **Patron** has contributed to the **Lux Prism** guild treasury, empowering future events and prizes.',
          color: GILDED_GOLD,
          fields: [
            { name: 'Patron', value: '<@PATRON_USER_ID>', inline: true },
            { name: 'Contribution', value: '5,000 Treasury Gems / Server Boost', inline: true },
            { name: 'Honorary Reward', value: 'Granted the **Gilded Benefactor** crest.', inline: false },
          ],
          footer: { text: 'Lux Prism Guardian • Royal Treasury' },
        },
      ],
    },
  },
  {
    slug: 'server-updates',
    name: 'Server Updates',
    description: 'Structured changelog notice for Discord server, bot, and community updates.',
    category: 'announcements',
    payload: {
      embeds: [
        {
          title: '🔮 Citadel Patch Notes & Server Updates',
          description:
            'The Archmages have completed the latest refinements across **Lux Prism Sanctuary**.',
          color: ROYAL_AMETHYST,
          fields: [
            { name: '✨ Added', value: '• Integrated Lux Prism Message & Embed Builder\n• Interactive Ticket & Suggestion Panels', inline: false },
            { name: '⚙️ Improved', value: '• Upgraded role selection and verification flow\n• Faster guardian response latency', inline: false },
            { name: '🩹 Fixed', value: '• Resolved channel permission edge cases', inline: false },
          ],
          footer: { text: 'Lux Prism Guardian • Chronicle of Changes' },
        },
      ],
    },
  },
  {
    slug: 'ticket-panel',
    name: 'Ticket Panel',
    description: 'Interactive support & moderation ticket panel connected to real private ticket channel creation.',
    category: 'panels',
    payload: {
      embeds: [
        {
          title: '🎫 Citadel Support & Wardens Desk',
          description:
            'Need assistance from the High Council or Wardens? Select a button below to summon a private support chamber.',
          color: DEEP_PRISM,
          fields: [
            { name: '🛠️ General Support', value: 'Questions, roles, or technical assistance.', inline: true },
            { name: '⚖️ Reports & Appeals', value: 'Private moderation reports or ban appeals.', inline: true },
            { name: '🤝 Partnerships', value: 'Alliance inquiries and diplomatic proposals.', inline: true },
          ],
          footer: { text: 'Lux Prism Guardian • Support Registry' },
        },
      ],
      components: [
        {
          type: 1,
          components: [
            {
              type: 2,
              style: 1,
              label: 'General Support',
              custom_id: 'lpg:ticket_open:support',
              emoji: { name: '🎫' },
            },
            {
              type: 2,
              style: 4,
              label: 'Report / Appeal',
              custom_id: 'lpg:ticket_open:report',
              emoji: { name: '⚖️' },
            },
            {
              type: 2,
              style: 2,
              label: 'Partnership',
              custom_id: 'lpg:ticket_open:partnership',
              emoji: { name: '🤝' },
            },
          ],
        },
      ],
    },
  },
  {
    slug: 'suggestion-panel',
    name: 'Suggestion Panel',
    description: 'Interactive suggestion box panel that opens a Discord modal and publishes votable suggestion embeds.',
    category: 'panels',
    payload: {
      embeds: [
        {
          title: '💡 Citadel Suggestion Sanctum',
          description:
            'Have an idea to strengthen **Lux Prism**? Submit your proposal below! Approved suggestions are published with live community voting.',
          color: EMERALD_WARD,
          fields: [
            { name: 'Guidelines', value: '• Keep proposals constructive and specific\n• Check recent suggestions before duplicating', inline: false },
          ],
          footer: { text: 'Lux Prism Guardian • Council Feedback' },
        },
      ],
      components: [
        {
          type: 1,
          components: [
            {
              type: 2,
              style: 3,
              label: 'Submit Suggestion',
              custom_id: 'lpg:suggestion_open',
              emoji: { name: '💡' },
            },
          ],
        },
      ],
    },
  },
  {
    slug: 'role-selection',
    name: 'Role Selection',
    description: 'Self-role panel featuring both interactive Role Select Menu and quick-toggle role buttons.',
    category: 'panels',
    payload: {
      embeds: [
        {
          title: '🎭 Realm Role Selection',
          description:
            'Tailor your notifications and guild crests. Use the menu below to pick your self-assignable roles or click a quick-toggle crest.',
          color: ROYAL_AMETHYST,
          fields: [
            { name: '🔔 Ping Channels', value: 'Opt into Event Heralds, Patch Notes, or Raid Calls.', inline: true },
            { name: '✨ How It Works', value: 'Select roles in the menu to add them; deselect or re-click to toggle.', inline: true },
          ],
          footer: { text: 'Lux Prism Guardian • Role Armory' },
        },
      ],
      components: [
        {
          type: 1,
          components: [
            {
              type: 6,
              custom_id: 'lpg:role_picker:armory',
              placeholder: 'Select self-assignable roles...',
              min_values: 0,
              max_values: 5,
            },
          ],
        },
        {
          type: 1,
          components: [
            {
              type: 3,
              custom_id: 'lpg:role_menu:pings',
              placeholder: 'Choose notification crests (configure role IDs)...',
              min_values: 0,
              max_values: 3,
              options: [
                {
                  label: 'Event Heralds',
                  value: 'event_heralds',
                  description: 'Receive notifications for guild tournaments and gatherings',
                  emoji: { name: '🌟' },
                },
                {
                  label: 'Citadel Updates',
                  value: 'citadel_updates',
                  description: 'Receive server patch notes and feature announcements',
                  emoji: { name: '🔮' },
                },
                {
                  label: 'Recruitment Watch',
                  value: 'recruitment_watch',
                  description: 'Stay informed about division openings',
                  emoji: { name: '⚔️' },
                },
              ],
            },
          ],
        },
      ],
    },
  },
];
