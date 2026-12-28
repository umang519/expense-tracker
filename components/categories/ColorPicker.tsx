interface Props {
  value: string;
  onChange: (color: string) => void;
}

export const PRESET_COLORS = [
  { hex: "#F97316", name: "Orange" },
  { hex: "#EF4444", name: "Red" },
  { hex: "#EC4899", name: "Pink" },
  { hex: "#A855F7", name: "Purple" },
  { hex: "#6366F1", name: "Indigo" },
  { hex: "#3B82F6", name: "Blue" },
  { hex: "#06B6D4", name: "Cyan" },
  { hex: "#10B981", name: "Green" },
  { hex: "#84CC16", name: "Lime" },
  { hex: "#EAB308", name: "Yellow" },
  { hex: "#F59E0B", name: "Amber" },
  { hex: "#78716C", name: "Grey" },
];

const SWATCH = "relative h-8 w-8 rounded-full";
const SELECTED = "ring-2 ring-app-ink ring-offset-2 ring-offset-app-surface";

export default function ColorPicker({ value, onChange }: Props) {
  const isCustom = !PRESET_COLORS.some((preset) => preset.hex === value.toUpperCase());

  return (
    <div role="group" aria-label="Colour" className="grid grid-cols-7 justify-items-center">
      {PRESET_COLORS.map((preset) => {
        const selected = preset.hex === value.toUpperCase();
        return (
          <button
            key={preset.hex}
            type="button"
            aria-label={preset.name}
            aria-pressed={selected}
            onClick={() => onChange(preset.hex)}
            className="flex h-11 w-11 items-center justify-center"
          >
            <span className={`${SWATCH} ${selected ? SELECTED : ""}`} style={{ backgroundColor: preset.hex }} />
          </button>
        );
      })}
      <label className="flex h-11 w-11 cursor-pointer items-center justify-center">
        <span
          className={`${SWATCH} flex items-center justify-center focus-within:ring-2 focus-within:ring-app-accent ${
            isCustom ? SELECTED : "border border-dashed border-app-muted text-app-muted"
          }`}
          style={isCustom ? { backgroundColor: value } : undefined}
        >
          {!isCustom && <span aria-hidden="true" className="text-lg leading-none">+</span>}
          <input
            type="color"
            aria-label="Another colour"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </span>
      </label>
    </div>
  );
}
