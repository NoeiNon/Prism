import type { AllowedMentionsData, AllowedMentionsParseType, GuildRoleInfo } from '@lux-prism/shared';

export function AllowedMentionsPanel(props: {
  value?: AllowedMentionsData;
  roles: GuildRoleInfo[];
  onChange: (next: AllowedMentionsData | undefined) => void;
}) {
  const am: AllowedMentionsData = props.value ?? {};
  const parseSet = new Set<AllowedMentionsParseType>(am.parse ?? []);

  const toggleParse = (type: AllowedMentionsParseType) => {
    const nextParse = new Set(parseSet);
    if (nextParse.has(type)) {
      nextParse.delete(type);
    } else {
      nextParse.add(type);
    }

    const updated: AllowedMentionsData = {
      ...am,
      parse: Array.from(nextParse),
    };
    // Respect Discord's mutual exclusivity rule
    if (type === 'users' && nextParse.has('users')) {
      delete updated.users;
    }
    if (type === 'roles' && nextParse.has('roles')) {
      delete updated.roles;
    }
    props.onChange(updated);
  };

  const toggleSpecificRole = (roleId: string) => {
    const current = new Set(am.roles ?? []);
    if (current.has(roleId)) {
      current.delete(roleId);
    } else {
      current.add(roleId);
    }
    const nextParse = (am.parse ?? []).filter((p) => p !== 'roles');
    props.onChange({
      ...am,
      parse: nextParse,
      roles: Array.from(current),
    });
  };

  return (
    <div className="space-y-4 rounded-xl border border-purple-500/20 bg-black/25 p-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="font-display text-sm font-semibold text-amber-200">
            Allowed Mentions Control
          </h4>
          <p className="text-xs text-slate-400">
            Prevent accidental mass pings by restricting which mentions actually notify members.
          </p>
        </div>
        <button
          type="button"
          onClick={() => props.onChange({ parse: [] })}
          className="rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/5"
        >
          Suppress All Pings
        </button>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {(
          [
            { id: 'users', label: 'Parse @Users', desc: 'Allow any user mention' },
            { id: 'roles', label: 'Parse @Roles', desc: 'Allow any mentionable role' },
            { id: 'everyone', label: 'Parse @everyone/@here', desc: 'Allow mass pings' },
          ] as const
        ).map((item) => (
          <label
            key={item.id}
            className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-purple-500/15 bg-black/30 p-3 hover:border-purple-400/40"
          >
            <input
              type="checkbox"
              checked={parseSet.has(item.id)}
              onChange={() => toggleParse(item.id)}
              className="mt-0.5 accent-purple-500"
            />
            <div>
              <div className="text-xs font-semibold text-slate-100">{item.label}</div>
              <div className="text-[11px] text-slate-400">{item.desc}</div>
            </div>
          </label>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            Specific Allowed User IDs (comma-separated)
          </label>
          <input
            type="text"
            disabled={parseSet.has('users')}
            value={(am.users ?? []).join(', ')}
            placeholder={parseSet.has('users') ? 'Disabled while Parse @Users is enabled' : '123456789012345678'}
            onChange={(e) => {
              const ids = e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
              props.onChange({
                ...am,
                users: ids.length > 0 ? ids : undefined,
              });
            }}
            className="prism-input w-full rounded-lg px-3 py-2 font-mono text-xs disabled:opacity-45"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1">
            Specific Allowed Roles ({am.roles?.length ?? 0})
          </label>
          <div className="max-h-28 overflow-y-auto rounded-lg border border-slate-700/60 bg-black/30 p-2 space-y-1">
            {parseSet.has('roles') ? (
              <p className="text-[11px] text-slate-400">
                Uncheck &ldquo;Parse @Roles&rdquo; above to pick an explicit role allowlist.
              </p>
            ) : (
              props.roles.map((role) => (
                <label key={role.id} className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={(am.roles ?? []).includes(role.id)}
                    onChange={() => toggleSpecificRole(role.id)}
                    className="accent-purple-500"
                  />
                  <span className="truncate">@{role.name}</span>
                </label>
              ))
            )}
          </div>
        </div>
      </div>

      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={Boolean(am.replied_user)}
          onChange={(e) => props.onChange({ ...am, replied_user: e.target.checked })}
          className="accent-purple-500"
        />
        <span>Ping replied user (`replied_user`)</span>
      </label>
    </div>
  );
}
