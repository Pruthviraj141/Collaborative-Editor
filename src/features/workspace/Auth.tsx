import { useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PencilLine } from "lucide-react";

export default function Auth({ client }: { client: SupabaseClient | null }) {
  const [create, setCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/auth/${create ? "create" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: data.get("username"), password: data.get("password") })
      });
      const result = (await response.json()) as {
        error?: string;
        access_token?: string;
        refresh_token?: string;
      };
      if (!response.ok || !result.access_token || !result.refresh_token)
        throw Error(result.error ?? "Unable to continue.");
      const saved = await client.auth.setSession({
        access_token: result.access_token,
        refresh_token: result.refresh_token
      });
      if (saved.error) throw saved.error;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to continue.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-layout">
      <aside className="auth-side">
        <div className="brand">
          <PencilLine size={20} /> WriterFlow
        </div>
        <div className="auth-illustration" aria-hidden="true">
          <span className="sheet-caption">DESIGN NOTES</span>
          <span className="sheet-title">System overview</span>
          <span className="sheet-line" />
          <span className="sheet-line short" />
          <div className="sheet-canvas">
            <span>Client</span>
            <i />
            <span>Service</span>
          </div>
        </div>
        <p>Write, diagram, and talk with your team in one workspace.</p>
      </aside>
      <div className="auth-form">
        <div className="brand auth-mobile">
          <PencilLine size={20} /> WriterFlow
        </div>
        <h1>Welcome to WriterFlow</h1>
        <div className="auth-choice" role="group" aria-label="Account action">
          <button
            type="button"
            aria-pressed={!create}
            onClick={() => {
              setCreate(false);
              setError("");
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            aria-pressed={create}
            onClick={() => {
              setCreate(true);
              setError("");
            }}
          >
            Create account
          </button>
        </div>
        <form onSubmit={(event) => void submit(event)}>
          <label>
            Username
            <input
              name="username"
              type="text"
              autoComplete="username"
              minLength={3}
              maxLength={create ? 30 : 80}
              required
              autoCapitalize="none"
              spellCheck={false}
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={create ? "new-password" : "current-password"}
              minLength={create ? 8 : 1}
              required
            />
          </label>
          <button className="primary" disabled={!client || busy}>
            {busy ? "Please wait…" : "Continue"}
          </button>
        </form>
        {!client && <p role="alert">Authentication is not configured.</p>}
        {error && <p role="alert">{error}</p>}
      </div>
    </main>
  );
}
