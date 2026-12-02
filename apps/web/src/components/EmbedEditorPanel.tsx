import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Copy,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  countEmbedsCharacters,
  DISCORD_LIMITS,
  type EmbedData,
  type EmbedFieldData,
} from '@lux-prism/shared';
import { ColorPicker } from './ColorPicker';

export function EmbedEditorPanel(props: {
  embeds: EmbedData[];
  defaultColor?: number;
  onChange: (next: EmbedData[]) => void;
}) {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(0);
  const totalChars = countEmbedsCharacters(props.embeds);

  const addEmbed = () => {
    if (props.embeds.length >= DISCORD_LIMITS.EMBEDS_MAX) return;
    const next: EmbedData = {
      title: 'New Prism Embed',
      description: 'Inscribe your message here...',
      color: props.defaultColor ?? 0x9333ea,
    };
    const updated = [...props.embeds, next];
    props.onChange(updated);
    setExpandedIdx(updated.length - 1);
  };

  const updateEmbed = (idx: number, patch: Partial<EmbedData>) => {
    const next = props.embeds.map((e, i) => (i === idx ? { ...e, ...patch } : e));
    props.onChange(next);
  };

  const removeEmbed = (idx: number) => {
    const next = props.embeds.filter((_, i) => i !== idx);
    props.onChange(next);
    if (expandedIdx === idx) setExpandedIdx(next.length > 0 ? 0 : null);
  };

  const duplicateEmbed = (idx: number) => {
    if (props.embeds.length >= DISCORD_LIMITS.EMBEDS_MAX) return;
    const copy = structuredClone(props.embeds[idx]);
    const next = [...props.embeds.slice(0, idx + 1), copy, ...props.embeds.slice(idx + 1)];
    props.onChange(next);
    setExpandedIdx(idx + 1);
  };

  const moveEmbed = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= props.embeds.length) return;
    const next = [...props.embeds];
    [next[idx], next[target]] = [next[target], next[idx]];
    props.onChange(next);
    setExpandedIdx(target);
  };

  const addField = (embedIdx: number) => {
    const embed = props.embeds[embedIdx];
    const fields = embed.fields ?? [];
    if (fields.length >= DISCORD_LIMITS.EMBED_FIELDS_MAX) return;
    updateEmbed(embedIdx, {
      fields: [...fields, { name: 'Field Name', value: 'Field Value', inline: false }],
    });
  };

  const updateField = (embedIdx: number, fieldIdx: number, patch: Partial<EmbedFieldData>) => {
    const fields = [...(props.embeds[embedIdx].fields ?? [])];
    fields[fieldIdx] = { ...fields[fieldIdx], ...patch };
    updateEmbed(embedIdx, { fields });
  };

  const removeField = (embedIdx: number, fieldIdx: number) => {
    const fields = (props.embeds[embedIdx].fields ?? []).filter((_, i) => i !== fieldIdx);
    updateEmbed(embedIdx, { fields: fields.length > 0 ? fields : undefined });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-purple-500/20 bg-black/25 px-4 py-3">
        <div>
          <span className="text-sm font-medium text-slate-200">
            Embeds ({props.embeds.length}/{DISCORD_LIMITS.EMBEDS_MAX})
          </span>
          <span
            className={`ml-3 text-xs ${
              totalChars > DISCORD_LIMITS.EMBED_TOTAL_CHARS_MAX
                ? 'font-semibold text-rose-400'
                : 'text-slate-400'
            }`}
          >
            Combined characters: {totalChars} / {DISCORD_LIMITS.EMBED_TOTAL_CHARS_MAX}
          </span>
        </div>
        <button
          type="button"
          disabled={props.embeds.length >= DISCORD_LIMITS.EMBEDS_MAX}
          onClick={addEmbed}
          className="prism-btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" /> Add Embed
        </button>
      </div>

      {props.embeds.length === 0 && (
        <div className="rounded-xl border border-dashed border-purple-500/25 py-10 text-center text-sm text-slate-400">
          No embeds added yet. Click <strong className="text-purple-300">Add Embed</strong> to craft a rich Discord embed.
        </div>
      )}

      {props.embeds.map((embed, idx) => {
        const isOpen = expandedIdx === idx;
        return (
          <div key={idx} className="prism-card overflow-hidden rounded-xl">
            <div
              onClick={() => setExpandedIdx(isOpen ? null : idx)}
              className="flex cursor-pointer items-center justify-between border-b border-purple-500/15 bg-black/30 px-4 py-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {isOpen ? (
                  <ChevronDown className="h-4 w-4 shrink-0 text-purple-300" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                )}
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-sm border border-white/20"
                  style={{
                    backgroundColor:
                      embed.color !== undefined
                        ? `#${embed.color.toString(16).padStart(6, '0')}`
                        : '#9333ea',
                  }}
                />
                <span className="truncate text-sm font-semibold text-slate-100">
                  Embed #{idx + 1}: {embed.title || embed.author?.name || '(Untitled)'}
                </span>
              </div>

              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveEmbed(idx, -1)}
                  title="Move up"
                  className="rounded p-1.5 text-slate-400 hover:bg-white/5 hover:text-white disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === props.embeds.length - 1}
                  onClick={() => moveEmbed(idx, 1)}
                  title="Move down"
                  className="rounded p-1.5 text-slate-400 hover:bg-white/5 hover:text-white disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={props.embeds.length >= DISCORD_LIMITS.EMBEDS_MAX}
                  onClick={() => duplicateEmbed(idx)}
                  title="Duplicate embed"
                  className="rounded p-1.5 text-slate-400 hover:bg-white/5 hover:text-amber-300 disabled:opacity-30"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeEmbed(idx)}
                  title="Remove embed"
                  className="rounded p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {isOpen && (
              <div className="space-y-5 p-4">
                {/* Author */}
                <div className="rounded-lg border border-purple-500/15 bg-black/20 p-3 space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-purple-300">
                    Author Header
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <input
                      type="text"
                      maxLength={256}
                      placeholder="Author name"
                      value={embed.author?.name ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val && !embed.author?.url && !embed.author?.icon_url) {
                          updateEmbed(idx, { author: undefined });
                        } else {
                          updateEmbed(idx, {
                            author: { ...embed.author, name: val },
                          });
                        }
                      }}
                      className="prism-input rounded-lg px-3 py-2 text-xs"
                    />
                    <input
                      type="url"
                      placeholder="Author URL (https://...)"
                      value={embed.author?.url ?? ''}
                      onChange={(e) =>
                        updateEmbed(idx, {
                          author: {
                            name: embed.author?.name ?? '',
                            ...embed.author,
                            url: e.target.value || undefined,
                          },
                        })
                      }
                      className="prism-input rounded-lg px-3 py-2 text-xs"
                    />
                    <input
                      type="url"
                      placeholder="Author Icon URL (https://...)"
                      value={embed.author?.icon_url ?? ''}
                      onChange={(e) =>
                        updateEmbed(idx, {
                          author: {
                            name: embed.author?.name ?? '',
                            ...embed.author,
                            icon_url: e.target.value || undefined,
                          },
                        })
                      }
                      className="prism-input rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                {/* Body: Title, URL, Description, Color */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Embed Title ({embed.title?.length ?? 0}/256)
                    </label>
                    <input
                      type="text"
                      maxLength={256}
                      value={embed.title ?? ''}
                      onChange={(e) => updateEmbed(idx, { title: e.target.value || undefined })}
                      placeholder="Embed title..."
                      className="prism-input w-full rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Title URL (optional)
                    </label>
                    <input
                      type="url"
                      value={embed.url ?? ''}
                      onChange={(e) => updateEmbed(idx, { url: e.target.value || undefined })}
                      placeholder="https://example.com"
                      className="prism-input w-full rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Description ({embed.description?.length ?? 0}/4096)
                  </label>
                  <textarea
                    rows={4}
                    maxLength={4096}
                    value={embed.description ?? ''}
                    onChange={(e) => updateEmbed(idx, { description: e.target.value || undefined })}
                    placeholder="Supports Discord markdown, hyperlinks [label](url), and mentions..."
                    className="prism-input w-full rounded-lg px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Accent Color
                  </label>
                  <ColorPicker
                    value={embed.color}
                    onChange={(color) => updateEmbed(idx, { color })}
                  />
                </div>

                {/* Images */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Thumbnail URL (top-right)
                    </label>
                    <input
                      type="url"
                      value={embed.thumbnail?.url ?? ''}
                      onChange={(e) =>
                        updateEmbed(idx, {
                          thumbnail: e.target.value ? { url: e.target.value } : undefined,
                        })
                      }
                      placeholder="https://..."
                      className="prism-input w-full rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Main Image URL (banner)
                    </label>
                    <input
                      type="url"
                      value={embed.image?.url ?? ''}
                      onChange={(e) =>
                        updateEmbed(idx, {
                          image: e.target.value ? { url: e.target.value } : undefined,
                        })
                      }
                      placeholder="https://..."
                      className="prism-input w-full rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                {/* Fields */}
                <div className="rounded-lg border border-purple-500/15 bg-black/20 p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-purple-300">
                      Fields ({embed.fields?.length ?? 0}/25)
                    </span>
                    <button
                      type="button"
                      disabled={(embed.fields?.length ?? 0) >= 25}
                      onClick={() => addField(idx)}
                      className="inline-flex items-center gap-1 rounded-md border border-purple-400/35 bg-purple-500/15 px-2.5 py-1 text-xs font-medium text-purple-200 hover:bg-purple-500/25 disabled:opacity-40"
                    >
                      <Plus className="h-3 w-3" /> Add Field
                    </button>
                  </div>

                  {(embed.fields ?? []).map((field, fIdx) => (
                    <div
                      key={fIdx}
                      className="rounded-lg border border-slate-700/60 bg-black/35 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          maxLength={256}
                          value={field.name}
                          onChange={(e) => updateField(idx, fIdx, { name: e.target.value })}
                          placeholder="Field name"
                          className="prism-input flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                        />
                        <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer px-2">
                          <input
                            type="checkbox"
                            checked={Boolean(field.inline)}
                            onChange={(e) => updateField(idx, fIdx, { inline: e.target.checked })}
                            className="accent-purple-500"
                          />
                          Inline
                        </label>
                        <button
                          type="button"
                          onClick={() => removeField(idx, fIdx)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        maxLength={1024}
                        value={field.value}
                        onChange={(e) => updateField(idx, fIdx, { value: e.target.value })}
                        placeholder="Field value"
                        className="prism-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>

                {/* Footer & Timestamp */}
                <div className="rounded-lg border border-purple-500/15 bg-black/20 p-3 space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-purple-300">
                    Footer & Timestamp
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      maxLength={2048}
                      placeholder="Footer text"
                      value={embed.footer?.text ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val && !embed.footer?.icon_url) {
                          updateEmbed(idx, { footer: undefined });
                        } else {
                          updateEmbed(idx, { footer: { ...embed.footer, text: val } });
                        }
                      }}
                      className="prism-input rounded-lg px-3 py-2 text-xs"
                    />
                    <input
                      type="url"
                      placeholder="Footer Icon URL (https://...)"
                      value={embed.footer?.icon_url ?? ''}
                      onChange={(e) =>
                        updateEmbed(idx, {
                          footer: {
                            text: embed.footer?.text ?? '',
                            ...embed.footer,
                            icon_url: e.target.value || undefined,
                          },
                        })
                      }
                      className="prism-input rounded-lg px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="datetime-local"
                      value={
                        embed.timestamp && !Number.isNaN(Date.parse(embed.timestamp))
                          ? new Date(embed.timestamp).toISOString().slice(0, 16)
                          : ''
                      }
                      onChange={(e) => {
                        if (!e.target.value) {
                          updateEmbed(idx, { timestamp: undefined });
                        } else {
                          updateEmbed(idx, { timestamp: new Date(e.target.value).toISOString() });
                        }
                      }}
                      className="prism-input rounded-lg px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => updateEmbed(idx, { timestamp: new Date().toISOString() })}
                      className="rounded-lg border border-purple-500/30 bg-purple-500/10 px-2.5 py-1.5 text-xs text-purple-200 hover:bg-purple-500/20"
                    >
                      Set Now
                    </button>
                    {embed.timestamp && (
                      <button
                        type="button"
                        onClick={() => updateEmbed(idx, { timestamp: undefined })}
                        className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-400 hover:text-slate-200"
                      >
                        Clear Timestamp
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
