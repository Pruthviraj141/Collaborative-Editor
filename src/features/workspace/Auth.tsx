import { useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ArrowRight,
  Box,
  Check,
  Eye,
  EyeOff,
  FileText,
  GitBranch,
  Link2,
  MousePointer2,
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

function HeroDiorama() {
  const stageRef = useRef<HTMLDivElement>(null);

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = (event.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const ny = (event.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    stageRef.current.style.setProperty("--px", nx.toFixed(3));
    stageRef.current.style.setProperty("--py", ny.toFixed(3));
  }

  function handlePointerLeave() {
    if (!stageRef.current) return;
    stageRef.current.style.setProperty("--px", "0");
    stageRef.current.style.setProperty("--py", "0");
  }

  return (
    <div
      ref={stageRef}
      className="wf-diorama"
      aria-hidden="true"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Subtle architectural connecting arcs behind cards */}
      <svg className="wf-diorama-paths" viewBox="0 0 560 360" fill="none">
        <path
          className="wf-arc-base"
          d="M 155 110 C 240 50, 340 55, 415 112"
        />
        <path
          className="wf-arc-draw"
          d="M 155 110 C 240 50, 340 55, 415 112"
        />
        <path
          className="wf-arc-base"
          d="M 185 250 C 265 295, 355 290, 420 242"
        />
        <path
          className="wf-arc-draw wf-arc-draw-b"
          d="M 185 250 C 265 295, 355 290, 420 242"
        />
      </svg>

      {/* Layer 1: Floating Mini Voice Pill (top) */}
      <div className="wf-float wf-float-voice">
        <span className="wf-voice-dot" />
        <span className="wf-voice-label">Voice</span>
        <span className="wf-eq">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className="wf-voice-avatars">
          <b>A</b>
          <b>D</b>
        </span>
      </div>

      {/* Layer 2: Floating Mini Doc Card (left) */}
      <div className="wf-float wf-float-doc">
        <div className="wf-mini-head">
          <span className="wf-mini-title">
            <FileText size={12} /> Spec
          </span>
          <span className="wf-mini-saved">
            <Check size={10} /> Saved
          </span>
        </div>
        <div className="wf-mini-doc-heading">Sync architecture</div>
        <div className="wf-type-lines">
          <div className="wf-type-row wf-type-row-1">
            <span />
          </div>
          <div className="wf-type-row wf-type-row-2">
            <span />
            <i className="wf-mini-caret" />
          </div>
          <div className="wf-type-row wf-type-row-3">
            <span />
          </div>
        </div>
      </div>

      {/* Layer 3: Floating Mini Diagram Card (right) */}
      <div className="wf-float wf-float-diagram">
        <div className="wf-mini-head">
          <span className="wf-mini-title">
            <GitBranch size={12} /> Diagram
          </span>
          <span className="wf-mini-tag">Live</span>
        </div>
        <div className="wf-mini-canvas">
          <div className="wf-mini-node wf-mini-node-a">
            <Box size={11} /> Client
          </div>

          <svg className="wf-mini-arrow" viewBox="0 0 80 32" fill="none">
            <path className="wf-arrow-track" d="M 4 16 C 28 16, 48 16, 69 16" />
            <path className="wf-arrow-draw" d="M 4 16 C 28 16, 48 16, 69 16" />
            <polygon className="wf-arrow-head" points="67,10 78,16 67,22" />
            <circle className="wf-signal-dot" r="3" cx="4" cy="16" />
          </svg>

          <div className="wf-mini-node wf-mini-node-b">
            <GitBranch size={11} /> Room
            <i className="wf-handle wf-handle-tl" />
            <i className="wf-handle wf-handle-tr" />
            <i className="wf-handle wf-handle-bl" />
            <i className="wf-handle wf-handle-br" />
          </div>
        </div>
      </div>

      {/* Layer 4: Floating Share Link Chip (bottom-left) */}
      <div className="wf-float wf-float-share">
        <Link2 size={12} />
        <span>1 link</span>
        <i className="wf-share-sep" />
        <em>No login</em>
      </div>

      {/* Layer 5: Two Flying Multiplayer Cursors */}
      <div className="wf-fly-cursor wf-fly-aarav">
        <MousePointer2 size={15} fill="currentColor" strokeWidth={1.6} />
        <span>Aarav</span>
      </div>

      <div className="wf-fly-cursor wf-fly-diya">
        <MousePointer2 size={15} fill="currentColor" strokeWidth={1.6} />
        <span>Diya</span>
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
        <HeroDiorama />
        <div className="auth-caption">
          <h1>
            Write. Diagram. <span>Talk live.</span>
          </h1>
        </div>
      </section>

      <section className="auth-form">
        <div className="auth-card">
          <div className="auth-card-head">
            <h2>{create ? "Create your account" : "Sign in to WriterFlow"}</h2>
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

          {!client && <p role="alert">Authentication is not configured.</p>}
          {error && <p role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
        </div>
      </section>
    </main>
  );
}
