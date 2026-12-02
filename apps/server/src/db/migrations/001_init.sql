CREATE TABLE IF NOT EXISTS guild_settings (
  guild_id VARCHAR(32) PRIMARY KEY,
  admin_role_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  self_assignable_role_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  ticket_category_id VARCHAR(32),
  ticket_support_role_id VARCHAR(32),
  ticket_log_channel_id VARCHAR(32),
  suggestion_channel_id VARCHAR(32),
  verified_role_id VARCHAR(32),
  verification_log_channel_id VARCHAR(32),
  audit_log_channel_id VARCHAR(32),
  default_embed_color INTEGER NOT NULL DEFAULT 9646826,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS message_templates (
  id UUID PRIMARY KEY,
  guild_id VARCHAR(32),
  slug VARCHAR(120) NOT NULL,
  name VARCHAR(120) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category VARCHAR(40) NOT NULL DEFAULT 'custom',
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  payload JSONB NOT NULL,
  created_by VARCHAR(32),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_message_templates_scope_slug
  ON message_templates (COALESCE(guild_id, '__global__'), slug);

CREATE INDEX IF NOT EXISTS idx_message_templates_guild
  ON message_templates (guild_id);

CREATE TABLE IF NOT EXISTS webhooks (
  id UUID PRIMARY KEY,
  guild_id VARCHAR(32) NOT NULL,
  channel_id VARCHAR(32) NOT NULL,
  channel_name VARCHAR(120) NOT NULL DEFAULT '',
  discord_webhook_id VARCHAR(32) NOT NULL,
  name VARCHAR(80) NOT NULL,
  avatar_url TEXT,
  encrypted_token TEXT NOT NULL,
  token_hint VARCHAR(16) NOT NULL DEFAULT '••••',
  created_by VARCHAR(32),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_webhooks_guild_discord_id
  ON webhooks (guild_id, discord_webhook_id);

CREATE INDEX IF NOT EXISTS idx_webhooks_guild
  ON webhooks (guild_id);

CREATE TABLE IF NOT EXISTS sent_messages (
  id UUID PRIMARY KEY,
  guild_id VARCHAR(32) NOT NULL,
  channel_id VARCHAR(32) NOT NULL,
  channel_name VARCHAR(120) NOT NULL DEFAULT '',
  discord_message_id VARCHAR(32) NOT NULL,
  sender_type VARCHAR(16) NOT NULL CHECK (sender_type IN ('bot', 'webhook')),
  webhook_id UUID REFERENCES webhooks(id) ON DELETE SET NULL,
  webhook_name VARCHAR(80),
  payload JSONB NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'edited', 'deleted')),
  jump_url TEXT NOT NULL,
  created_by VARCHAR(32) NOT NULL,
  created_by_tag VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sent_messages_guild_created
  ON sent_messages (guild_id, created_at DESC);

CREATE TABLE IF NOT EXISTS component_bindings (
  id UUID PRIMARY KEY,
  guild_id VARCHAR(32) NOT NULL,
  custom_id VARCHAR(100) NOT NULL,
  component_type SMALLINT NOT NULL,
  action JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_component_bindings_guild_custom_id
  ON component_bindings (guild_id, custom_id);

CREATE TABLE IF NOT EXISTS dashboard_sessions (
  id VARCHAR(128) PRIMARY KEY,
  user_id VARCHAR(32) NOT NULL,
  username VARCHAR(100) NOT NULL,
  global_name VARCHAR(100),
  avatar TEXT,
  encrypted_oauth_access_token TEXT NOT NULL,
  guilds_snapshot JSONB NOT NULL DEFAULT '[]'::jsonb,
  csrf_token VARCHAR(64) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_dashboard_sessions_expires
  ON dashboard_sessions (expires_at);

CREATE TABLE IF NOT EXISTS suggestion_votes (
  guild_id VARCHAR(32) NOT NULL,
  message_id VARCHAR(32) NOT NULL,
  user_id VARCHAR(32) NOT NULL,
  vote VARCHAR(8) NOT NULL CHECK (vote IN ('up', 'down')),
  PRIMARY KEY (guild_id, message_id, user_id)
);
