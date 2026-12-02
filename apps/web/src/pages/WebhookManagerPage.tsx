import { useState } from 'react';
import {
  Edit3,
  Lock,
  Plus,
  Send,
  Trash2,
  Webhook,
} from 'lucide-react';
import type { WebhookSummary } from '@lux-prism/shared';
import { api, ApiError, type GuildResourcesResponse } from '../api/client';
import { ConfirmModal } from '../components/ConfirmModal';

export function WebhookManagerPage(props: {
  guildId: string;
  webhooks: WebhookSummary[];
  resources: GuildResourcesResponse | null;
  onRefresh: () => Promise<void>;
}) {
  const [channelId, setChannelId] = useState('');
  const [name, setName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const [editing, setEditing] = useState<WebhookSummary | null>(null);
  const [editName, setEditName] = useState('');
  const [editAvatar, setEditAvatar] = useState('');

  const [quickSend, setQuickSend] = useState<WebhookSummary | null>(null);
  const [quickContent, setQuickContent] = useState('');
  const [quickUser, setQuickUser] = useState('');
  const [quickAvatar, setQuickAvatar] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<WebhookSummary | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setBusy(true);
    try {
      await api.createWebhook(props.guildId, {
        channelId,
        name,
        avatarUrl: avatarUrl.trim() || null,
      });
      setName('');
      setAvatarUrl('');
      setNotice({ ok: true, text: 'Discord webhook created and token encrypted with AES-256-GCM.' });
      await props.onRefresh();
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof ApiError ? err.message : 'Failed to create webhook',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdate = async () => {
    if (!editing) return;
    setBusy(true);
    setNotice(null);
    try {
      await api.updateWebhook(props.guildId, editing.id, {
        name: editName,
        avatarUrl: editAvatar.trim() || null,
      });
      setEditing(null);
      setNotice({ ok: true, text: 'Webhook profile updated on Discord.' });
      await props.onRefresh();
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof ApiError ? err.message : 'Failed to update webhook',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleQuickSend = async () => {
    if (!quickSend || !quickContent.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await api.sendMessage(props.guildId, {
        channelId: quickSend.channelId,
        senderType: 'webhook',
        webhookId: quickSend.id,
        payload: {
          content: quickContent,
          username: quickUser.trim() || undefined,
          avatar_url: quickAvatar.trim() || undefined,
        },
      });
      setQuickSend(null);
      setQuickContent('');
      setNotice({
        ok: true,
        text: `Webhook message dispatched to #${res.message.channelName}.`,
      });
      await props.onRefresh();
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof ApiError ? err.message : 'Failed to send via webhook',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="prism-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-amber-100 flex items-center gap-2">
            <Webhook className="h-5 w-5 text-purple-300" />
            Encrypted Webhook Vault
          </h1>
          <p className="text-xs text-slate-400">
            Create, customize, and dispatch through Discord webhooks. Tokens are encrypted at rest and never exposed in logs or API responses.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300">
          <Lock className="h-3.5 w-3.5" /> AES-256-GCM Protected
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs ${
            notice.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Create Form */}
      <form onSubmit={handleCreate} className="prism-card rounded-2xl p-5 space-y-4">
        <h2 className="font-display text-base font-semibold text-amber-200">
          Create New Discord Webhook
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <select
            required
            value={channelId}
            onChange={(e) => setChannelId(e.target.value)}
            className="prism-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="">Select destination channel...</option>
            {(props.resources?.channels ?? [])
              .filter((c) => c.type === 0 || c.type === 5)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  #{c.name} {!c.canManageWebhooks ? '(Missing ManageWebhooks)' : ''}
                </option>
              ))}
          </select>
          <input
            required
            type="text"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Webhook display name (e.g. Prism Herald)"
            className="prism-input rounded-xl px-3 py-2 text-xs"
          />
          <input
            type="url"
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
            placeholder="Avatar URL (optional https://...)"
            className="prism-input rounded-xl px-3 py-2 text-xs"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={busy}
            className="prism-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" /> Create Webhook
          </button>
        </div>
      </form>

      {/* Webhook List */}
      <div className="grid gap-4 md:grid-cols-2">
        {props.webhooks.map((wh) => (
          <div key={wh.id} className="prism-card rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {wh.avatarUrl ? (
                  <img
                    src={wh.avatarUrl}
                    alt={wh.name}
                    className="h-11 w-11 rounded-full border border-purple-400/40 object-cover"
                  />
                ) : (
                  <div className="flex h-11 w-11 items-center justify-center rounded-full border border-purple-400/40 bg-purple-700/30 font-display text-sm font-bold text-purple-200">
                    {wh.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate font-semibold text-slate-100">{wh.name}</div>
                  <div className="text-xs text-purple-300">#{wh.channelName}</div>
                  <div className="mt-1 font-mono text-[10px] text-slate-400">
                    Token: {wh.tokenHint} (Encrypted)
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-purple-500/15 pt-3">
              <button
                type="button"
                onClick={() => {
                  setQuickSend(wh);
                  setQuickUser(wh.name);
                  setQuickAvatar(wh.avatarUrl || '');
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
              >
                <Send className="h-3 w-3" /> Quick Send
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(wh);
                  setEditName(wh.name);
                  setEditAvatar(wh.avatarUrl || '');
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-purple-400/30 px-3 py-1.5 text-xs text-purple-200 hover:bg-purple-500/15"
              >
                <Edit3 className="h-3 w-3" /> Edit Profile
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(wh)}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/15"
              >
                <Trash2 className="h-3 w-3" /> Delete
              </button>
            </div>
          </div>
        ))}
        {props.webhooks.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-purple-500/25 py-10 text-center text-sm text-slate-400">
            No webhooks configured for this server yet.
          </div>
        )}
      </div>

      {/* Edit Profile Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="prism-card w-full max-w-md rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-amber-200">
              Update Webhook Identity
            </h3>
            <input
              type="text"
              maxLength={80}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Webhook username"
              className="prism-input w-full rounded-xl px-3 py-2 text-sm"
            />
            <input
              type="url"
              value={editAvatar}
              onChange={(e) => setEditAvatar(e.target.value)}
              placeholder="Avatar URL (leave empty to clear)"
              className="prism-input w-full rounded-xl px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleUpdate}
                className="prism-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
              >
                Update on Discord
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Send Modal */}
      {quickSend && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="prism-card w-full max-w-md rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-amber-200">
              Send via {quickSend.name}
            </h3>
            <input
              type="text"
              value={quickUser}
              onChange={(e) => setQuickUser(e.target.value)}
              placeholder="Override username (optional)"
              className="prism-input w-full rounded-xl px-3 py-2 text-xs"
            />
            <input
              type="url"
              value={quickAvatar}
              onChange={(e) => setQuickAvatar(e.target.value)}
              placeholder="Override avatar URL (optional)"
              className="prism-input w-full rounded-xl px-3 py-2 text-xs"
            />
            <textarea
              rows={4}
              value={quickContent}
              onChange={(e) => setQuickContent(e.target.value)}
              placeholder="Message content..."
              className="prism-input w-full rounded-xl px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setQuickSend(null)}
                className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleQuickSend}
                className="prism-btn-gold rounded-lg px-4 py-2 text-xs"
              >
                Send Message
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Webhook"
        description={`Delete "${deleteTarget?.name}" from Discord and remove its encrypted credentials from Lux Prism Guardian?`}
        confirmLabel="Delete Webhook"
        danger
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          await api.deleteWebhook(props.guildId, deleteTarget.id);
          setBusy(false);
          setDeleteTarget(null);
          await props.onRefresh();
        }}
      />
    </div>
  );
}
