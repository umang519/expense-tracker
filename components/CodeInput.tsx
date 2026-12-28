import { FIELD } from "@/components/fieldStyles";

export const CODE_LENGTH = 6;

interface Props {
  id: string;
  value: string;
  onChange: (code: string) => void;
}

/** Field for the 6-digit codes sent by email. */
export default function CodeInput({ id, value, onChange }: Props) {
  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={CODE_LENGTH}
      required
      autoFocus
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
      placeholder="000000"
      className={`${FIELD} text-center text-xl tracking-[0.4em] tabular-nums`}
    />
  );
}
