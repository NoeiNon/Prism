import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, Sparkles } from 'lucide-react';
import type {
  GuildSettings,
  MessagePayload,
  MessageTemplate,
  SentMessageRecord,
  WebhookSummary,
} from '@lux-prism/shared';
import {
  api,
  setCsrfToken,
  type AuthMeResponse,
  type GuildResourcesResponse,
} from './api/client';
import { Layout, type NavPageId } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { MessageBuilderPage } from './pages/MessageBuilderPage';
import { EmbedEditorPage } from './pages/EmbedEditorPage';
import { TemplatesPage } from './pages/TemplatesPage';
import { WebhookManagerPage } from './pages/WebhookManagerPage';
import { MessageHistoryPage } from './pages/MessageHistoryPage';
import { GuildSettingsPage } from './pages/GuildSettingsPage';

const INITIAL_DRAFT: MessagePayload = {
  embeds: [
    {
      title: '✦ Proclamation of the Prism Citadel ✦',
      description:
        'Welcome to the **Lux Prism Message & Embed Builder**.\nCustomize embeds, add interactive buttons or select menus, and dispatch directly to your Discord realm.',
      color: 0x9333ea,
      footer: { text: 'Lux Prism Guardian' },
    },
  ],
};

export function App() {
  const [auth, setAuth] = useState<AuthMeResponse | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [selectedGuildId, setSelectedGuildId] = useState('');
  const [activePage, setActivePage] = useState<NavPageId>('overview');

  const [resources, setResources] = useState<GuildResourcesResponse | null>(null);
  const [webhooks, setWebhooks] = useState<WebhookSummary[]>([]);
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [history, setHistory] = useState<SentMessageRecord[]>([]);
  const [settings, setSettings] = useState<GuildSettings | null>(null);

  const [draftPayload, setDraftPayload] = useState<MessagePayload>(INITIAL_DRAFT);
  const [editingRecord, setEditingRecord] = useState<SentMessageRecord | null>(null);

  const loginError = new URLSearchParams(window.location.search).get('error');

  const loadAuth = useCallback(async () => {
    try {
      const me = await api.getMe();
      setCsrfToken(me.csrfToken);
      setAuth(me);
      if (me.guilds.length > 0) {
        setSelectedGuildId((prev) =>
          prev && me.guilds.some((g) => g.id === prev) ? prev : me.guilds[0].id,
        );
      }
    } catch {
      setAuth(null);
    } finally {
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    loadAuth();
  }, [loadAuth]);

  const loadGuildData = useCallback(async (guildId: string) => {
    if (!guildId) return;
    const [res, wh, tpl, hist, cfg] = await Promise.all([
      api.getGuildResources(guildId),
      api.listWebhooks(guildId),
      api.listTemplates(guildId),
      api.listHistory(guildId),
      api.getSettings(guildId),
    ]);
    setResources(res);
    setWebhooks(wh.webhooks);
    setTemplates(tpl.templates);
    setHistory(hist.messages);
    setSettings(cfg.settings);
  }, []);

  useEffect(() => {
    if (selectedGuildId) {
      loadGuildData(selectedGuildId).catch(console.error);
    }
  }, [selectedGuildId, loadGuildData]);

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-purple-300">
          <Sparkles className="h-8 w-8 animate-pulse text-amber-300" />
          <span className="font-display text-sm tracking-widest uppercase">
            Awakening Lux Prism Guardian...
          </span>
        </div>
      </div>
    );
  }

  if (!auth?.authenticated) {
    return <LoginPage error={loginError} />;
  }

  if (auth.guilds.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="prism-card max-w-lg rounded-2xl p-8 text-center space-y-4">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-300" />
          <h1 className="font-display text-xl font-bold text-amber-100">
            No Authorized Guilds Found
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            You are signed in as <strong>{auth.user.globalName || auth.user.username}</strong>, but
            you do not share any Discord server with <strong>Lux Prism Guardian</strong> where you
            hold Administrator or Manage Server permissions.
          </p>
          <p className="text-xs text-slate-400">
            Invite the bot to your Discord server and refresh this page, or ask the server owner to
            grant your role access in Guild Settings.
          </p>
          <button
            type="button"
            onClick={async () => {
              await api.logout();
              setAuth(null);
            }}
            className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-white/5"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const refreshGuild = async () => {
    if (selectedGuildId) {
      await loadGuildData(selectedGuildId);
    }
  };

  return (
    <Layout
      auth={auth}
      activePage={activePage}
      selectedGuildId={selectedGuildId}
      onSelectGuild={(id) => {
        setSelectedGuildId(id);
        setEditingRecord(null);
      }}
      onNavigate={setActivePage}
      onLogout={async () => {
        await api.logout();
        setAuth(null);
      }}
    >
      {activePage === 'overview' && (
        <OverviewPage
          resources={resources}
          botOnline={Boolean(auth.bot?.online)}
          onNavigate={setActivePage}
        />
      )}

      {activePage === 'builder' && (
        <MessageBuilderPage
          guildId={selectedGuildId}
          resources={resources}
          webhooks={webhooks}
          botInfo={auth.bot ? { username: auth.bot.username, avatarUrl: auth.bot.avatarUrl } : null}
          defaultEmbedColor={settings?.defaultEmbedColor ?? 0x9333ea}
          payload={draftPayload}
          editingRecord={editingRecord}
          onChangePayload={setDraftPayload}
          onClearEditing={() => setEditingRecord(null)}
          onSentOrEdited={refreshGuild}
        />
      )}

      {activePage === 'embed-editor' && (
        <EmbedEditorPage
          resources={resources}
          botInfo={auth.bot ? { username: auth.bot.username, avatarUrl: auth.bot.avatarUrl } : null}
          defaultEmbedColor={settings?.defaultEmbedColor ?? 0x9333ea}
          payload={draftPayload}
          onChangePayload={setDraftPayload}
          onOpenInBuilder={() => setActivePage('builder')}
        />
      )}

      {activePage === 'templates' && (
        <TemplatesPage
          guildId={selectedGuildId}
          templates={templates}
          resources={resources}
          botInfo={auth.bot ? { username: auth.bot.username, avatarUrl: auth.bot.avatarUrl } : null}
          onRefresh={refreshGuild}
          onLoadIntoBuilder={(payload) => {
            setEditingRecord(null);
            setDraftPayload(payload);
            setActivePage('builder');
          }}
        />
      )}

      {activePage === 'webhooks' && (
        <WebhookManagerPage
          guildId={selectedGuildId}
          webhooks={webhooks}
          resources={resources}
          onRefresh={refreshGuild}
        />
      )}

      {activePage === 'history' && (
        <MessageHistoryPage
          guildId={selectedGuildId}
          history={history}
          resources={resources}
          botInfo={auth.bot ? { username: auth.bot.username, avatarUrl: auth.bot.avatarUrl } : null}
          onRefresh={refreshGuild}
          onEditInBuilder={(record) => {
            setEditingRecord(record);
            setDraftPayload(structuredClone(record.payload));
            setActivePage('builder');
          }}
          onCloneToBuilder={(record) => {
            setEditingRecord(null);
            setDraftPayload(structuredClone(record.payload));
            setActivePage('builder');
          }}
        />
      )}

      {activePage === 'settings' && (
        <GuildSettingsPage
          guildId={selectedGuildId}
          settings={settings}
          resources={resources}
          onSaved={(next) => setSettings(next)}
        />
      )}
    </Layout>
  );
}
