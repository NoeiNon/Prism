import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AtSign,
  BookmarkPlus,
  CheckCircle2,
  Code2,
  Layers,
  MousePointerClick,
  Send,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  validateMessagePayload,
  type ComponentBindingAction,
  type MessagePayload,
  type SentMessageRecord,
  type WebhookSummary,
} from '@lux-prism/shared';
import { api, ApiError, type GuildResourcesResponse } from '../api/client';
import { DiscordPreview } from '../components/DiscordPreview';
import { EmbedEditorPanel } from '../components/EmbedEditorPanel';
import { ComponentBuilderPanel } from '../components/ComponentBuilderPanel';
import { AllowedMentionsPanel } from '../components/AllowedMentionsPanel';
import { JsonEditorPanel } from '../components/JsonEditorPanel';
import { MentionPickerModal } from '../components/MentionPickerModal';

type BuilderTab = 'content' | 'embeds' | 'components' | 'mentions' | 'json';

export function MessageBuilderPage(props: {
  guildId: string;
  resources: GuildResourcesResponse | null;
  webhooks: WebhookSummary[];
  botInfo: { username: string; avatarUrl: string } | null;
  defaultEmbedColor: number;
  payload: MessagePayload;
  editingRecord: SentMessageRecord | null;
  onChangePayload: (next: MessagePayload) => void;
  onClearEditing: () => void;
  onSentOrEdited: () => void;
}) {
  const [tab, setTab] = useState<BuilderTab>('content');
  const [senderType, setSenderType] = useState<'bot' | 'webhook'>('bot');
  const [channelId, setChannelId] = useState('');
  const [webhookId, setWebhookId] = useState('');
  const [mentionOpen, setMentionOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string; jumpUrl?: string } | null>(null);
  const [saveTplModal, setSaveTplModal] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplDesc, setTplDesc] = useState('');
  const contentRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (props.editingRecord) {
      setSenderType(props.editingRecord.senderType);
      setChannelId(props.editingRecord.channelId);
      setWebhookId(props.editingRecord.webhookId ?? '');
      return;
    }
    if (!channelId && props.resources?.channels.length) {
      const firstSendable = props.resources.channels.find((c) => c.canSend) ?? props.resources.channels[0];
      if (firstSendable) setChannelId(firstSendable.id);
    }
  }, [props.editingRecord, props.resources, channelId]);

  useEffect(() => {
    if (senderType === 'webhook' && !webhookId && props.webhooks.length > 0) {
      setWebhookId(props.webhooks[0].id);
    }
  }, [senderType, webhookId, props.webhooks]);

  const selectedWebhook = props.webhooks.find((w) => w.id === webhookId);
  const validation = validateMessagePayload(props.payload, { requireBody: true });

  const insertAtCursor = (token: string) => {
    const el = contentRef.current;
    const current = props.payload.content ?? '';
    if (!el) {
      props.onChangePayload({ ...props.payload, content: current + token });
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const updated = current.slice(0, start) + token + current.slice(end);
    props.onChangePayload({ ...props.payload, content: updated });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const wrapSelection = (before: string, after = before) => {
    const el = contentRef.current;
    const current = props.payload.content ?? '';
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const selected = current.slice(start, end) || 'text';
    const updated = current.slice(0, start) + before + selected + after + current.slice(end);
    props.onChangePayload({ ...props.payload, content: updated });
  };

  const handleDispatch = async () => {
    setFeedback(null);
    if (!validation.valid) {
      setFeedback({
        ok: false,
        text: `${validation.issues[0]?.path}: ${validation.issues[0]?.message}`,
      });
      return;
    }

    setSending(true);
    try {
      if (props.editingRecord) {
        const res = await api.editMessage(props.guildId, props.editingRecord.id, props.payload);
        setFeedback({
          ok: true,
          text: 'Discord message updated successfully.',
          jumpUrl: res.message.jumpUrl,
        });
        props.onSentOrEdited();
      } else {
        const res = await api.sendMessage(props.guildId, {
          channelId: senderType === 'webhook' && selectedWebhook ? selectedWebhook.channelId : channelId,
          senderType,
          webhookId: senderType === 'webhook' ? webhookId : null,
          payload: props.payload,
        });
        setFeedback({
          ok: true,
          text: `Message dispatched to #${res.message.channelName}!`,
          jumpUrl: res.message.jumpUrl,
        });
        props.onSentOrEdited();
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to send message';
      setFeedback({ ok: false, text: msg });
    } finally {
      setSending(false);
    }
  };

  const handleSaveTemplate = async () => {
    if (!tplName.trim()) return;
    try {
      await api.createTemplate(props.guildId, {
        name: tplName.trim(),
        description: tplDesc.trim(),
        category: 'custom',
        payload: props.payload,
      });
      setSaveTplModal(false);
      setTplName('');
      setTplDesc('');
      setFeedback({ ok: true, text: 'Saved current message as a reusable template.' });
      props.onSentOrEdited();
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof ApiError ? err.message : 'Could not save template',
      });
    }
  };

  const handleSaveBinding = async (
    customId: string,
    componentType: 2 | 3 | 5 | 6,
    action: ComponentBindingAction,
  ) => {
    await api.upsertBinding(props.guildId, { customId, componentType, action });
    setFeedback({ ok: true, text: `Interactive action bound to ${customId}` });
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="prism-card rounded-2xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-amber-100">
              {props.editingRecord ? 'Edit Dispatched Discord Message' : 'Lux Prism Message Builder'}
            </h1>
            <p className="text-xs text-slate-400">
              Compose rich multi-embed Discord messages, components, and webhook dispatches with live preview.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {props.editingRecord && (
              <button
                type="button"
                onClick={props.onClearEditing}
                className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
              >
                Cancel Edit Mode
              </button>
            )}
            <button
              type="button"
              onClick={() => setSaveTplModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/35 bg-purple-500/15 px-3.5 py-2 text-xs font-semibold text-purple-200 hover:bg-purple-500/25"
            >
              <BookmarkPlus className="h-3.5 w-3.5" /> Save Template
            </button>
            <button
              type="button"
              onClick={() => props.onChangePayload({})}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-white/5"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={handleDispatch}
              className="prism-btn-gold inline-flex items-center gap-2 rounded-xl px-5 py-2 text-xs font-bold shadow-lg disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {sending
                ? 'Dispatching...'
                : props.editingRecord
                ? 'Save Edit to Discord'
                : 'Send to Discord'}
            </button>
          </div>
        </div>

        {/* Destination & Sender Controls */}
        <div className="grid gap-3 border-t border-purple-500/15 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-400">Sender Mode</label>
            <select
              disabled={Boolean(props.editingRecord)}
              value={senderType}
              onChange={(e) => setSenderType(e.target.value as 'bot' | 'webhook')}
              className="prism-input w-full rounded-xl px-3 py-2 text-xs disabled:opacity-60"
            >
              <option value="bot">Lux Prism Guardian Bot</option>
              <option value="webhook">Discord Webhook</option>
            </select>
          </div>

          {senderType === 'bot' ? (
            <div className="lg:col-span-2">
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Destination Channel
              </label>
              <select
                disabled={Boolean(props.editingRecord)}
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                className="prism-input w-full rounded-xl px-3 py-2 text-xs disabled:opacity-60"
              >
                <option value="">Select destination channel...</option>
                {(props.resources?.channels ?? []).map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    #{ch.name} {ch.parentName ? `(${ch.parentName})` : ''}{' '}
                    {!ch.canSend ? '— [Missing Send Perms]' : ''}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-400">
                  Configured Webhook
                </label>
                <select
                  disabled={Boolean(props.editingRecord)}
                  value={webhookId}
                  onChange={(e) => setWebhookId(e.target.value)}
                  className="prism-input w-full rounded-xl px-3 py-2 text-xs disabled:opacity-60"
                >
                  <option value="">Select webhook...</option>
                  {props.webhooks.map((wh) => (
                    <option key={wh.id} value={wh.id}>
                      {wh.name} (#{wh.channelName})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-400">
                  Override Username (optional)
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={props.payload.username ?? ''}
                  onChange={(e) =>
                    props.onChangePayload({
                      ...props.payload,
                      username: e.target.value || undefined,
                    })
                  }
                  placeholder={selectedWebhook?.name || 'Webhook display name'}
                  className="prism-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-400">
                  Override Avatar URL (optional)
                </label>
                <input
                  type="url"
                  value={props.payload.avatar_url ?? ''}
                  onChange={(e) =>
                    props.onChangePayload({
                      ...props.payload,
                      avatar_url: e.target.value || undefined,
                    })
                  }
                  placeholder="https://..."
                  className="prism-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
            </>
          )}
        </div>

        {feedback && (
          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
              feedback.ok
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
              <span>{feedback.text}</span>
            </div>
            {feedback.jumpUrl && (
              <a
                href={feedback.jumpUrl}
                target="_blank"
                rel="noreferrer"
                className="font-semibold underline hover:text-white"
              >
                Open in Discord
              </a>
            )}
          </div>
        )}
      </div>

      {/* Main Split Workspace */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left Composer */}
        <div className="xl:col-span-7 space-y-4">
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-purple-500/20 bg-[#100c1b] p-1.5">
            {(
              [
                { id: 'content', label: 'Content', icon: Sparkles },
                { id: 'embeds', label: `Embeds (${props.payload.embeds?.length ?? 0})`, icon: Layers },
                {
                  id: 'components',
                  label: `Components (${props.payload.components?.length ?? 0})`,
                  icon: MousePointerClick,
                },
                { id: 'mentions', label: 'Allowed Mentions', icon: Shield },
                { id: 'json', label: 'JSON Editor', icon: Code2 },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
                    active
                      ? 'prism-btn-primary'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {tab === 'content' && (
            <div className="prism-card rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => wrapSelection('**')}
                    className="rounded border border-slate-700 px-2 py-1 text-xs font-bold text-slate-200 hover:bg-white/5"
                  >
                    B
                  </button>
                  <button
                    type="button"
                    onClick={() => wrapSelection('*')}
                    className="rounded border border-slate-700 px-2 py-1 text-xs italic text-slate-200 hover:bg-white/5"
                  >
                    I
                  </button>
                  <button
                    type="button"
                    onClick={() => wrapSelection('__')}
                    className="rounded border border-slate-700 px-2 py-1 text-xs underline text-slate-200 hover:bg-white/5"
                  >
                    U
                  </button>
                  <button
                    type="button"
                    onClick={() => wrapSelection('~~')}
                    className="rounded border border-slate-700 px-2 py-1 text-xs line-through text-slate-200 hover:bg-white/5"
                  >
                    S
                  </button>
                  <button
                    type="button"
                    onClick={() => wrapSelection('`')}
                    className="rounded border border-slate-700 px-2 py-1 font-mono text-xs text-slate-200 hover:bg-white/5"
                  >
                    Code
                  </button>
                  <button
                    type="button"
                    onClick={() => wrapSelection('||')}
                    className="rounded border border-slate-700 px-2 py-1 text-xs text-slate-200 hover:bg-white/5"
                  >
                    Spoiler
                  </button>
                  <button
                    type="button"
                    onClick={() => wrapSelection('[', '](https://discord.com)')}
                    className="rounded border border-slate-700 px-2 py-1 text-xs text-sky-300 hover:bg-white/5"
                  >
                    Link
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setMentionOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
                >
                  <AtSign className="h-3.5 w-3.5" /> Insert Mention / Emoji
                </button>
              </div>

              <textarea
                ref={contentRef}
                rows={8}
                maxLength={2000}
                value={props.payload.content ?? ''}
                onChange={(e) =>
                  props.onChangePayload({
                    ...props.payload,
                    content: e.target.value || undefined,
                  })
                }
                placeholder="Write standard Discord message content here... Supports markdown, hyperlinks, @mentions, #channels, and custom emojis."
                className="prism-input w-full rounded-xl p-3.5 text-sm leading-relaxed"
              />

              <div className="flex justify-between text-xs text-slate-400">
                <span>Tip: Use mentions picker to insert real server user, role, channel &amp; emoji tags.</span>
                <span>{props.payload.content?.length ?? 0} / 2000</span>
              </div>
            </div>
          )}

          {tab === 'embeds' && (
            <EmbedEditorPanel
              embeds={props.payload.embeds ?? []}
              defaultColor={props.defaultEmbedColor}
              onChange={(embeds) =>
                props.onChangePayload({
                  ...props.payload,
                  embeds: embeds.length > 0 ? embeds : undefined,
                })
              }
            />
          )}

          {tab === 'components' && (
            <ComponentBuilderPanel
              rows={props.payload.components ?? []}
              roles={props.resources?.roles ?? []}
              onChange={(components) =>
                props.onChangePayload({
                  ...props.payload,
                  components: components.length > 0 ? components : undefined,
                })
              }
              onSaveBinding={handleSaveBinding}
            />
          )}

          {tab === 'mentions' && (
            <AllowedMentionsPanel
              value={props.payload.allowed_mentions}
              roles={props.resources?.roles ?? []}
              onChange={(allowed_mentions) =>
                props.onChangePayload({ ...props.payload, allowed_mentions })
              }
            />
          )}

          {tab === 'json' && (
            <JsonEditorPanel
              payload={props.payload}
              senderType={senderType}
              onApplyPayload={(next) => props.onChangePayload(next)}
            />
          )}
        </div>

        {/* Right Live Preview */}
        <div className="xl:col-span-5">
          <div className="sticky top-6 space-y-4">
            <DiscordPreview
              payload={props.payload}
              senderType={senderType}
              webhookName={selectedWebhook?.name}
              webhookAvatar={selectedWebhook?.avatarUrl}
              context={{
                channels: props.resources?.channels ?? [],
                roles: props.resources?.roles ?? [],
                emojis: props.resources?.emojis ?? [],
                botName: props.botInfo?.username,
                botAvatarUrl: props.botInfo?.avatarUrl,
              }}
            />

            {!validation.valid && (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200 space-y-1">
                <div className="font-semibold">Discord Payload Checklist</div>
                {validation.issues.slice(0, 4).map((iss, idx) => (
                  <div key={idx} className="text-[11px]">
                    • <code className="font-mono">{iss.path}</code>: {iss.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <MentionPickerModal
        open={mentionOpen}
        guildId={props.guildId}
        channels={props.resources?.channels ?? []}
        roles={props.resources?.roles ?? []}
        emojis={props.resources?.emojis ?? []}
        onClose={() => setMentionOpen(false)}
        onInsert={insertAtCursor}
      />

      {saveTplModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="prism-card w-full max-w-md rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-amber-200">
              Save as Reusable Template
            </h3>
            <input
              type="text"
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              placeholder="Template name (e.g. Raid Briefing)"
              className="prism-input w-full rounded-xl px-3 py-2 text-sm"
            />
            <textarea
              rows={3}
              value={tplDesc}
              onChange={(e) => setTplDesc(e.target.value)}
              placeholder="Short description..."
              className="prism-input w-full rounded-xl px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSaveTplModal(false)}
                className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveTemplate}
                className="prism-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
              >
                Save Template
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
