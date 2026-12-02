import { colorIntToHex, parseColorValue } from '@lux-prism/shared';

const ROYAL_SWATCHES = [
  { label: 'Royal Amethyst', hex: '#9333ea' },
  { label: 'Deep Prism', hex: '#7c3aed' },
  { label: 'Gilded Gold', hex: '#d4af37' },
  { label: 'Silver Mist', hex: '#94a3b8' },
  { label: 'Emerald Ward', hex: '#10b981' },
  { label: 'Crimson Rose', hex: '#be123c' },
  { label: 'Astral Sapphire', hex: '#3b82f6' },
  { label: 'Obsidian', hex: '#1e1b2e' },
];

export function ColorPicker(props: {
  value?: number;
  onChange: (nextColor: number | undefined) => void;
}) {
  const hex = colorIntToHex(props.value);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative flex h-9 w-12 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-purple-400/30">
          <input
            type="color"
            value={hex}
            onChange={(e) => {
              const parsed = parseColorValue(e.target.value);
              props.onChange(parsed);
            }}
            className="absolute inset-0 h-12 w-16 -translate-x-2 -translate-y-2 cursor-pointer border-0 bg-transparent"
          />
          <span className="h-full w-full" style={{ backgroundColor: hex }} />
        </label>
        <input
          type="text"
          value={props.value !== undefined ? hex : ''}
          placeholder="#9333ea"
          onChange={(e) => {
            const val = e.target.value.trim();
            if (!val) {
              props.onChange(undefined);
              return;
            }
            const parsed = parseColorValue(val);
            if (parsed !== undefined) {
              props.onChange(parsed);
            }
          }}
          className="prism-input w-28 rounded-lg px-2.5 py-1.5 font-mono text-xs uppercase"
        />
        <button
          type="button"
          onClick={() => props.onChange(undefined)}
          className="rounded-lg border border-slate-700/80 px-2.5 py-1.5 text-xs text-slate-400 hover:bg-white/5 hover:text-slate-200"
        >
          Clear
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {ROYAL_SWATCHES.map((swatch) => {
          const parsed = parseColorValue(swatch.hex);
          const active = parsed === props.value;
          return (
            <button
              key={swatch.hex}
              type="button"
              title={swatch.label}
              onClick={() => props.onChange(parsed)}
              className={`h-5 w-5 rounded-md border transition ${
                active ? 'scale-110 border-amber-300 ring-2 ring-amber-300/40' : 'border-white/20 hover:scale-105'
              }`}
              style={{ backgroundColor: swatch.hex }}
            />
          );
        })}
      </div>
    </div>
  );
}
