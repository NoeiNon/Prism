import { useEffect, useState } from 'react';
import { AtSign, Hash, Search, Smile, Shield, X } from 'lucide-react';
import type {
  GuildChannelInfo,
  GuildEmojiInfo,
  GuildMemberInfo,
  GuildRoleInfo,
} from '@lux-prism/shared';
import { api } from '../api/client';

type Tab = 'users' | 'roles' | 'channels' | 'emojis';

export function MentionPickerModal(props: {
  open: boolean;
  guildId: string;
  channels: GuildChannelInfo[];
  roles: GuildRoleInfo[];
  emojis: GuildEmojiInfo[];
  onClose: () => void;
  onInsert: (token: string) => void;
}) {
  const [tab, setTab] = useState<Tab>('users');
  const [query, setQuery] = useState('');
  const [members, setMembers] = useState<GuildMemberInfo[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);

  useEffect(() => {
    if (!props.open || !props.guildId || tab !== 'users') return;
    let cancelled = false;
    setLoadingMembers(true);
    api
      .searchMembers(props.guildId, query)
      .then((res) => {
        if (!cancelled) setMembers(res.members);
      })
      .catch(() => {
        if (!cancelled) setMembers([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingMembers(false);
      });
    return () => {
      cancelled = true;
    };
  }, [props.open, props.guildId, tab, query]);

  if (!props.open) return null;

  const q = query.trim().toLowerCase();
  const filteredRoles = props.roles.filter((r) => r.name.toLowerCase().includes(q));
  const filteredChannels = props.channels.filter((c) => c.name.toLowerCase().includes(q));
  const filteredEmojis = props.emojis.filter((e) => e.name.toLowerCase().includes(q));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="prism-card flex max-h-[80vh] w-full max-w-xl flex-col rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-purple-500/20 px-5 py-3.5">
          <h3 className="font-display text-base font-semibold text-amber-200">
            Insert Mention or Guild Emoji
          </h3>
          <button
            type="button"
            onClick={props.onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex border-b border-purple-500/15 bg-black/25 px-3 pt-2 gap-1">
          {[
            { id: 'users', label: 'Members', icon: AtSign },
            { id: 'roles', label: 'Roles', icon: Shield },
            { id: 'channels', label: 'Channels', icon: Hash },
            { id: 'emojis', label: 'Emojis', icon: Smile },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as Tab)}
                className={`flex items-center gap-1.5 rounded-t-lg px-3 py-2 text-xs font-medium transition ${
                  active
                    ? 'border-b-2 border-purple-400 bg-purple-500/15 text-purple-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="p-3 border-b border-purple-500/10">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${tab}...`}
              className="prism-input w-full rounded-lg pl-9 pr-3 py-2 text-sm"
            />
          </div>
          {tab === 'roles' && (
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  props.onInsert('@everyone');
                  props.onClose();
                }}
                className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
              >
                @everyone
              </button>
              <button
                type="button"
                onClick={() => {
                  props.onInsert('@here');
                  props.onClose();
                }}
                className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
              >
                @here
              </button>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
          {tab === 'users' && (
            <>
              {loadingMembers && <p className="py-6 text-center text-xs text-slate-400">Searching guild members...</p>}
              {!loadingMembers && members.length === 0 && (
                <p className="py-6 text-center text-xs text-slate-400">No members matched your query.</p>
              )}
              {members.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    props.onInsert(`<@${m.id}>`);
                    props.onClose();
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-transparent px-3 py-2 text-left hover:border-purple-500/30 hover:bg-purple-500/10"
                >
                  <div className="flex items-center gap-2.5">
                    {m.avatarUrl ? (
                      <img src={m.avatarUrl} alt="" className="h-7 w-7 rounded-full object-cover" />
                    ) : (
                      <div className="h-7 w-7 rounded-full bg-purple-700/40" />
                    )}
                    <div>
                      <div className="text-sm font-medium text-slate-100">{m.displayName}</div>
                      <div className="text-xs text-slate-400">@{m.username}</div>
                    </div>
                  </div>
                  <code className="font-mono text-[11px] text-purple-300">&lt;@{m.id}&gt;</code>
                </button>
              ))}
            </>
          )}

          {tab === 'roles' &&
            filteredRoles.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  props.onInsert(`<@&${r.id}>`);
                  props.onClose();
                }}
                className="flex w-full items-center justify-between rounded-lg border border-transparent px-3 py-2 text-left hover:border-purple-500/30 hover:bg-purple-500/10"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{
                      backgroundColor: r.color ? `#${r.color.toString(16).padStart(6, '0')}` : '#94a3b8',
                    }}
                  />
                  <span className="text-sm text-slate-100">@{r.name}</span>
                </div>
                <code className="font-mono text-[11px] text-purple-300">&lt;@&amp;{r.id}&gt;</code>
              </button>
            ))}

          {tab === 'channels' &&
            filteredChannels.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  props.onInsert(`<#${c.id}>`);
                  props.onClose();
                }}
                className="flex w-full items-center justify-between rounded-lg border border-transparent px-3 py-2 text-left hover:border-purple-500/30 hover:bg-purple-500/10"
              >
                <div>
                  <div className="text-sm text-slate-100">#{c.name}</div>
                  {c.parentName && <div className="text-[11px] text-slate-500">{c.parentName}</div>}
                </div>
                <code className="font-mono text-[11px] text-purple-300">&lt;#{c.id}&gt;</code>
              </button>
            ))}

          {tab === 'emojis' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {filteredEmojis.map((e) => {
                const syntax = `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`;
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => {
                      props.onInsert(syntax);
                      props.onClose();
                    }}
                    className="flex items-center gap-2 rounded-lg border border-purple-500/20 bg-black/25 px-2.5 py-2 text-left hover:border-purple-400/50 hover:bg-purple-500/10"
                  >
                    <img src={e.url} alt={e.name} className="h-6 w-6 object-contain" />
                    <span className="truncate text-xs text-slate-200">:{e.name}:</span>
                  </button>
                );
              })}
              {filteredEmojis.length === 0 && (
                <p className="col-span-full py-6 text-center text-xs text-slate-400">
                  No custom server emojis found.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
