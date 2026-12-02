import { useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  Eye,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { MessagePayload, MessageTemplate, TemplateCategory } from '@lux-prism/shared';
import { api, ApiError, type GuildResourcesResponse } from '../api/client';
import { DiscordPreview } from '../components/DiscordPreview';
import { ConfirmModal } from '../components/ConfirmModal';

const CATEGORIES: Array<{ id: 'all' | TemplateCategory; label: string }> = [
  { id: 'all', label: 'All Scrolls' },
  { id: 'onboarding', label: 'Onboarding' },
  { id: 'governance', label: 'Governance' },
  { id: 'announcements', label: 'Announcements' },
  { id: 'community', label: 'Community' },
  { id: 'panels', label: 'Interactive Panels' },
  { id: 'custom', label: 'Custom' },
];

export function TemplatesPage(props: {
  guildId: string;
  templates: MessageTemplate[];
  resources: GuildResourcesResponse | null;
  botInfo: { username: string; avatarUrl: string } | null;
  onRefresh: () => Promise<void>;
  onLoadIntoBuilder: (payload: MessagePayload) => void;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | TemplateCategory>('all');
  const [previewTpl, setPreviewTpl] = useState<MessageTemplate | null>(null);
  const [editTpl, setEditTpl] = useState<MessageTemplate | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCat, setEditCat] = useState<TemplateCategory>('custom');
  const [importOpen, setImportOpen] = useState(false);
  const [importName, setImportName] = useState('');
  const [importJson, setImportJson] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<MessageTemplate | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filtered = props.templates.filter((t) => {
    const catMatch = category === 'all' || t.category === category;
    const q = search.trim().toLowerCase();
    const qMatch =
      !q || t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q);
    return catMatch && qMatch;
  });

  const handleDuplicate = async (tpl: MessageTemplate) => {
    setError(null);
    try {
      await api.duplicateTemplate(props.guildId, tpl.id);
      await props.onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to duplicate template');
    }
  };

  const handleExport = async (tpl: MessageTemplate) => {
    const exported = await api.exportTemplate(props.guildId, tpl.id);
    const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tpl.slug || 'template'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveEdit = async () => {
    if (!editTpl) return;
    setError(null);
    try {
      await api.updateTemplate(props.guildId, editTpl.id, {
        name: editName,
        description: editDesc,
        category: editCat,
      });
      setEditTpl(null);
      await props.onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update template');
    }
  };

  const handleImport = async () => {
    setError(null);
    try {
      await api.importTemplate(props.guildId, {
        name: importName.trim() || undefined,
        json: importJson,
      });
      setImportOpen(false);
      setImportName('');
      setImportJson('');
      await props.onRefresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Invalid template JSON');
    }
  };

  return (
    <div className="space-y-6">
      <div className="prism-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-amber-100">
            Message Templates Vault
          </h1>
          <p className="text-xs text-slate-400">
            13 official Lux Prism Guardian templates plus your server&apos;s custom scrolls. Edit, duplicate, import, or export anytime.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/35 bg-purple-500/15 px-4 py-2 text-xs font-semibold text-purple-200 hover:bg-purple-500/25"
          >
            <Upload className="h-3.5 w-3.5" /> Import JSON
          </button>
          <button
            type="button"
            onClick={() => props.onLoadIntoBuilder({ embeds: [{ title: 'New Custom Template', description: '...', color: 0x9333ea }] })}
            className="prism-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" /> New in Builder
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Search & Category Tabs */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                category === c.id
                  ? 'prism-btn-primary'
                  : 'border border-purple-500/20 bg-black/30 text-slate-300 hover:text-white'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter templates..."
            className="prism-input w-full rounded-xl pl-9 pr-3 py-2 text-xs"
          />
        </div>
      </div>

      {/* Grid */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((tpl) => (
          <div key={tpl.id} className="prism-card flex flex-col justify-between rounded-2xl p-5 space-y-4">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <span className="rounded-md border border-purple-400/30 bg-purple-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-purple-200">
                  {tpl.category}
                </span>
                {tpl.isSystem && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                    <Sparkles className="h-2.5 w-2.5" /> Built-in
                  </span>
                )}
              </div>
              <h3 className="font-display text-base font-bold text-slate-100">{tpl.name}</h3>
              <p className="text-xs leading-relaxed text-slate-400">{tpl.description}</p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-purple-500/15 pt-3">
              <button
                type="button"
                onClick={() => props.onLoadIntoBuilder(structuredClone(tpl.payload))}
                className="prism-btn-gold rounded-lg px-3 py-1.5 text-xs"
              >
                Use Template
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Preview"
                  onClick={() => setPreviewTpl(tpl)}
                  className="rounded-lg p-1.5 text-slate-300 hover:bg-white/5 hover:text-white"
                >
                  <Eye className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title={tpl.isSystem ? 'Edit (saves custom server copy)' : 'Edit metadata'}
                  onClick={() => {
                    setEditTpl(tpl);
                    setEditName(tpl.name);
                    setEditDesc(tpl.description);
                    setEditCat(tpl.category);
                  }}
                  className="rounded-lg p-1.5 text-slate-300 hover:bg-white/5 hover:text-amber-300"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Duplicate"
                  onClick={() => handleDuplicate(tpl)}
                  className="rounded-lg p-1.5 text-slate-300 hover:bg-white/5 hover:text-purple-300"
                >
                  <Copy className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Export JSON"
                  onClick={() => handleExport(tpl)}
                  className="rounded-lg p-1.5 text-slate-300 hover:bg-white/5 hover:text-emerald-300"
                >
                  <Download className="h-4 w-4" />
                </button>
                {!tpl.isSystem && (
                  <button
                    type="button"
                    title="Delete custom template"
                    onClick={() => setDeleteTarget(tpl)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Preview Modal */}
      {previewTpl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="prism-card max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-amber-200">{previewTpl.name}</h3>
              <button
                type="button"
                onClick={() => setPreviewTpl(null)}
                className="rounded-lg p-1 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <DiscordPreview
              payload={previewTpl.payload}
              senderType="bot"
              context={{
                channels: props.resources?.channels ?? [],
                roles: props.resources?.roles ?? [],
                emojis: props.resources?.emojis ?? [],
                botName: props.botInfo?.username,
                botAvatarUrl: props.botInfo?.avatarUrl,
              }}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewTpl(null)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs text-slate-300"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  props.onLoadIntoBuilder(structuredClone(previewTpl.payload));
                  setPreviewTpl(null);
                }}
                className="prism-btn-gold rounded-lg px-4 py-2 text-xs"
              >
                Load into Message Builder
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editTpl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="prism-card w-full max-w-md rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-amber-200">
              {editTpl.isSystem ? 'Customize System Template' : 'Edit Template'}
            </h3>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="prism-input w-full rounded-xl px-3 py-2 text-sm"
            />
            <textarea
              rows={3}
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
              className="prism-input w-full rounded-xl px-3 py-2 text-sm"
            />
            <select
              value={editCat}
              onChange={(e) => setEditCat(e.target.value as TemplateCategory)}
              className="prism-input w-full rounded-xl px-3 py-2 text-sm"
            >
              {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditTpl(null)}
                className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="prism-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import Modal */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="prism-card w-full max-w-lg rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-amber-200">
              Import Template JSON
            </h3>
            <input
              type="text"
              value={importName}
              onChange={(e) => setImportName(e.target.value)}
              placeholder="Template name (optional if included in exported JSON)"
              className="prism-input w-full rounded-xl px-3 py-2 text-sm"
            />
            <textarea
              rows={10}
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              placeholder="Paste exported Template JSON, Discord Message JSON, or Discohook JSON..."
              className="prism-input w-full rounded-xl p-3 font-mono text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImport}
                className="prism-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
              >
                Import Template
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Custom Template"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? This cannot be undone.`}
        confirmLabel="Delete Template"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await api.deleteTemplate(props.guildId, deleteTarget.id);
          setDeleteTarget(null);
          await props.onRefresh();
        }}
      />
    </div>
  );
}
