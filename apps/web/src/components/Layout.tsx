import React, { useState } from 'react';
import {
  BookTemplate,
  Code2,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquarePlus,
  Settings,
  Sparkles,
  Webhook,
  X,
} from 'lucide-react';
import type { AuthMeResponse } from '../api/client';

export type NavPageId =
  | 'overview'
  | 'builder'
  | 'embed-editor'
  | 'templates'
  | 'webhooks'
  | 'history'
  | 'settings';

const NAV_ITEMS: Array<{ id: NavPageId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'builder', label: 'Message Builder', icon: MessageSquarePlus },
  { id: 'embed-editor', label: 'Embed Editor', icon: Code2 },
  { id: 'templates', label: 'Templates', icon: BookTemplate },
  { id: 'webhooks', label: 'Webhook Manager', icon: Webhook },
  { id: 'history', label: 'Message History', icon: History },
  { id: 'settings', label: 'Guild Settings', icon: Settings },
];

export function Layout(props: {
  auth: AuthMeResponse;
  activePage: NavPageId;
  selectedGuildId: string;
  onSelectGuild: (guildId: string) => void;
  onNavigate: (page: NavPageId) => void;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        {/* Brand */}
        <div className="flex items-center gap-3 px-1">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/40 bg-gradient-to-br from-purple-700/70 to-amber-500/20 shadow-lg shadow-purple-900/40">
            <Sparkles className="h-5 w-5 text-amber-300" />
          </div>
          <div>
            <div className="font-display text-sm font-bold tracking-wide text-amber-200">
              LUX PRISM
            </div>
            <div className="text-[11px] font-medium tracking-widest text-purple-300/80 uppercase">
              Guardian Studio
            </div>
          </div>
        </div>

        {/* Guild Switcher */}
        <div>
          <label className="mb-1.5 block px-1 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            Active Discord Realm
          </label>
          <select
            value={props.selectedGuildId}
            onChange={(e) => props.onSelectGuild(e.target.value)}
            className="prism-input w-full rounded-xl px-3 py-2 text-xs font-medium"
          >
            {props.auth.guilds.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>

        {/* Navigation */}
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = props.activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  props.onNavigate(item.id);
                  setMobileOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'border border-purple-400/40 bg-gradient-to-r from-purple-600/30 to-amber-500/10 text-amber-100 shadow-inner'
                    : 'border border-transparent text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-amber-300' : 'text-purple-300/70'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer / User Profile */}
      <div className="space-y-3 border-t border-purple-500/20 pt-4">
        {props.auth.bot && (
          <div className="flex items-center justify-between rounded-xl border border-purple-500/15 bg-black/30 px-3 py-2 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  props.auth.bot.online ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-rose-400'
                }`}
              />
              <span className="text-slate-300 truncate">{props.auth.bot.username}</span>
            </div>
            <span className="font-mono text-[10px] text-slate-400">{props.auth.bot.ping}ms</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2.5 min-w-0">
            {props.auth.user.avatarUrl ? (
              <img
                src={props.auth.user.avatarUrl}
                alt=""
                className="h-8 w-8 rounded-full border border-amber-400/40 object-cover"
              />
            ) : (
              <div className="h-8 w-8 rounded-full bg-purple-700" />
            )}
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-slate-100">
                {props.auth.user.globalName || props.auth.user.username}
              </div>
              <div className="text-[10px] text-amber-300/80">Guild Administrator</div>
            </div>
          </div>
          <button
            type="button"
            onClick={props.onLogout}
            title="Sign out"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-purple-500/20 bg-[#0d0917]/95 backdrop-blur-md">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72 border-r border-purple-500/25 bg-[#0d0917] h-full overflow-y-auto">
            <div className="flex justify-end p-2">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-2 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {sidebarContent}
          </div>
          <div className="flex-1 bg-black/70" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-purple-500/20 bg-[#0d0917]/80 px-4 py-3 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-amber-300" />
            <span className="font-display text-sm font-bold text-amber-200">
              LUX PRISM GUARDIAN
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-purple-500/30 p-2 text-slate-200"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {props.children}
        </main>
      </div>
    </div>
  );
}
