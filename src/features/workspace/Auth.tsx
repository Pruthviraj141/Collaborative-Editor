import { useState, type FormEvent, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ArrowRight,
  Box,
  Columns2,
  Database,
  Eye,
  EyeOff,
  FileText,
  GitBranch,
  Mic,
  MousePointer2,
  PenTool,
  Zap
} from "lucide-react";
import { BrandMark } from "./WorkspaceStatus";
import "./auth.css";

const LAST_USERNAME_KEY = "writerflow:last-username";

function loadSavedUsername(): string {
  try {
    return localStorage.getItem(LAST_USERNAME_KEY) ?? "";
  } catch {
    return "";
  }
}

function saveUsername(username: string): void {
  try {
    if (username) localStorage.setItem(LAST_USERNAME_KEY, username);
  } catch {
    // Ignore storage errors
  }
}

function generateQuickCredentials(): { username: string; password: string } {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const tag = Array.from(bytes.slice(0, 6), (b) => alphabet[b % alphabet.length]).join("");
  const passChars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$";
  const password = Array.from(bytes, (b) => passChars[b % passChars.length]).join("") + "9a";
  return { username: `wf_${tag}`, password };
}

function WorkspacePreview() {
  return (
    <div className="landing-preview" aria-hidden="true">
      <div className="landing-preview-bar">
        <Columns2 size={15} /> <span>Workspace</span> <span className="preview-divider">/</span>{" "}
        System notes
        <div className="preview-voice-chip">
          <i />
          <span>Voice</span>
        </div>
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
  const [username, setUsername] = useState(loadSavedUsername);
  const [showPassword, setShowPassword] = useState(false);
  const [busyMode, setBusyMode] = useState<"form" | "quick" | null>(null);
  const [error, setError] = useState("");
  const busy = busyMode !== null;

  async function authenticate(
    mode: "create" | "login",
    creds: { username: string; password: string },
    trigger: "form" | "quick"
  ) {
    if (!client || busy) return;
    setBusyMode(trigger);
    setError("");
    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(creds)
      });
      const result = (await response.json()) as {
        error?: string;
        access_token?: string;
        refresh_token?: string;
      };
      if (!response.ok || !result.access_token || !result.refresh_token)
        throw Error(result.error ?? "Unable to continue.");
      saveUsername(creds.username.trim());
      const saved = await client.auth.setSession({
        access_token: result.access_token,
        refresh_token: result.refresh_token
      });
      if (saved.error) throw saved.error;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to continue.");
    } finally {
      setBusyMode(null);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void authenticate(
      create ? "create" : "login",
      {
        username: String(data.get("username") ?? ""),
        password: String(data.get("password") ?? "")
      },
      "form"
    );
  }

  function quickStart() {
    const creds = generateQuickCredentials();
    void authenticate("create", creds, "quick");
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
            Write specs.{" "}
            <br />
            Draw systems.
          </h1>
          <p>Keep your notes, architecture diagrams, and live team voice in one workspace.</p>
          <div className="auth-feature-pills" aria-hidden="true">
            <span>
              <FileText size={13} /> Live docs
            </span>
            <span>
              <PenTool size={13} /> Smart diagrams
            </span>
            <span>
              <Mic size={13} /> Built-in voice
            </span>
          </div>
        </div>
        <WorkspacePreview />
      </section>
      <section className="auth-form">
        <div className="auth-card">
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
          <form onSubmit={submit}>
            <label>
              Username
              <input
                name="username"
                type="text"
                placeholder="e.g. alex_dev"
                autoComplete="username"
                enterKeyHint="next"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                minLength={3}
                maxLength={create ? 30 : 80}
                required
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
            </label>
            <label>
              Password
              <div className="auth-password-wrap">
                <input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder={create ? "At least 8 characters" : "Enter your password"}
                  autoComplete={create ? "new-password" : "current-password"}
                  enterKeyHint="go"
                  minLength={create ? 8 : 1}
                  required
                />
                <button
                  type="button"
                  className="auth-eye-btn"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>
            <button className="primary auth-submit-btn" disabled={!client || busy} aria-busy={busyMode === "form"}>
              {busyMode === "form" ? (
                <>
                  <span className="auth-spinner" aria-hidden="true" />
                  Signing in…
                </>
              ) : (
                <>
                  Continue <ArrowRight size={16} className="auth-arrow" />
                </>
              )}
            </button>
          </form>

          <div className="auth-divider" aria-hidden="true">
            <span>or</span>
          </div>

          <button
            type="button"
            className="auth-quick-btn"
            disabled={!client || busy}
            aria-busy={busyMode === "quick"}
            onClick={quickStart}
          >
            <Zap size={16} className="auth-quick-icon" />
            <span>
              {busyMode === "quick" ? "Opening workspace…" : "Quick start in 1 click"}
            </span>
          </button>

          {!client && <p role="alert">Authentication is not configured.</p>}
          {error && <p role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
        </div>
      </section>
    </main>
  );
}
