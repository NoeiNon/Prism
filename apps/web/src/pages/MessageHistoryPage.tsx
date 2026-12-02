import { useState } from 'react';
import { Copy, Edit3, ExternalLink, Eye, History, Trash2, X } from 'lucide-react';
import type { SentMessageRecord } from '@lux-prism/shared';
import { api, ApiError, type GuildResourcesResponse } from '../api/client';
import { DiscordPreview } from '../components/DiscordPreview';
import { ConfirmModal } from '../components/ConfirmModal';

export function MessageHistoryPage(props: {
  guildId: string;
  history: SentMessageRecord[];
  resources: GuildResourcesResponse | null;
  botInfo: { username: string; avatarUrl: string } | null;
  onRefresh: () => Promise<void>;
  onEditInBuilder: (record: SentMessageRecord) => void;
  onCloneToBuilder: (record: SentMessageRecord) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'sent' | 'edited' | 'deleted'>('all');
  const [channelFilter, setChannelFilter] = useState('');
  const [previewRecord, setPreviewRecord] = useState<SentMessageRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SentMessageRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = props.history.filter((m) => {
    const sOk = statusFilter === 'all' || m.status === statusFilter;
    const cOk = !channelFilter || m.channelId === channelFilter;
    return sOk && cOk;
  });

  const handleDuplicateDirect = async (record: SentMessageRecord) => {
    setError(null);
    setBusy(true);
    try {
      await api.duplicateMessage(props.guildId, record.id);
      await props.onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to duplicate message');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="prism-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-amber-100 flex items-center gap-2">
            <History className="h-5 w-5 text-purple-300" />
            Dispatched Message Chronicles
          </h1>
          <p className="text-xs text-slate-400">
            Inspect sent messages, edit them live on Discord, duplicate them, or delete with confirmation.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="prism-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="sent">Sent</option>
            <option value="edited">Edited</option>
            <option value="deleted">Deleted</option>
          </select>
          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="prism-input rounded-xl px-3 py-2 text-xs"
          >
            <option value="">All Channels</option>
            {(props.resources?.channels ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                #{c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {filtered.map((rec) => (
          <div key={rec.id} className="prism-card rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-purple-300">
                  #{rec.channelName || rec.channelId}
                </span>
                <span className="rounded bg-white/5 px-2 py-0.5 text-[10px] uppercase text-slate-300">
                  {rec.senderType === 'webhook' ? `Webhook: ${rec.webhookName || 'Custom'}` : 'Bot'}
                </span>
                <span
                  className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    rec.status === 'deleted'
                      ? 'bg-rose-500/20 text-rose-300'
                      : rec.status === 'edited'
                      ? 'bg-amber-500/20 text-amber-200'
                      : 'bg-emerald-500/20 text-emerald-300'
                  }`}
                >
                  {rec.status}
                </span>
                <span className="text-[11px] text-slate-500">
                  {new Date(rec.createdAt).toLocaleString()} • by {rec.createdByTag || rec.createdBy}
                </span>
              </div>

              <p className="truncate text-sm text-slate-200">
                {rec.payload.content ||
                  rec.payload.embeds?.[0]?.title ||
                  rec.payload.embeds?.[0]?.description ||
                  '(Component/Embed Message)'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPreviewRecord(rec)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/5"
              >
                <Eye className="h-3.5 w-3.5" /> Preview
              </button>

              {rec.status !== 'deleted' && (
                <>
                  <button
                    type="button"
                    onClick={() => props.onEditInBuilder(rec)}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-200 hover:bg-amber-500/20"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit in Discord
                  </button>
                  <a
                    href={rec.jumpUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-purple-400/30 px-2.5 py-1.5 text-xs text-purple-200 hover:bg-purple-500/15"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Jump
                  </a>
                </>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={() => props.onCloneToBuilder(rec)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/5"
              >
                <Copy className="h-3.5 w-3.5" /> Clone Draft
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => handleDuplicateDirect(rec)}
                className="inline-flex items-center gap-1 rounded-lg border border-purple-400/30 px-2.5 py-1.5 text-xs text-purple-200 hover:bg-purple-500/15"
              >
                Resend Copy
              </button>

              {rec.status !== 'deleted' && (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(rec)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/15"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              )}
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="rounded-2xl border border-dashed border-purple-500/25 py-12 text-center text-sm text-slate-400">
            No dispatched messages match the current filters.
          </div>
        )}
      </div>

      {previewRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="prism-card max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-amber-200">
                Message Preview (#{previewRecord.channelName})
              </h3>
              <button
                type="button"
                onClick={() => setPreviewRecord(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <DiscordPreview
              payload={previewRecord.payload}
              senderType={previewRecord.senderType}
              webhookName={previewRecord.webhookName || undefined}
              context={{
                channels: props.resources?.channels ?? [],
                roles: props.resources?.roles ?? [],
                emojis: props.resources?.emojis ?? [],
                botName: props.botInfo?.username,
                botAvatarUrl: props.botInfo?.avatarUrl,
              }}
            />
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Message from Discord"
        description={`Delete this message in #${deleteTarget?.channelName || deleteTarget?.channelId} from Discord? History will retain an audit record marked as deleted.`}
        confirmLabel="Delete from Discord"
        danger
        busy={busy}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setBusy(true);
          try {
            await api.deleteMessage(props.guildId, deleteTarget.id);
            setDeleteTarget(null);
            await props.onRefresh();
          } catch (err) {
            setError(err instanceof ApiError ? err.message : 'Failed to delete message');
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}
