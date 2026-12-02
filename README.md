# Lux Prism Guardian — Message & Embed Builder

Integrated Discord bot, PostgreSQL persistence layer, and dark-fantasy admin dashboard featuring a complete Discohook-inspired **Message & Embed Builder**.

## Key Features

- **Message Editor & Live Discord Preview**: Normal content (2000 chars), up to 10 embeds (6000 combined char validation), author/footer/thumbnail/main image, inline fields, ISO timestamps, markdown toolbar, user/role/channel/emoji mention picker, and `allowed_mentions` controls.
- **Interactive Discord Components**: Link buttons, interactive buttons, String Select menus, Role Select menus, and User Select menus connected directly to Lux Prism Guardian's `InteractionCreate` handlers (self-roles with escalation guards, private ticket channels, suggestion modals & voting, Roblox verification modal, and custom ephemeral replies).
- **Encrypted Webhook Vault**: Create, list, edit username/avatar, send, edit, and delete webhook messages via Discord API. Webhook tokens are sealed with **AES-256-GCM** and never exposed in API responses or logs.
- **13 Built-In Templates + Custom Vault**: Welcome Message, Goodbye Message, Guild Rules, Guild Information, Roblox Verification, Recruitment Announcement, Event Announcement, Partnership Announcement, Donation Announcement, Server Updates, Ticket Panel, Suggestion Panel, and Role Selection — with save, edit, duplicate, import, and export.
- **JSON Editor**: Bidirectional Discord Message JSON and Discohook JSON import/export with field-level Zod validation errors.
- **Message History & Live Management**: Send, edit live on Discord, duplicate, and delete dispatched messages with confirmation.
- **Admin Dashboard Security**: Discord OAuth2 login, server-side Guild Administrator / Admin Role verification, HMAC-signed HTTP-only session cookies, CSRF protection, and destination channel permission validation.

## Quick Start

1. Copy `.env.example` to `.env` and fill in your PostgreSQL URL, Discord Bot/OAuth2 credentials, and generated secrets.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run PostgreSQL migrations & seed the 13 built-in templates:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
4. Start development mode (Bot + API on `:3000`, Dashboard UI on `:5173`):
   ```bash
   npm run dev
   ```
5. Or build and run in production (single unified server):
   ```bash
   npm run build
   npm start
   ```

See [docs/SETUP.md](./docs/SETUP.md) for the complete Discord Developer Portal, PostgreSQL, encryption key, and deployment setup guide.
