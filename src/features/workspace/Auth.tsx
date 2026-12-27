import { useState, type FormEvent, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ArrowRight,
  Box,
  Check,
  Database,
  Eye,
  EyeOff,
  FileText,
  GitBranch,
  Link2,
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

type PreviewTab = "spec" | "diagram" | "voice";

function WorkspacePreview() {
  const [tab, setTab] = useState<PreviewTab>("spec");

  return (
    <div className="wf-stage" aria-label="Interactive workspace preview">
      <div className="wf-stage-chrome">
        <div className="wf-stage-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <div className="wf-stage-tabs" role="tablist" aria-label="Preview views">
          {(
            [
              { id: "spec", label: "Spec", icon: FileText },
              { id: "diagram", label: "Diagram", icon: PenTool },
              { id: "voice", label: "Voice", icon: Mic }
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={tab === id ? "is-active" : ""}
              onClick={() => setTab(id)}
            >
              <Icon size={12} />
              {label}
            </button>
          ))}
        </div>
        <div className="wf-stage-meta" aria-hidden="true">
          <span className="wf-live-dot" />
          <span className="wf-stage-avatars">
            <b>AR</b>
            <b>DL</b>
          </span>
        </div>
      </div>

      <div className="wf-stage-body">
        {tab === "spec" && (
          <div className="wf-pane wf-pane-spec">
            <div className="wf-pane-kicker">
              <FileText size={13} /> Engineering Spec
              <span className="wf-saved-chip">
                <Check size={11} /> Saved
              </span>
            </div>
            <h3>Realtime sync architecture</h3>
            <p>
              Updates stream directly over WebSockets into a single SQLite room. Switch to{" "}
              <button type="button" className="wf-inline-link" onClick={() => setTab("diagram")}>
                the diagram
              </button>{" "}
              without losing the call.
              <span className="wf-caret" aria-hidden="true" />
            </p>
            <div className="wf-inline-diagram" aria-hidden="true">
              <span>
                <Box size={13} /> Client
              </span>
              <i />
              <span>
                <GitBranch size={13} /> Worker
              </span>
              <i />
              <span>
                <Database size={13} /> Room
              </span>
            </div>
            <div className="wf-cursor wf-cursor-a" aria-hidden="true">
              <MousePointer2 size={14} fill="currentColor" />
              <span>Diya</span>
            </div>
          </div>
        )}

        {tab === "diagram" && (
          <div className="wf-pane wf-pane-diagram">
            <div className="wf-diagram-grid" aria-hidden="true">
              <div className="wf-node wf-node-a">
                <Box size={14} />
                <div>
                  <strong>Browser</strong>
                  <small>Yjs + React</small>
                </div>
              </div>
              <svg className="wf-edge-svg" viewBox="0 0 120 40" aria-hidden="true">
                <path d="M 4 20 L 108 20" />
                <polygon points="106,14 118,20 106,26" />
              </svg>
              <div className="wf-node wf-node-b is-selected">
                <GitBranch size={14} />
                <div>
                  <strong>Edge Room</strong>
                  <small>Durable Object</small>
                </div>
              </div>
            </div>
            <div className="wf-stage-caption">
              <span>Smart Pen converts rough strokes into clean shapes.</span>
              <span className="wf-mono-chip">Shift · Lock ratio</span>
            </div>
          </div>
        )}

        {tab === "voice" && (
          <div className="wf-pane wf-pane-voice">
            <div className="wf-voice-header">
              <div>
                <strong>Room audio active</strong>
                <small>Same tab across writing and diagrams</small>
              </div>
              <span className="wf-voice-live">
                <i /> Live
              </span>
            </div>
            <div className="wf-speakers">
              <div className="wf-speaker is-speaking">
                <span className="wf-speaker-avatar">AR</span>
                <div className="wf-speaker-info">
                  <strong>Aarav</strong>
                  <small>Speaking</small>
                </div>
                <div className="wf-eq" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
              </div>
              <div className="wf-speaker">
                <span className="wf-speaker-avatar is-alt">DL</span>
                <div className="wf-speaker-info">
                  <strong>Diya</strong>
                  <small>Guest link</small>
                </div>
                <span className="wf-mono-chip">
                  <Link2 size={11} /> No login
                </span>
              </div>
            </div>
          </div>
        )}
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
      <header className="entry-header auth-header">
        <div className="brand">
          <BrandMark /> WriterFlow
        </div>
        <div className="auth-header-right">
          <span className="auth-version-tag">2.0</span>
          {theme}
        </div>
      </header>

      <section className="auth-story">
        <div className="auth-intro">
          <h1>
            Write together.{" "}
            <br />
            Draw the system.
          </h1>
          <p className="auth-lead">
            Documents, Smart Pen architecture diagrams, and team voice inside one shared tab.
          </p>
          <div className="auth-meta-row" aria-hidden="true">
            <span>
              <FileText size={13} /> Docs
            </span>
            <span>
              <PenTool size={13} /> Diagrams
            </span>
            <span>
              <Mic size={13} /> Live Voice
            </span>
            <span>
              <Link2 size={13} /> Guest Links
            </span>
          </div>
        </div>
        <WorkspacePreview />
      </section>

      <section className="auth-form">
        <div className="auth-card">
          <div className="auth-card-head">
            <h2>{create ? "Create your account" : "Sign in to WriterFlow"}</h2>
            <p>
              {create
                ? "Pick a username to start saving documents."
                : "Enter your workspace or jump straight in."}
            </p>
          </div>

          <div className="auth-choice" role="group" aria-label="Account action">
            <span
              className={`auth-choice-thumb ${create ? "is-right" : ""}`}
              aria-hidden="true"
            />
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
                placeholder="alex_dev"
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
                  placeholder={create ? "Min. 8 characters" : "Your password"}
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
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>
            <button
              className="auth-submit-btn"
              disabled={!client || busy}
              aria-busy={busyMode === "form"}
            >
              {busyMode === "form" ? (
                <>
                  <span className="auth-spinner" aria-hidden="true" />
                  Signing in…
                </>
              ) : (
                <>
                  <span>Continue</span>
                  <ArrowRight size={16} className="auth-arrow" />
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
            <Zap size={15} />
            <span>
              {busyMode === "quick" ? "Opening workspace…" : "Quick start in 1 click"}
            </span>
          </button>
          <p className="auth-quick-note">Creates a private workspace instantly — no signup form.</p>

          {!client && <p role="alert">Authentication is not configured.</p>}
          {error && <p role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
        </div>
      </section>
    </main>
  );
}
