import { useState } from 'preact/hooks';

interface Props {
  value: string;
  /** Called on every keystroke or paste; ignore values that aren't valid yet. */
  onCommit: (text: string) => void;
  type: 'text' | 'number' | 'datetime-local';
  placeholder?: string;
  min?: number | string;
  max?: number | string;
  step?: string;
  inputMode?: 'numeric';
  autocomplete?: 'off';
  autocapitalize?: 'off';
  spellcheck?: boolean;
}

/**
 * Text input that keeps what the user is typing in its own state while focused.
 * The app re-renders every second for the live timers; without this, a field
 * bound straight to saved state would be reset mid-edit.
 */
export function DraftInput({ value, onCommit, ...rest }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      {...(rest as object)}
      value={draft ?? value}
      onInput={(e) => {
        setDraft(e.currentTarget.value);
        onCommit(e.currentTarget.value);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}
