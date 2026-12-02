import {
  ArrowRight,
  BookTemplate,
  Hash,
  History,
  MessageSquarePlus,
  ShieldCheck,
  Webhook,
} from 'lucide-react';
import type { GuildResourcesResponse } from '../api/client';
import type { NavPageId } from '../components/Layout';

export function OverviewPage(props: {
  resources: GuildResourcesResponse | null;
  botOnline: boolean;
  onNavigate: (page: NavPageId) => void;
}) {
  const stats = props.resources?.stats;
  const guild = props.resources?.guild;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="prism-card-gold rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          {guild?.iconUrl ? (
            <img
              src={guild.iconUrl}
              alt={guild.name}
              className="h-14 w-14 rounded-2xl border border-amber-400/40 object-cover"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/40 bg-purple-800/40 font-display text-xl font-bold text-amber-200">
              {guild?.name?.slice(0, 2) || 'LP'}
            </div>
          )}
          <div>
            <h1 className="font-display text-2xl font-bold text-amber-100">
              {guild?.name || 'Sanctuary Overview'}
            </h1>
            <p className="text-sm text-slate-300">
              {guild ? `${guild.memberCount.toLocaleString()} realm members` : 'Loading realm telemetry...'}
              {' • '}
              <span className={props.botOnline ? 'text-emerald-300' : 'text-rose-300'}>
                {props.botOnline ? 'Guardian Connected' : 'Guardian Offline'}
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => props.onNavigate('builder')}
          className="prism-btn-gold inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm shadow-lg"
        >
          <MessageSquarePlus className="h-4 w-4" />
          Launch Message Builder
        </button>
      </div>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: 'Text Channels',
            value: stats?.channelCount ?? 0,
            icon: Hash,
            accent: 'text-purple-300',
            page: 'settings' as NavPageId,
          },
          {
            label: 'Message Templates',
            value: stats?.templateCount ?? 0,
            icon: BookTemplate,
            accent: 'text-amber-300',
            page: 'templates' as NavPageId,
          },
          {
            label: 'Configured Webhooks',
            value: stats?.webhookCount ?? 0,
            icon: Webhook,
            accent: 'text-emerald-300',
            page: 'webhooks' as NavPageId,
          },
          {
            label: 'Recent Dispatches',
            value: stats?.sentMessageCount ?? 0,
            icon: History,
            accent: 'text-sky-300',
            page: 'history' as NavPageId,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => props.onNavigate(card.page)}
              className="prism-card group rounded-2xl p-5 text-left transition hover:border-purple-400/50"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  {card.label}
                </span>
                <Icon className={`h-5 w-5 ${card.accent}`} />
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="font-display text-3xl font-bold text-slate-100">{card.value}</span>
                <ArrowRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-1 group-hover:text-amber-300" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Recent Dispatches & Security Notice */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="prism-card rounded-2xl p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-amber-200">
              Recent Dispatches
            </h2>
            <button
              type="button"
              onClick={() => props.onNavigate('history')}
              className="text-xs text-purple-300 hover:underline"
            >
              View full history
            </button>
          </div>

          {!props.resources?.recentMessages.length ? (
            <div className="rounded-xl border border-dashed border-purple-500/20 py-10 text-center text-sm text-slate-400">
              No messages sent from the builder in this server yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {props.resources.recentMessages.slice(0, 6).map((msg) => (
                <div
                  key={msg.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-purple-500/15 bg-black/25 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-purple-300">
                        #{msg.channelName || msg.channelId}
                      </span>
                      <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] uppercase text-slate-300">
                        {msg.senderType}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] uppercase ${
                          msg.status === 'deleted'
                            ? 'bg-rose-500/20 text-rose-300'
                            : msg.status === 'edited'
                            ? 'bg-amber-500/20 text-amber-200'
                            : 'bg-emerald-500/20 text-emerald-300'
                        }`}
                      >
                        {msg.status}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-300">
                      {msg.payload.content ||
                        msg.payload.embeds?.[0]?.title ||
                        msg.payload.embeds?.[0]?.description ||
                        '(Interactive message)'}
                    </p>
                  </div>
                  <a
                    href={msg.jumpUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 rounded-lg border border-purple-400/30 px-2.5 py-1 text-xs text-purple-200 hover:bg-purple-500/15"
                  >
                    Open
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="prism-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h2 className="font-display text-base font-semibold text-amber-200">
              Citadel Safeguards
            </h2>
          </div>
          <ul className="space-y-3 text-xs leading-relaxed text-slate-300">
            <li className="rounded-lg border border-purple-500/15 bg-black/25 p-3">
              <strong className="text-purple-200">Encrypted Webhooks:</strong> All Discord webhook
              tokens are sealed with AES-256-GCM at rest and never returned to the browser.
            </li>
            <li className="rounded-lg border border-purple-500/15 bg-black/25 p-3">
              <strong className="text-purple-200">Permission Guarded:</strong> Destination channel
              permissions and Discord API payload limits are validated before dispatch.
            </li>
            <li className="rounded-lg border border-purple-500/15 bg-black/25 p-3">
              <strong className="text-purple-200">Real Interactions:</strong> Buttons and select
              menus route directly into Lux Prism Guardian&apos;s live Discord interaction handler.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
