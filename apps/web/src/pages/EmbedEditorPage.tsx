import { ArrowRight, Copy, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { EmbedData, MessagePayload } from '@lux-prism/shared';
import type { GuildResourcesResponse } from '../api/client';
import { DiscordPreview } from '../components/DiscordPreview';
import { EmbedEditorPanel } from '../components/EmbedEditorPanel';

export function EmbedEditorPage(props: {
  resources: GuildResourcesResponse | null;
  botInfo: { username: string; avatarUrl: string } | null;
  defaultEmbedColor: number;
  payload: MessagePayload;
  onChangePayload: (next: MessagePayload) => void;
  onOpenInBuilder: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const embeds: EmbedData[] = props.payload.embeds?.length
    ? props.payload.embeds
    : [
        {
          title: '✦ Royal Proclamation ✦',
          description: 'Craft a standalone embed with gilded precision.',
          color: props.defaultEmbedColor || 0x9333ea,
          footer: { text: 'Lux Prism Guardian' },
        },
      ];

  const handleCopyEmbedJson = async () => {
    await navigator.clipboard.writeText(JSON.stringify({ embeds }, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="prism-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-amber-100 flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-300" />
            Dedicated Embed Studio
          </h1>
          <p className="text-xs text-slate-400">
            Focus purely on multi-embed visual design, inline grids, and Discord styling, then send via Message Builder.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyEmbedJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/35 bg-purple-500/15 px-3.5 py-2 text-xs font-semibold text-purple-200 hover:bg-purple-500/25"
          >
            <Copy className="h-3.5 w-3.5" /> {copied ? 'Copied Embeds JSON' : 'Copy Embeds JSON'}
          </button>
          <button
            type="button"
            onClick={() => {
              props.onChangePayload({ ...props.payload, embeds });
              props.onOpenInBuilder();
            }}
            className="prism-btn-gold inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold"
          >
            Dispatch in Message Builder <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <EmbedEditorPanel
            embeds={embeds}
            defaultColor={props.defaultEmbedColor}
            onChange={(nextEmbeds) =>
              props.onChangePayload({
                ...props.payload,
                embeds: nextEmbeds.length > 0 ? nextEmbeds : undefined,
              })
            }
          />
        </div>
        <div className="xl:col-span-5">
          <div className="sticky top-6">
            <DiscordPreview
              payload={{ embeds }}
              senderType="bot"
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
      </div>
    </div>
  );
}
