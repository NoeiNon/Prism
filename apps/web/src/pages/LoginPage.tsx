import { Shield, Sparkles } from 'lucide-react';

export function LoginPage(props: { error?: string | null }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="prism-card-gold w-full max-w-md rounded-3xl p-8 text-center space-y-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/50 bg-gradient-to-br from-purple-700/80 via-purple-900/70 to-amber-500/20 shadow-xl shadow-purple-900/60">
          <Sparkles className="h-8 w-8 text-amber-300" />
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-2xl font-bold tracking-wide text-amber-200">
            Lux Prism Guardian
          </h1>
          <p className="text-sm text-slate-300">
            Message &amp; Embed Builder Citadel
          </p>
        </div>

        {props.error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-200">
            Authentication notice: {props.error}
          </div>
        )}

        <p className="text-xs leading-relaxed text-slate-400">
          Sign in with your Discord account to compose rich embeds, manage encrypted webhooks,
          bind interactive components, and publish messages across your authorized servers.
        </p>

        <a
          href="/api/auth/login"
          className="prism-btn-primary inline-flex w-full items-center justify-center gap-2.5 rounded-xl px-5 py-3 text-sm font-semibold transition"
        >
          <Shield className="h-4 w-4 text-amber-300" />
          Sign In with Discord OAuth2
        </a>

        <div className="border-t border-purple-500/15 pt-4 text-[11px] text-slate-500">
          Protected by Discord Administrator Verification &amp; AES-256-GCM Credential Encryption
        </div>
      </div>
    </div>
  );
}
