# Complete Setup Guide — Lux Prism Guardian

This guide walks through configuring Discord, PostgreSQL, encryption secrets, and running **Lux Prism Guardian** with the integrated **Message & Embed Builder**.

---

## 1. Prerequisites

- **Node.js 20+** (tested with Node 24) and **npm 10+**
- **PostgreSQL 14+** (local installation, Docker, Neon, Supabase, or Railway)
- A **Discord Application & Bot** in the [Discord Developer Portal](https://discord.com/developers/applications)

---

## 2. Discord Developer Portal Configuration

1. Open the [Discord Developer Portal](https://discord.com/developers/applications) and create (or select) your **Lux Prism Guardian** application.
2. **Bot Settings (`Bot` tab)**:
   - Click **Reset Token** and copy your Bot Token -> `DISCORD_TOKEN`.
   - Under **Privileged Gateway Intents**, enable **Server Members Intent** (required for member search in the Mention Picker, role assignment handlers, and admin role checks).
3. **OAuth2 Settings (`OAuth2` tab)**:
   - Copy **Client ID** -> `DISCORD_CLIENT_ID`.
   - Copy **Client Secret** -> `DISCORD_CLIENT_SECRET`.
   - Under **Redirects**, add your callback URL:
     - Local development / single-port production: `http://localhost:3000/api/auth/callback`
     - Production HTTPS domain: `https://your-domain.com/api/auth/callback`
   - Match this exact URL in `DISCORD_REDIRECT_URI`.
4. **Invite the Bot to Your Discord Server (`OAuth2 -> URL Generator`)**:
   - Scopes: `bot`, `applications.commands`
   - Bot Permissions recommended:
     - `View Channels`
     - `Send Messages`
     - `Send Messages in Threads`
     - `Embed Links`
     - `Attach Files`
     - `Manage Messages` (for deleting/managing bot dispatches)
     - `Manage Webhooks` (for creating/editing/deleting webhooks)
     - `Manage Roles` (for interactive role buttons and role select menus; ensure the bot's highest role sits **above** any self-assignable role)
     - `Manage Channels` (for Ticket Panel private channel creation)
     - `Mention Everyone` (optional, only if you send `@everyone`/`@here` announcements)

---

## 3. PostgreSQL Setup

Create a PostgreSQL database (for example `lux_prism_guardian`):

```sql
CREATE DATABASE lux_prism_guardian;
```

Set `DATABASE_URL` in `.env`:

```env
DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/lux_prism_guardian
DATABASE_SSL=false
```

> If using a managed cloud Postgres provider (Neon, Supabase, Render, RDS), set `DATABASE_SSL=true`.

---

## 4. Generate Encryption & Session Secrets

Never reuse placeholder values in production. Generate cryptographically strong secrets with Node.js:

```bash
# 64-hex-character (32-byte) AES-256-GCM key for encrypting webhook & OAuth tokens
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Strong session signing secret (minimum 32 characters)
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Place these in `.env`:

```env
ENCRYPTION_KEY=<your-64-hex-char-key>
SESSION_SECRET=<your-session-secret>
```

> **Important:** Rotating `ENCRYPTION_KEY` without re-encrypting existing rows in `webhooks` and `dashboard_sessions` will prevent decryption of previously stored webhook tokens.

---

## 5. Complete `.env` Example

```env
NODE_ENV=development
PORT=3000
HOST=0.0.0.0
APP_URL=http://localhost:5173
API_PUBLIC_URL=http://localhost:3000

DATABASE_URL=postgresql://postgres:postgres@localhost:5432/lux_prism_guardian
DATABASE_SSL=false

ENCRYPTION_KEY=replace-with-64-hex-chars
SESSION_SECRET=replace-with-at-least-32-chars

DISCORD_TOKEN=your-bot-token
DISCORD_CLIENT_ID=your-client-id
DISCORD_CLIENT_SECRET=your-client-secret
DISCORD_REDIRECT_URI=http://localhost:3000/api/auth/callback
SUPER_ADMIN_IDS=
```

In production where the Fastify server serves the built React bundle directly on `PORT=3000`, set `APP_URL` and `API_PUBLIC_URL` to the same public origin (e.g. `https://prism.yourdomain.com`).

---

## 6. Database Migration & Template Seeding

```bash
npm install
npm run db:migrate
npm run db:seed
```

Note: The server also runs `runMigrations()` and `seedBuiltInTemplates()` automatically on startup.

---

## 7. Running & Testing

### Development

```bash
npm run dev
```

Open `http://localhost:5173` and sign in with Discord OAuth2.

### Production Build

```bash
npm run build
npm start
```

### Automated Test Suite

```bash
npm test
npm run typecheck
```

---

## 8. Post-Login Configuration Checklist

1. Open **Guild Settings** in the dashboard.
2. Add any staff roles to **Authorized Admin Roles** if non-Administrator moderators should access the builder.
3. Select safe roles in **Self-Assignable Roles Allowlist** before deploying **Role Selection** panels with Role Select Menus.
4. Set **Ticket Category**, **Ticket Support Role**, **Suggestion Channel**, **Verified Member Role**, and **Audit Log Channel**.
5. Click **Save Settings**.
