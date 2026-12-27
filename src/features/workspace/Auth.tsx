import { useState, type FormEvent, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ArrowRight,
  Box,
  Columns2,
  Database,
  FileText,
  GitBranch,
  MousePointer2
} from "lucide-react";
import { BrandMark } from "./WorkspaceStatus";
import "./auth.css";

function WorkspacePreview() {
  return (
    <div className="landing-preview" aria-hidden="true">
      <div className="landing-preview-bar">
        <Columns2 size={15} /> <span>Workspace</span> <span className="preview-divider">/</span>{" "}
        System notes
        <div className="preview-avatars">
          <span>JL</span>
          <span>AM</span>
        </div>
      </div>
      <div className="landing-preview-content">
        <div className="preview-label">
          <FileText size={14} /> Design notes
        </div>
        <div className="preview-title">System overview</div>
        <p>
          Requests enter through the API, then flow to storage.
          <span className="preview-caret" />
        </p>
        <div className="preview-diagram">
          <span>
            <Box size={15} /> Client
          </span>
          <i />
          <span>
            <GitBranch size={15} /> API
          </span>
          <i />
          <span>
            <Database size={15} /> Storage
          </span>
        </div>
        <div className="preview-cursor">
          <MousePointer2 size={16} fill="currentColor" />
          <span>Alex</span>
        </div>
      </div>
    </div>
  );
}

export default function Auth({
  client,
  theme,
  notice
}: {
  client: SupabaseClient | null;
  theme: ReactNode;
  notice?: string;
}) {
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
      <header className="entry-header">
        <div className="brand">
          <BrandMark /> WriterFlow
        </div>
        {theme}
      </header>
      <section className="auth-story">
        <div className="auth-intro">
          <h1>
            Write specs.
            <br />
            Draw systems.
          </h1>
          <p>Keep your notes, architecture diagrams, and team conversations in one workspace.</p>
        </div>
        <WorkspacePreview />
      </section>
      <section className="auth-form">
        <h2>{create ? "Create your account" : "Sign in to WriterFlow"}</h2>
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
          <button className="primary" disabled={!client || busy} aria-busy={busy}>
            {busy ? (
              "Please wait…"
            ) : (
              <>
                Continue <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>
        {!client && <p role="alert">Authentication is not configured.</p>}
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
      </section>
    </main>
  );
}
