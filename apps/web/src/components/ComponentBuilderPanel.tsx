import { useState } from 'react';
import { Plus, Trash2, Zap } from 'lucide-react';
import {
  DISCORD_LIMITS,
  encodeBuiltInActionCustomId,
  type ActionRowData,
  type ButtonComponentData,
  type ButtonStyle,
  type ComponentBindingAction,
  type GuildRoleInfo,
  type SelectOptionData,
  type StringSelectComponentData,
} from '@lux-prism/shared';

function randomTag(): string {
  return Math.random().toString(36).slice(2, 7);
}

export function ComponentBuilderPanel(props: {
  rows: ActionRowData[];
  roles: GuildRoleInfo[];
  onChange: (next: ActionRowData[]) => void;
  onSaveBinding?: (customId: string, componentType: 2 | 3 | 5 | 6, action: ComponentBindingAction) => Promise<void>;
}) {
  const [bindingDraft, setBindingDraft] = useState<{
    customId: string;
    message: string;
    title: string;
  } | null>(null);

  const canAddRow = props.rows.length < DISCORD_LIMITS.ACTION_ROWS_MAX;

  const addButtonRow = () => {
    if (!canAddRow) return;
    const row: ActionRowData = {
      type: 1,
      components: [
        {
          type: 2,
          style: 1,
          label: 'Prism Action',
          custom_id: `lpg:ephemeral:btn_${randomTag()}`,
        },
      ],
    };
    props.onChange([...props.rows, row]);
  };

  const addStringSelectRow = () => {
    if (!canAddRow) return;
    const row: ActionRowData = {
      type: 1,
      components: [
        {
          type: 3,
          custom_id: `lpg:role_menu:${randomTag()}`,
          placeholder: 'Choose an option...',
          min_values: 1,
          max_values: 1,
          options: [
            { label: 'Option One', value: 'option_1', description: 'First choice' },
          ],
        },
      ],
    };
    props.onChange([...props.rows, row]);
  };

  const addRoleSelectRow = () => {
    if (!canAddRow) return;
    props.onChange([
      ...props.rows,
      {
        type: 1,
        components: [
          {
            type: 6,
            custom_id: `lpg:role_picker:${randomTag()}`,
            placeholder: 'Select roles...',
            min_values: 0,
            max_values: 5,
          },
        ],
      },
    ]);
  };

  const addUserSelectRow = () => {
    if (!canAddRow) return;
    props.onChange([
      ...props.rows,
      {
        type: 1,
        components: [
          {
            type: 5,
            custom_id: `lpg:user_picker:inspect_${randomTag()}`,
            placeholder: 'Select users...',
            min_values: 1,
            max_values: 3,
          },
        ],
      },
    ]);
  };

  const removeRow = (rIdx: number) => {
    props.onChange(props.rows.filter((_, i) => i !== rIdx));
  };

  const updateButton = (rIdx: number, cIdx: number, patch: Partial<ButtonComponentData>) => {
    const next = props.rows.map((row, ri) => {
      if (ri !== rIdx) return row;
      return {
        ...row,
        components: row.components.map((c, ci) =>
          ci === cIdx && c.type === 2 ? { ...c, ...patch } : c,
        ),
      };
    });
    props.onChange(next);
  };

  const addButtonToRow = (rIdx: number) => {
    const row = props.rows[rIdx];
    if (!row || row.components.length >= DISCORD_LIMITS.BUTTONS_PER_ROW_MAX) return;
    const next = props.rows.map((r, ri) =>
      ri === rIdx
        ? {
            ...r,
            components: [
              ...r.components,
              {
                type: 2 as const,
                style: 2 as const,
                label: 'New Button',
                custom_id: `lpg:ephemeral:btn_${randomTag()}`,
              },
            ],
          }
        : r,
    );
    props.onChange(next);
  };

  const removeCompFromRow = (rIdx: number, cIdx: number) => {
    const row = props.rows[rIdx];
    if (!row) return;
    const remaining = row.components.filter((_, ci) => ci !== cIdx);
    if (remaining.length === 0) {
      removeRow(rIdx);
    } else {
      props.onChange(props.rows.map((r, ri) => (ri === rIdx ? { ...r, components: remaining } : r)));
    }
  };

  const updateSelectMenu = (rIdx: number, patch: Record<string, unknown>) => {
    props.onChange(
      props.rows.map((r, ri) =>
        ri === rIdx
          ? {
              ...r,
              components: [{ ...r.components[0], ...patch } as never],
            }
          : r,
      ),
    );
  };

  const updateStringOption = (
    rIdx: number,
    oIdx: number,
    patch: Partial<SelectOptionData>,
  ) => {
    const menu = props.rows[rIdx].components[0] as StringSelectComponentData;
    const options = menu.options.map((o, i) => (i === oIdx ? { ...o, ...patch } : o));
    updateSelectMenu(rIdx, { options });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-500/20 bg-black/25 px-4 py-3">
        <div>
          <span className="text-sm font-medium text-slate-200">
            Action Rows ({props.rows.length}/{DISCORD_LIMITS.ACTION_ROWS_MAX})
          </span>
          <p className="text-xs text-slate-400">
            Discord allows up to 5 rows: either up to 5 buttons OR 1 select menu per row.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!canAddRow}
            onClick={addButtonRow}
            className="prism-btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" /> Buttons Row
          </button>
          <button
            type="button"
            disabled={!canAddRow}
            onClick={addStringSelectRow}
            className="rounded-lg border border-purple-400/35 bg-purple-500/15 px-2.5 py-1.5 text-xs font-medium text-purple-200 hover:bg-purple-500/25 disabled:opacity-40"
          >
            + String Select
          </button>
          <button
            type="button"
            disabled={!canAddRow}
            onClick={addRoleSelectRow}
            className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20 disabled:opacity-40"
          >
            + Role Select
          </button>
          <button
            type="button"
            disabled={!canAddRow}
            onClick={addUserSelectRow}
            className="rounded-lg border border-slate-500/40 bg-slate-500/10 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-500/20 disabled:opacity-40"
          >
            + User Select
          </button>
        </div>
      </div>

      {props.rows.map((row, rIdx) => {
        const isButtonRow = row.components.every((c) => c.type === 2);
        const firstComp = row.components[0];

        return (
          <div key={rIdx} className="prism-card rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-purple-500/15 pb-2.5">
              <span className="font-display text-xs font-semibold uppercase tracking-wider text-amber-200">
                Row #{rIdx + 1} —{' '}
                {isButtonRow
                  ? `Buttons (${row.components.length}/5)`
                  : firstComp?.type === 3
                  ? 'String Select Menu'
                  : firstComp?.type === 6
                  ? 'Role Select Menu'
                  : 'User Select Menu'}
              </span>
              <div className="flex items-center gap-2">
                {isButtonRow && row.components.length < 5 && (
                  <button
                    type="button"
                    onClick={() => addButtonToRow(rIdx)}
                    className="rounded-md border border-purple-400/30 bg-purple-500/15 px-2 py-1 text-xs text-purple-200 hover:bg-purple-500/25"
                  >
                    + Add Button
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => removeRow(rIdx)}
                  className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {isButtonRow ? (
              <div className="space-y-3">
                {row.components.map((comp, cIdx) => {
                  if (comp.type !== 2) return null;
                  const isLink = comp.style === 5;
                  return (
                    <div
                      key={cIdx}
                      className="rounded-lg border border-slate-700/60 bg-black/30 p-3 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={comp.style}
                            onChange={(e) => {
                              const nextStyle = Number(e.target.value) as ButtonStyle;
                              if (nextStyle === 5) {
                                updateButton(rIdx, cIdx, {
                                  style: 5,
                                  custom_id: undefined,
                                  url: comp.url || 'https://discord.com',
                                });
                              } else {
                                updateButton(rIdx, cIdx, {
                                  style: nextStyle,
                                  url: undefined,
                                  custom_id: comp.custom_id || `lpg:ephemeral:btn_${randomTag()}`,
                                });
                              }
                            }}
                            className="prism-input rounded-lg px-2.5 py-1.5 text-xs"
                          >
                            <option value={1}>Primary (Blurple)</option>
                            <option value={2}>Secondary (Slate)</option>
                            <option value={3}>Success (Emerald)</option>
                            <option value={4}>Danger (Crimson)</option>
                            <option value={5}>Link Button (URL)</option>
                          </select>

                          <input
                            type="text"
                            maxLength={80}
                            value={comp.label ?? ''}
                            onChange={(e) => updateButton(rIdx, cIdx, { label: e.target.value })}
                            placeholder="Button label"
                            className="prism-input w-40 rounded-lg px-2.5 py-1.5 text-xs"
                          />

                          <input
                            type="text"
                            maxLength={12}
                            value={comp.emoji?.name ?? ''}
                            onChange={(e) =>
                              updateButton(rIdx, cIdx, {
                                emoji: e.target.value ? { name: e.target.value } : undefined,
                              })
                            }
                            placeholder="Emoji (e.g. ✨)"
                            className="prism-input w-28 rounded-lg px-2.5 py-1.5 text-xs"
                          />
                        </div>

                        <div className="flex items-center gap-2">
                          <label className="flex items-center gap-1 text-xs text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(comp.disabled)}
                              onChange={(e) => updateButton(rIdx, cIdx, { disabled: e.target.checked })}
                              className="accent-purple-500"
                            />
                            Disabled
                          </label>
                          <button
                            type="button"
                            onClick={() => removeCompFromRow(rIdx, cIdx)}
                            className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {isLink ? (
                        <input
                          type="url"
                          value={comp.url ?? ''}
                          onChange={(e) => updateButton(rIdx, cIdx, { url: e.target.value })}
                          placeholder="https://example.com"
                          className="prism-input w-full rounded-lg px-2.5 py-1.5 font-mono text-xs"
                        />
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            maxLength={100}
                            value={comp.custom_id ?? ''}
                            onChange={(e) => updateButton(rIdx, cIdx, { custom_id: e.target.value })}
                            placeholder="custom_id"
                            className="prism-input rounded-lg px-2.5 py-1.5 font-mono text-xs"
                          />
                          <div className="flex items-center gap-1.5">
                            <Zap className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                            <select
                              value=""
                              onChange={(e) => {
                                const val = e.target.value;
                                if (!val) return;
                                if (val === 'ticket_open') {
                                  updateButton(rIdx, cIdx, {
                                    custom_id: encodeBuiltInActionCustomId(
                                      { kind: 'ticket_open', categoryLabel: 'support' },
                                      randomTag(),
                                    ),
                                  });
                                } else if (val === 'suggestion_open') {
                                  updateButton(rIdx, cIdx, {
                                    custom_id: encodeBuiltInActionCustomId(
                                      { kind: 'suggestion_open' },
                                      randomTag(),
                                    ),
                                  });
                                } else if (val === 'verify_roblox') {
                                  updateButton(rIdx, cIdx, {
                                    custom_id: encodeBuiltInActionCustomId(
                                      { kind: 'verify_roblox' },
                                      randomTag(),
                                    ),
                                  });
                                } else if (val.startsWith('role:')) {
                                  const roleId = val.slice(5);
                                  updateButton(rIdx, cIdx, {
                                    custom_id: encodeBuiltInActionCustomId({
                                      kind: 'role_toggle',
                                      roleId,
                                    }),
                                  });
                                } else if (val === 'ephemeral_custom') {
                                  const cid = comp.custom_id || `lpg:ephemeral:btn_${randomTag()}`;
                                  updateButton(rIdx, cIdx, { custom_id: cid });
                                  setBindingDraft({
                                    customId: cid,
                                    title: comp.label || 'Lux Prism Guardian',
                                    message: 'Your interaction was recorded.',
                                  });
                                }
                              }}
                              className="prism-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                            >
                              <option value="">Bind Discord Bot Action...</option>
                              <option value="ticket_open">Action: Open Support Ticket</option>
                              <option value="suggestion_open">Action: Open Suggestion Modal</option>
                              <option value="verify_roblox">Action: Roblox Verification Modal</option>
                              <option value="ephemeral_custom">Action: Custom Ephemeral Reply</option>
                              {props.roles
                                .filter((r) => !r.managed && !r.isAdmin)
                                .slice(0, 20)
                                .map((r) => (
                                  <option key={r.id} value={`role:${r.id}`}>
                                    Toggle Role: @{r.name}
                                  </option>
                                ))}
                            </select>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : firstComp?.type === 3 ? (
              <div className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    maxLength={100}
                    value={firstComp.custom_id}
                    onChange={(e) => updateSelectMenu(rIdx, { custom_id: e.target.value })}
                    placeholder="custom_id"
                    className="prism-input rounded-lg px-2.5 py-1.5 font-mono text-xs"
                  />
                  <input
                    type="text"
                    maxLength={150}
                    value={firstComp.placeholder ?? ''}
                    onChange={(e) => updateSelectMenu(rIdx, { placeholder: e.target.value || undefined })}
                    placeholder="Placeholder text"
                    className="prism-input rounded-lg px-2.5 py-1.5 text-xs"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={25}
                      value={firstComp.min_values ?? 1}
                      onChange={(e) => updateSelectMenu(rIdx, { min_values: Number(e.target.value) })}
                      title="min_values"
                      className="prism-input w-16 rounded-lg px-2 py-1.5 text-xs"
                    />
                    <span className="text-xs text-slate-400">to</span>
                    <input
                      type="number"
                      min={1}
                      max={25}
                      value={firstComp.max_values ?? 1}
                      onChange={(e) => updateSelectMenu(rIdx, { max_values: Number(e.target.value) })}
                      title="max_values"
                      className="prism-input w-16 rounded-lg px-2 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-300">
                      Options ({firstComp.options.length}/25)
                    </span>
                    <button
                      type="button"
                      disabled={firstComp.options.length >= 25}
                      onClick={() =>
                        updateSelectMenu(rIdx, {
                          options: [
                            ...firstComp.options,
                            {
                              label: `Option ${firstComp.options.length + 1}`,
                              value: `opt_${firstComp.options.length + 1}`,
                            },
                          ],
                        })
                      }
                      className="rounded border border-purple-400/35 bg-purple-500/15 px-2 py-1 text-xs text-purple-200 disabled:opacity-40"
                    >
                      + Add Option
                    </button>
                  </div>

                  {firstComp.options.map((opt, oIdx) => (
                    <div key={oIdx} className="grid gap-2 rounded-lg border border-slate-700/60 bg-black/30 p-2.5 sm:grid-cols-4">
                      <input
                        type="text"
                        maxLength={100}
                        value={opt.label}
                        onChange={(e) => updateStringOption(rIdx, oIdx, { label: e.target.value })}
                        placeholder="Label"
                        className="prism-input rounded px-2 py-1 text-xs"
                      />
                      <input
                        type="text"
                        maxLength={100}
                        value={opt.value}
                        onChange={(e) => updateStringOption(rIdx, oIdx, { value: e.target.value })}
                        placeholder="Value or role:<id>"
                        className="prism-input rounded px-2 py-1 font-mono text-xs"
                      />
                      <select
                        value=""
                        onChange={(e) => {
                          if (!e.target.value) return;
                          const role = props.roles.find((r) => r.id === e.target.value);
                          updateStringOption(rIdx, oIdx, {
                            value: `role:${e.target.value}`,
                            label: role ? role.name : opt.label,
                          });
                        }}
                        className="prism-input rounded px-2 py-1 text-xs"
                      >
                        <option value="">Map to Role...</option>
                        {props.roles
                          .filter((r) => !r.managed && !r.isAdmin)
                          .map((r) => (
                            <option key={r.id} value={r.id}>
                              @{r.name}
                            </option>
                          ))}
                      </select>
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          maxLength={100}
                          value={opt.description ?? ''}
                          onChange={(e) =>
                            updateStringOption(rIdx, oIdx, {
                              description: e.target.value || undefined,
                            })
                          }
                          placeholder="Description"
                          className="prism-input w-full rounded px-2 py-1 text-xs"
                        />
                        {firstComp.options.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateSelectMenu(rIdx, {
                                options: firstComp.options.filter((_, i) => i !== oIdx),
                              })
                            }
                            className="p-1 text-slate-400 hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              firstComp &&
              (firstComp.type === 5 || firstComp.type === 6) && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    maxLength={100}
                    value={firstComp.custom_id}
                    onChange={(e) => updateSelectMenu(rIdx, { custom_id: e.target.value })}
                    placeholder="custom_id"
                    className="prism-input rounded-lg px-2.5 py-1.5 font-mono text-xs"
                  />
                  <input
                    type="text"
                    maxLength={150}
                    value={firstComp.placeholder ?? ''}
                    onChange={(e) => updateSelectMenu(rIdx, { placeholder: e.target.value || undefined })}
                    placeholder="Placeholder"
                    className="prism-input rounded-lg px-2.5 py-1.5 text-xs"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={25}
                      value={firstComp.min_values ?? 1}
                      onChange={(e) => updateSelectMenu(rIdx, { min_values: Number(e.target.value) })}
                      className="prism-input w-16 rounded-lg px-2 py-1.5 text-xs"
                    />
                    <span className="text-xs text-slate-400">to</span>
                    <input
                      type="number"
                      min={1}
                      max={25}
                      value={firstComp.max_values ?? 1}
                      onChange={(e) => updateSelectMenu(rIdx, { max_values: Number(e.target.value) })}
                      className="prism-input w-16 rounded-lg px-2 py-1.5 text-xs"
                    />
                  </div>
                </div>
              )
            )}
          </div>
        );
      })}

      {bindingDraft && props.onSaveBinding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="prism-card w-full max-w-md rounded-2xl p-5 space-y-4">
            <h4 className="font-display text-base font-semibold text-amber-200">
              Bind Ephemeral Response to Button
            </h4>
            <p className="font-mono text-xs text-purple-300">{bindingDraft.customId}</p>
            <input
              type="text"
              value={bindingDraft.title}
              onChange={(e) => setBindingDraft({ ...bindingDraft, title: e.target.value })}
              placeholder="Reply embed title"
              className="prism-input w-full rounded-lg px-3 py-2 text-sm"
            />
            <textarea
              rows={4}
              value={bindingDraft.message}
              onChange={(e) => setBindingDraft({ ...bindingDraft, message: e.target.value })}
              placeholder="Message shown privately to the member when clicked..."
              className="prism-input w-full rounded-lg px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBindingDraft(null)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await props.onSaveBinding?.(bindingDraft.customId, 2, {
                    kind: 'ephemeral_reply',
                    title: bindingDraft.title,
                    message: bindingDraft.message,
                  });
                  setBindingDraft(null);
                }}
                className="prism-btn-primary rounded-lg px-4 py-1.5 text-xs font-semibold"
              >
                Save Bot Action
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
