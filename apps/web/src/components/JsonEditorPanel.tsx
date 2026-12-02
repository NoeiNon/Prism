import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Copy, Download, Upload } from 'lucide-react';
import {
  parseDiscordOrDiscohookJson,
  toDiscohookJson,
  toDiscordApiPayload,
  type MessagePayload,
  type ValidationIssue,
} from '@lux-prism/shared';

export function JsonEditorPanel(props: {
  payload: MessagePayload;
  senderType: 'bot' | 'webhook';
  onApplyPayload: (next: MessagePayload) => void;
}) {
  const [text, setText] = useState('');
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setText(JSON.stringify(toDiscordApiPayload(props.payload, props.senderType), null, 2));
    setIssues([]);
    setWarnings([]);
  }, [props.payload, props.senderType]);

  const handleValidateAndApply = () => {
    const res = parseDiscordOrDiscohookJson(text);
    setIssues(res.issues);
    setWarnings(res.warnings);
    if (res.valid && res.payload) {
      props.onApplyPayload(res.payload);
    }
  };

  const handleExport = (format: 'discord' | 'discohook') => {
    const content =
      format === 'discohook'
        ? toDiscohookJson(props.payload)
        : JSON.stringify(toDiscordApiPayload(props.payload, props.senderType), null, 2);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = format === 'discohook' ? 'lux-prism-discohook.json' : 'lux-prism-message.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = async (file: File) => {
    const raw = await file.text();
    setText(raw);
    const res = parseDiscordOrDiscohookJson(raw);
    setIssues(res.issues);
    setWarnings(res.warnings);
    if (res.valid && res.payload) {
      props.onApplyPayload(res.payload);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-500/20 bg-black/25 px-4 py-3">
        <div className="text-xs text-slate-300">
          Supports standard <strong>Discord Message JSON</strong> and <strong>Discohook</strong> export/backup JSON.
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-purple-400/30 bg-purple-500/10 px-3 py-1.5 text-xs font-medium text-purple-200 hover:bg-purple-500/20">
            <Upload className="h-3.5 w-3.5" /> Import File
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileUpload(f);
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => handleExport('discord')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/5"
          >
            <Download className="h-3.5 w-3.5" /> Discord JSON
          </button>
          <button
            type="button"
            onClick={() => handleExport('discohook')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
          >
            <Download className="h-3.5 w-3.5" /> Discohook JSON
          </button>
          <button
            type="button"
            onClick={async () => {
              await navigator.clipboard.writeText(text);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/5"
          >
            <Copy className="h-3.5 w-3.5" /> {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      <textarea
        rows={16}
        spellCheck={false}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="prism-input w-full rounded-xl p-4 font-mono text-xs leading-relaxed text-purple-100"
      />

      {issues.length > 0 ? (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
            <AlertCircle className="h-4 w-4" /> JSON Validation Errors ({issues.length})
          </div>
          <ul className="list-disc pl-5 space-y-1 text-xs text-rose-200">
            {issues.map((issue, idx) => (
              <li key={idx}>
                <code className="font-mono text-rose-300">{issue.path}</code>: {issue.message}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4" />
            <span>Valid Discord payload structure</span>
            {warnings.length > 0 && (
              <span className="text-amber-300">({warnings.join(' ')})</span>
            )}
          </div>
          <button
            type="button"
            onClick={handleValidateAndApply}
            className="prism-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
          >
            Validate & Sync to Visual Editor
          </button>
        </div>
      )}

      {issues.length > 0 && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleValidateAndApply}
            className="prism-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
          >
            Re-validate & Apply
          </button>
        </div>
      )}
    </div>
  );
}
