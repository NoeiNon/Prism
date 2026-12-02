import React from 'react';
import { ExternalLink, ChevronDown } from 'lucide-react';
import {
  colorIntToHex,
  type EmbedData,
  type GuildChannelInfo,
  type GuildEmojiInfo,
  type GuildMemberInfo,
  type GuildRoleInfo,
  type MessagePayload,
} from '@lux-prism/shared';

type PreviewContext = {
  channels: GuildChannelInfo[];
  roles: GuildRoleInfo[];
  emojis: GuildEmojiInfo[];
  members?: GuildMemberInfo[];
  botName?: string;
  botAvatarUrl?: string | null;
};

function renderDiscordInline(text: string, ctx: PreviewContext, keyPrefix = 't'): React.ReactNode[] {
  // Tokenize code spans, masked links, mentions, custom emojis, spoilers, bold, italic, underline, strikethrough, bare URLs
  const tokenRegex =
    /(`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)\s]+\)|<@!?\d{17,20}>|<@&\d{17,20}>|<#\d{17,20}>|<a?:[a-zA-Z0-9_]+:\d{17,20}>|\|\|[^|]+\|\||\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\*[^*]+\*|https?:\/\/[^\s<]+)/g;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code key={key} className="rounded bg-[#1e1f22] px-1.5 py-0.5 font-mono text-[0.85em] text-slate-200">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(token);
      if (linkMatch) {
        nodes.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noreferrer"
            className="text-[#00a8fc] hover:underline"
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('<@&')) {
      const id = token.slice(3, -1);
      const role = ctx.roles.find((r) => r.id === id);
      const hex = role && role.color ? colorIntToHex(role.color) : '#c084fc';
      nodes.push(
        <span
          key={key}
          className="rounded px-1 font-medium"
          style={{ backgroundColor: `${hex}26`, color: hex }}
        >
          @{role?.name || `role-${id.slice(-4)}`}
        </span>,
      );
    } else if (token.startsWith('<@')) {
      const id = token.replace(/^<@!?/, '').replace(/>$/, '');
      const member = ctx.members?.find((m) => m.id === id);
      nodes.push(
        <span key={key} className="rounded bg-[#5865f2]/30 px-1 font-medium text-[#c9cdfb]">
          @{member?.displayName || `user-${id.slice(-4)}`}
        </span>,
      );
    } else if (token.startsWith('<#')) {
      const id = token.slice(2, -1);
      const ch = ctx.channels.find((c) => c.id === id);
      nodes.push(
        <span key={key} className="rounded bg-[#5865f2]/30 px-1 font-medium text-[#c9cdfb]">
          #{ch?.name || `channel-${id.slice(-4)}`}
        </span>,
      );
    } else if (token.startsWith('<:') || token.startsWith('<a:')) {
      const emojiMatch = /^<(a?):([a-zA-Z0-9_]+):(\d{17,20})>$/.exec(token);
      if (emojiMatch) {
        const ext = emojiMatch[1] === 'a' ? 'gif' : 'png';
        const url = `https://cdn.discordapp.com/emojis/${emojiMatch[3]}.${ext}?size=44`;
        nodes.push(
          <img
            key={key}
            src={url}
            alt={`:${emojiMatch[2]}:`}
            title={`:${emojiMatch[2]}:`}
            className="mx-0.5 inline-block h-5 w-5 align-text-bottom object-contain"
          />,
        );
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith('||') && token.endsWith('||')) {
      nodes.push(
        <span key={key} className="rounded bg-[#1e1f22] px-1 text-slate-300/60 hover:text-slate-100">
          {token.slice(2, -2)}
        </span>,
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-white">
          {renderDiscordInline(token.slice(2, -2), ctx, key)}
        </strong>,
      );
    } else if (token.startsWith('__') && token.endsWith('__')) {
      nodes.push(
        <span key={key} className="underline">
          {renderDiscordInline(token.slice(2, -2), ctx, key)}
        </span>,
      );
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push(
        <del key={key} className="line-through opacity-80">
          {renderDiscordInline(token.slice(2, -2), ctx, key)}
        </del>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic">
          {renderDiscordInline(token.slice(1, -1), ctx, key)}
        </em>,
      );
    } else if (token.startsWith('http://') || token.startsWith('https://')) {
      nodes.push(
        <a key={key} href={token} target="_blank" rel="noreferrer" className="text-[#00a8fc] hover:underline">
          {token}
        </a>,
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  // Highlight @everyone and @here
  return nodes.flatMap<React.ReactNode>((node, nIdx) => {
    if (typeof node !== 'string') return [node];
    const parts = node.split(/(@everyone|@here)/g);
    return parts.map((p, pIdx) =>
      p === '@everyone' || p === '@here' ? (
        <span key={`${keyPrefix}-ev-${nIdx}-${pIdx}`} className="rounded bg-[#f0b232]/20 px-1 font-medium text-[#f0b232]">
          {p}
        </span>
      ) : (
        p
      ),
    );
  });
}

function DiscordMarkdown({ text, ctx }: { text: string; ctx: PreviewContext }) {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];

  lines.forEach((line, idx) => {
    if (line.trim().startsWith('```')) {
      if (!inCodeBlock) {
        inCodeBlock = true;
        codeLines = [];
      } else {
        inCodeBlock = false;
        elements.push(
          <pre
            key={`code-${idx}`}
            className="my-1.5 overflow-x-auto rounded bg-[#1e1f22] border border-white/10 p-2.5 font-mono text-xs text-slate-200"
          >
            <code>{codeLines.join('\n')}</code>
          </pre>,
        );
      }
      return;
    }

    if (inCodeBlock) {
      codeLines.push(line);
      return;
    }

    if (line.startsWith('> ')) {
      elements.push(
        <div key={`q-${idx}`} className="my-0.5 flex gap-2">
          <div className="w-1 shrink-0 rounded-full bg-[#4e5058]" />
          <div className="text-slate-200">{renderDiscordInline(line.slice(2), ctx, `ql-${idx}`)}</div>
        </div>,
      );
      return;
    }

    if (line.startsWith('### ')) {
      elements.push(
        <h4 key={`h3-${idx}`} className="mt-1 font-semibold text-base text-white">
          {renderDiscordInline(line.slice(4), ctx, `h3-${idx}`)}
        </h4>,
      );
      return;
    }
    if (line.startsWith('## ')) {
      elements.push(
        <h3 key={`h2-${idx}`} className="mt-1 font-bold text-lg text-white">
          {renderDiscordInline(line.slice(3), ctx, `h2-${idx}`)}
        </h3>,
      );
      return;
    }
    if (line.startsWith('# ')) {
      elements.push(
        <h2 key={`h1-${idx}`} className="mt-1 font-bold text-xl text-white">
          {renderDiscordInline(line.slice(2), ctx, `h1-${idx}`)}
        </h2>,
      );
      return;
    }

    elements.push(
      <div key={`l-${idx}`} className="min-h-[1.25rem] break-words">
        {line ? renderDiscordInline(line, ctx, `ln-${idx}`) : '\u00A0'}
      </div>,
    );
  });

  if (inCodeBlock && codeLines.length > 0) {
    elements.push(
      <pre
        key="code-unclosed"
        className="my-1.5 overflow-x-auto rounded bg-[#1e1f22] border border-white/10 p-2.5 font-mono text-xs text-slate-200"
      >
        <code>{codeLines.join('\n')}</code>
      </pre>,
    );
  }

  return <div className="text-sm leading-[1.375] text-[#dbdee1]">{elements}</div>;
}

function EmbedPreviewCard({ embed, ctx }: { embed: EmbedData; ctx: PreviewContext }) {
  const borderColor = embed.color !== undefined ? colorIntToHex(embed.color) : '#1e1f22';
  const formattedTs = embed.timestamp && !Number.isNaN(Date.parse(embed.timestamp))
    ? new Date(embed.timestamp).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div
      className="mt-1.5 max-w-[520px] rounded bg-[#2b2d31] p-3.5 text-sm shadow-sm"
      style={{ borderLeft: `4px solid ${borderColor}` }}
    >
      <div className="flex justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          {embed.author?.name && (
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              {embed.author.icon_url && (
                <img
                  src={embed.author.icon_url}
                  alt=""
                  className="h-6 w-6 rounded-full object-cover"
                />
              )}
              {embed.author.url ? (
                <a href={embed.author.url} target="_blank" rel="noreferrer" className="hover:underline">
                  {embed.author.name}
                </a>
              ) : (
                <span>{embed.author.name}</span>
              )}
            </div>
          )}

          {embed.title && (
            <div className="font-semibold text-base text-white">
              {embed.url ? (
                <a
                  href={embed.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#00a8fc] hover:underline"
                >
                  {embed.title}
                </a>
              ) : (
                embed.title
              )}
            </div>
          )}

          {embed.description && <DiscordMarkdown text={embed.description} ctx={ctx} />}

          {embed.fields && embed.fields.length > 0 && (
            <div className="grid grid-cols-12 gap-2.5 pt-1">
              {embed.fields.map((field, idx) => (
                <div
                  key={idx}
                  className={field.inline ? 'col-span-12 sm:col-span-4' : 'col-span-12'}
                >
                  <div className="text-xs font-semibold text-white">
                    {renderDiscordInline(field.name || '\u200b', ctx, `fn-${idx}`)}
                  </div>
                  <div className="mt-0.5 text-xs text-[#dbdee1]">
                    <DiscordMarkdown text={field.value || '\u200b'} ctx={ctx} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {embed.thumbnail?.url && (
          <img
            src={embed.thumbnail.url}
            alt="Embed thumbnail"
            className="h-20 w-20 shrink-0 rounded object-cover"
          />
        )}
      </div>

      {embed.image?.url && (
        <div className="mt-3 overflow-hidden rounded">
          <img
            src={embed.image.url}
            alt="Embed main visual"
            className="max-h-72 w-full rounded object-cover"
          />
        </div>
      )}

      {(embed.footer?.text || formattedTs) && (
        <div className="mt-3 flex items-center gap-2 text-[11px] text-[#949ba4]">
          {embed.footer?.icon_url && (
            <img src={embed.footer.icon_url} alt="" className="h-5 w-5 rounded-full object-cover" />
          )}
          <span>
            {embed.footer?.text}
            {embed.footer?.text && formattedTs ? ' • ' : ''}
            {formattedTs}
          </span>
        </div>
      )}
    </div>
  );
}

const BUTTON_STYLE_CLASSES: Record<number, string> = {
  1: 'bg-[#5865f2] hover:bg-[#4752c4] text-white',
  2: 'bg-[#4e5058] hover:bg-[#6d6f78] text-white',
  3: 'bg-[#248046] hover:bg-[#1a6334] text-white',
  4: 'bg-[#da373c] hover:bg-[#a1282c] text-white',
  5: 'bg-[#4e5058] hover:bg-[#6d6f78] text-white',
};

export function DiscordPreview(props: {
  payload: MessagePayload;
  senderType: 'bot' | 'webhook';
  webhookName?: string;
  webhookAvatar?: string | null;
  context: PreviewContext;
}) {
  const { payload, senderType, context } = props;
  const displayName =
    senderType === 'webhook'
      ? payload.username || props.webhookName || 'Prism Herald'
      : context.botName || 'Lux Prism Guardian';
  const avatarUrl =
    senderType === 'webhook'
      ? payload.avatar_url || props.webhookAvatar || context.botAvatarUrl
      : context.botAvatarUrl;

  const isEmpty =
    !payload.content?.trim() &&
    (!payload.embeds || payload.embeds.length === 0) &&
    (!payload.components || payload.components.length === 0);

  return (
    <div className="overflow-hidden rounded-xl border border-purple-500/25 bg-[#313338] shadow-xl">
      <div className="flex items-center justify-between border-b border-black/30 bg-[#2b2d31] px-4 py-2 text-xs text-[#949ba4]">
        <span className="font-medium text-slate-200">Discord Live Preview</span>
        <span className="rounded bg-purple-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-purple-300">
          {senderType === 'webhook' ? 'Webhook' : 'Bot APP'}
        </span>
      </div>

      <div className="p-4">
        {isEmpty ? (
          <div className="py-10 text-center text-sm text-[#949ba4]">
            Start typing content, adding embeds, or attaching interactive components to preview the message.
          </div>
        ) : (
          <div className="flex items-start gap-3.5">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-white/10"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-purple-600 to-amber-500 font-display text-sm font-bold text-white">
                LP
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-medium text-white">{displayName}</span>
                <span className="rounded bg-[#5865f2] px-1 py-0.5 text-[10px] font-semibold uppercase leading-none text-white">
                  APP
                </span>
                <span className="ml-1 text-xs text-[#949ba4]">Today at {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>

              {payload.content && (
                <div className="mt-1">
                  <DiscordMarkdown text={payload.content} ctx={context} />
                </div>
              )}

              {payload.embeds?.map((embed, idx) => (
                <EmbedPreviewCard key={idx} embed={embed} ctx={context} />
              ))}

              {payload.components && payload.components.length > 0 && (
                <div className="mt-2.5 space-y-2">
                  {payload.components.map((row, rIdx) => (
                    <div key={rIdx} className="flex flex-wrap gap-2">
                      {row.components.map((comp, cIdx) => {
                        if (comp.type === 2) {
                          const classes = BUTTON_STYLE_CLASSES[comp.style] || BUTTON_STYLE_CLASSES[1];
                          const btnContent = (
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-[3px] px-3.5 py-1.5 text-xs font-medium transition ${classes} ${
                                comp.disabled ? 'cursor-not-allowed opacity-50' : ''
                              }`}
                            >
                              {comp.emoji?.name && <span>{comp.emoji.name}</span>}
                              <span>{comp.label || (comp.emoji ? '' : 'Button')}</span>
                              {comp.style === 5 && <ExternalLink className="h-3 w-3 opacity-80" />}
                            </span>
                          );
                          return comp.style === 5 && comp.url ? (
                            <a key={cIdx} href={comp.url} target="_blank" rel="noreferrer">
                              {btnContent}
                            </a>
                          ) : (
                            <button key={cIdx} type="button">
                              {btnContent}
                            </button>
                          );
                        }

                        const kindLabel =
                          comp.type === 6
                            ? 'Role Select'
                            : comp.type === 5
                            ? 'User Select'
                            : 'Select Menu';

                        return (
                          <div
                            key={cIdx}
                            className={`flex w-full max-w-[420px] items-center justify-between rounded-[4px] border border-[#1e1f22] bg-[#1e1f22] px-3 py-2 text-xs text-[#949ba4] ${
                              comp.disabled ? 'opacity-50' : ''
                            }`}
                          >
                            <span className="truncate">
                              {comp.placeholder || `Choose an option (${kindLabel})`}
                            </span>
                            <ChevronDown className="h-4 w-4 shrink-0" />
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
