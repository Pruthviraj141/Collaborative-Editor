import { Pencil } from "lucide-react";
import { useRef, useState } from "react";
import { errorMessage } from "../../lib/api";

export default function DocumentTitle({
  title,
  editable,
  onSave
}: {
  title: string;
  editable: boolean;
  onSave: (title: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const canceled = useRef(false);

  async function save() {
    const next = draft?.trim();
    setDraft(null);
    if (canceled.current || !editable || saving || !next || next === title) return;
    setSaving(true);
    try {
      await onSave(next);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="document-title-field">
      <input
        className="document-title"
        aria-label="Document title"
        aria-describedby={error ? "title-error" : undefined}
        title={title}
        value={draft ?? title}
        maxLength={180}
        readOnly={!editable || saving}
        onFocus={(event) => {
          if (!editable || saving) return;
          canceled.current = false;
          setError("");
          event.currentTarget.select();
        }}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => void save()}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape" || event.key === "Enter") {
            event.preventDefault();
            canceled.current = event.key === "Escape";
            event.currentTarget.blur();
          }
        }}
      />
      {editable && <Pencil size={13} aria-hidden="true" />}
      {error && (
        <p id="title-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
