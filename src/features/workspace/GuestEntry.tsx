import { useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { BrandMark } from "./WorkspaceStatus";

export const guestNameKey = "writerflow:guest-name";
export const guestNameLimit = 28;

export default function GuestEntry({
  name,
  theme,
  onJoin
}: {
  name: string;
  theme: ReactNode;
  onJoin: (name: string) => void;
}) {
  const [draft, setDraft] = useState(name);
  const [invalid, setInvalid] = useState(false);

  return (
    <main className="guest-entry">
      <header className="entry-header">
        <div className="brand">
          <BrandMark /> WriterFlow
        </div>
        {theme}
      </header>
      <section className="guest-form">
        <BrandMark />
        <h1>Join the collaboration</h1>
        <p>Your name will appear on your cursor as you work together.</p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const next = draft.trim();
            if (next) onJoin(next);
            else setInvalid(true);
          }}
        >
          <label>
            Your name
            <input
              name="displayName"
              autoComplete="nickname"
              placeholder="Enter your name"
              value={draft}
              maxLength={guestNameLimit}
              required
              aria-invalid={invalid}
              aria-describedby={invalid ? "guest-name-error" : undefined}
              onChange={(event) => {
                setDraft(event.target.value);
                setInvalid(false);
              }}
            />
          </label>
          {invalid && (
            <p id="guest-name-error" role="alert">
              Enter a display name to continue.
            </p>
          )}
          <button className="primary">
            Join document <ArrowRight size={16} />
          </button>
        </form>
      </section>
    </main>
  );
}
