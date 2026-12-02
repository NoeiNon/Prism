import { useEffect, useState } from 'react';
import { CheckCircle2, Save, Settings } from 'lucide-react';
import type { GuildSettings } from '@lux-prism/shared';
import { api, ApiError, type GuildResourcesResponse } from '../api/client';
import { ColorPicker } from '../components/ColorPicker';

export function GuildSettingsPage(props: {
  guildId: string;
  settings: GuildSettings | null;
  resources: GuildResourcesResponse | null;
  onSaved: (next: GuildSettings) => void;
}) {
  const [form, setForm] = useState<GuildSettings | null>(props.settings);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setForm(props.settings);
  }, [props.settings]);

  if (!form) {
    return <div className="py-12 text-center text-sm text-slate-400">Loading guild settings...</div>;
  }

  const toggleArrayId = (field: 'adminRoleIds' | 'selfAssignableRoleIds', roleId: string) => {
    const current = new Set(form[field]);
    if (current.has(roleId)) current.delete(roleId);
    else current.add(roleId);
    setForm({ ...form, [field]: Array.from(current) });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await api.updateSettings(props.guildId, {
        adminRoleIds: form.adminRoleIds,
        selfAssignableRoleIds: form.selfAssignableRoleIds,
        ticketCategoryId: form.ticketCategoryId,
        ticketSupportRoleId: form.ticketSupportRoleId,
        ticketLogChannelId: form.ticketLogChannelId,
        suggestionChannelId: form.suggestionChannelId,
        verifiedRoleId: form.verifiedRoleId,
        verificationLogChannelId: form.verificationLogChannelId,
        auditLogChannelId: form.auditLogChannelId,
        defaultEmbedColor: form.defaultEmbedColor,
      });
      props.onSaved(res.settings);
      setNotice({ ok: true, text: 'Guild configuration saved to PostgreSQL.' });
    } catch (err) {
      setNotice({
        ok: false,
        text: err instanceof ApiError ? err.message : 'Failed to save settings',
      });
    } finally {
      setSaving(false);
    }
  };

  const roles = props.resources?.roles ?? [];
  const channels = props.resources?.channels ?? [];
  const categories = props.resources?.categories ?? [];

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="prism-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-amber-100 flex items-center gap-2">
            <Settings className="h-5 w-5 text-purple-300" />
            Guild Settings &amp; Component Handlers
          </h1>
          <p className="text-xs text-slate-400">
            Configure dashboard admin roles, self-assignable role safety allowlists, tickets, suggestions, and verification channels.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="prism-btn-gold inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs"
        >
          <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs ${
            notice.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>{notice.text}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Access Control */}
        <div className="prism-card rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-amber-200">
            Dashboard Authorized Admin Roles
          </h2>
          <p className="text-xs text-slate-400">
            Members with Discord Administrator / Manage Server always have access. Add extra staff roles below to grant dashboard access.
          </p>
          <div className="max-h-48 overflow-y-auto rounded-xl border border-purple-500/15 bg-black/30 p-3 space-y-1.5">
            {roles.map((r) => (
              <label key={r.id} className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.adminRoleIds.includes(r.id)}
                  onChange={() => toggleArrayId('adminRoleIds', r.id)}
                  className="accent-purple-500"
                />
                <span>@{r.name}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Self-Assignable Roles */}
        <div className="prism-card rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-amber-200">
            Self-Assignable Roles Allowlist (Role Select Menus)
          </h2>
          <p className="text-xs text-slate-400">
            Only roles selected here can be self-assigned by members through Discord Role Select Menus (prevents privilege escalation).
          </p>
          <div className="max-h-48 overflow-y-auto rounded-xl border border-purple-500/15 bg-black/30 p-3 space-y-1.5">
            {roles
              .filter((r) => !r.managed && !r.isAdmin)
              .map((r) => (
                <label key={r.id} className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.selfAssignableRoleIds.includes(r.id)}
                    onChange={() => toggleArrayId('selfAssignableRoleIds', r.id)}
                    className="accent-purple-500"
                  />
                  <span>@{r.name}</span>
                </label>
              ))}
          </div>
        </div>

        {/* Tickets & Suggestions */}
        <div className="prism-card rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-amber-200">
            Ticket &amp; Suggestion Panels
          </h2>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Ticket Category</label>
              <select
                value={form.ticketCategoryId ?? ''}
                onChange={(e) => setForm({ ...form, ticketCategoryId: e.target.value || null })}
                className="prism-input w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="">Top-level (No category)</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Ticket Support Role</label>
              <select
                value={form.ticketSupportRoleId ?? ''}
                onChange={(e) => setForm({ ...form, ticketSupportRoleId: e.target.value || null })}
                className="prism-input w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="">None</option>
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    @{r.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Ticket Log Channel</label>
              <select
                value={form.ticketLogChannelId ?? ''}
                onChange={(e) => setForm({ ...form, ticketLogChannelId: e.target.value || null })}
                className="prism-input w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="">Disabled</option>
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Suggestion Destination Channel</label>
              <select
                value={form.suggestionChannelId ?? ''}
                onChange={(e) => setForm({ ...form, suggestionChannelId: e.target.value || null })}
                className="prism-input w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="">Same channel as panel</option>
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Verification, Audit & Theme */}
        <div className="prism-card rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-amber-200">
            Roblox Verification, Audit Log &amp; Defaults
          </h2>
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Verified Member Role</label>
              <select
                value={form.verifiedRoleId ?? ''}
                onChange={(e) => setForm({ ...form, verifiedRoleId: e.target.value || null })}
                className="prism-input w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="">None</option>
                {roles
                  .filter((r) => !r.managed && !r.isAdmin)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      @{r.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Verification Log Channel</label>
              <select
                value={form.verificationLogChannelId ?? ''}
                onChange={(e) =>
                  setForm({ ...form, verificationLogChannelId: e.target.value || null })
                }
                className="prism-input w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="">Disabled</option>
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Message Builder Audit Channel</label>
              <select
                value={form.auditLogChannelId ?? ''}
                onChange={(e) => setForm({ ...form, auditLogChannelId: e.target.value || null })}
                className="prism-input w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="">Disabled</option>
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-slate-300">Default Embed Accent Color</label>
              <ColorPicker
                value={form.defaultEmbedColor}
                onChange={(c) => setForm({ ...form, defaultEmbedColor: c ?? 0x9333ea })}
              />
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
