import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  Archive,
  FileText,
  FolderOpen,
  LogOut,
  Moon,
  PencilLine,
  PanelLeft,
  Plus,
  Search,
  Sun,
  Users
} from "lucide-react";
import { publicEnvironment } from "../../lib/environment";
import { createBrowserDatabase } from "../../lib/supabase";
import { errorMessage, request, type Api, type DocumentRow } from "../../lib/api";
import Auth from "./Auth";

const Editor = lazy(() => import("../editor/DocumentEditor"));
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = publicEnvironment;
const client = url && key ? createBrowserDatabase(url, key) : null;

export default function Workspace() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!client);
  const [pathname, setPathname] = useState(location.pathname);
  const [dark, setDark] = useState(() => localStorage.getItem("writerflow:theme") === "dark");
  const [rows, setRows] = useState<DocumentRow[]>([]);
  const [sidebar, setSidebar] = useState(false);
  const [filter, setFilter] = useState("Recent");
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [shareError, setShareError] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const id = /^\/documents\/([^/]+)$/.exec(pathname)?.[1];
  const shareToken = /^\/s\/([^/]+)$/.exec(pathname)?.[1];
  const invite = new URLSearchParams(location.search).get("invite");

  useEffect(() => {
    if (!client) return;
    const subscription = client.auth.onAuthStateChange((_event, value) => {
      setSession(value);
      setReady(true);
    });
    return () => subscription.data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("writerflow:theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    const back = () => setPathname(location.pathname);
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);

  const go = useCallback((path: string, replace = false) => {
    if (replace) history.replaceState(null, "", path);
    else history.pushState(null, "", path);
    setPathname(path);
  }, []);

  // Automatically redeem /s/:token links without requiring registration or login
  useEffect(() => {
    if (!ready || !shareToken || !client) return;
    let active = true;
    setRedeeming(true);
    setShareError("");
    void (async () => {
      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (session?.access_token) {
          headers.Authorization = `Bearer ${session.access_token}`;
        }
        const response = await fetch("/api/share/redeem", {
          method: "POST",
          headers,
          body: JSON.stringify({ token: shareToken })
        });
        const data = (await response.json()) as {
          error?: string;
          documentId?: string;
          access_token?: string;
          refresh_token?: string;
        };
        if (!response.ok || !data.documentId) {
          throw new Error(data.error ?? "This share link is invalid or has been disabled.");
        }
        if (data.access_token && data.refresh_token) {
          const saved = await client.auth.setSession({
            access_token: data.access_token,
            refresh_token: data.refresh_token
          });
          if (saved.error) throw saved.error;
        }
        if (active) {
          go(`/documents/${data.documentId}`, true);
        }
      } catch (err) {
        if (active) setShareError(errorMessage(err));
      } finally {
        if (active) setRedeeming(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [ready, shareToken, session?.access_token, go]);

  const api: Api = useCallback(
    (path, method, body) => {
      if (!session) return Promise.reject(new Error("Sign in to continue."));
      return request(session, path, method, body);
    },
    [session]
  );

  const refresh = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError("");
    try {
      const result = await api<{ documents: DocumentRow[] }>("");
      setRows(result.documents);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [api, session]);

  useEffect(() => {
    if (session && !shareToken && (!id || sidebar)) void refresh();
  }, [refresh, session, id, sidebar, shareToken]);

  async function create() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await api<{ id: string }>("", "POST", { title: "Untitled document" });
      go(`/documents/${result.id}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function accept() {
    setBusy(true);
    try {
      const result = await api<{ id: string }>("/accept", "POST", { code: invite });
      go(`/documents/${result.id}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <main className="loading">Opening WriterFlow…</main>;

  if (shareToken) {
    if (shareError) {
      return (
        <main className="loading-screen">
          <div className="loading-card">
            <div className="brand" style={{ marginBottom: 12 }}>
              <PencilLine size={20} /> WriterFlow
            </div>
            <h2>Link unavailable</h2>
            <p role="alert">{shareError}</p>
            <button type="button" className="primary" onClick={() => go("/", true)}>
              Go to WriterFlow
            </button>
          </div>
        </main>
      );
    }
    return (
      <main className="loading-screen">
        <div className="loading-card">
          <div className="brand" style={{ marginBottom: 12 }}>
            <PencilLine size={20} /> WriterFlow
          </div>
          <p role="status">{redeeming ? "Opening shared document…" : "Connecting…"}</p>
        </div>
      </main>
    );
  }

  if (!session) return <Auth client={client} />;

  const isGuest = Boolean(session.user.user_metadata?.is_guest);
  const filtered = rows.filter(
    (row) =>
      (filter === "Archived" ? row.archived_at : !row.archived_at) &&
      (filter !== "Shared" || row.owner_id !== session.user.id) &&
      row.title.toLowerCase().includes(query.toLowerCase())
  );

  const theme = (
    <button
      type="button"
      className="icon-button"
      aria-label={dark ? "Use light theme" : "Use dark theme"}
      onClick={() => setDark(!dark)}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );

  return (
    <div className="workspace">
      <header className="topbar">
        {id && !isGuest && (
          <button
            type="button"
            className="icon-button sidebar-toggle"
            aria-label="Toggle document sidebar"
            aria-expanded={sidebar}
            onClick={() => setSidebar(!sidebar)}
          >
            <PanelLeft size={18} />
          </button>
        )}
        <button
          type="button"
          className="brand"
          onClick={() => {
            if (!isGuest) go("/");
          }}
        >
          <PencilLine size={19} /> WriterFlow
        </button>
        <div className="topbar-actions">
          {theme}
          {!isGuest && (
            <button
              type="button"
              className="icon-button"
              aria-label="Sign out"
              onClick={() =>
                void client?.auth.signOut().then(({ error: signOutError }) => {
                  if (signOutError) setError(errorMessage(signOutError));
                  else {
                    setRows([]);
                    go("/");
                  }
                })
              }
            >
              <LogOut size={18} />
            </button>
          )}
        </div>
      </header>
      {id ? (
        <div className={sidebar && !isGuest ? "editor-layout has-sidebar" : "editor-layout"}>
          {sidebar && !isGuest && (
            <aside className="editor-sidebar" aria-label="Recent documents">
              <div>
                <strong>Recent documents</strong>
                <button
                  type="button"
                  onClick={() => setSidebar(false)}
                  aria-label="Close document sidebar"
                >
                  ×
                </button>
              </div>
              {loading ? (
                <p>Loading documents…</p>
              ) : (
                rows
                  .filter((row) => !row.archived_at)
                  .slice(0, 25)
                  .map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      aria-current={row.id === id ? "page" : undefined}
                      onClick={() => {
                        go(`/documents/${row.id}`);
                        setSidebar(false);
                      }}
                    >
                      <FileText size={15} />
                      {row.title}
                    </button>
                  ))
              )}
            </aside>
          )}
          <Suspense fallback={<p className="loading">Opening document…</p>}>
            <Editor key={`${session.user.id}:${id}`} id={id} session={session} api={api} go={go} />
          </Suspense>
        </div>
      ) : (
        <div className="dashboard">
          <aside className="library-nav" aria-label="Document filters">
            <p>Workspace</p>
            {[
              ["Recent", FolderOpen],
              ["Shared", Users],
              ["Archived", Archive]
            ].map(([label, Icon]) => {
              const name = label as string;
              const Glyph = Icon as typeof Archive;
              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={filter === name}
                  onClick={() => setFilter(name)}
                >
                  <Glyph size={17} /> {name}
                </button>
              );
            })}
          </aside>
          <main className="library">
            <div className="library-heading">
              <div>
                <p className="eyebrow">{isGuest ? "GUEST WORKSPACE" : "YOUR WORKSPACE"}</p>
                <h1>
                  {filter === "Recent"
                    ? "Documents"
                    : filter === "Shared"
                      ? "Shared with you"
                      : "Archive"}
                </h1>
              </div>
              {!isGuest && (
                <button
                  type="button"
                  className="primary"
                  onClick={() => void create()}
                  disabled={busy}
                >
                  <Plus size={17} /> New document
                </button>
              )}
            </div>
            {invite && !isGuest && (
              <div className="notice">
                <p>You have a document invitation for this account.</p>
                <button type="button" disabled={busy} onClick={() => void accept()}>
                  Accept invitation
                </button>
              </div>
            )}
            <label className="search">
              <Search size={17} />
              <input
                type="search"
                aria-label="Search documents"
                placeholder="Search documents"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            {error && (
              <div className="notice" role="alert">
                {error}{" "}
                <button type="button" onClick={() => void refresh()}>
                  Try again
                </button>
              </div>
            )}
            {loading && <p role="status">Loading documents…</p>}
            {!loading && !error && !filtered.length && (
              <div className="empty">
                <FileText size={27} />
                <h2>{query ? "No matching documents" : "No documents here yet"}</h2>
                <p>
                  {filter === "Recent" && !query && !isGuest
                    ? "Create a document to start writing or diagramming."
                    : "Documents shared with you will appear here."}
                </p>
              </div>
            )}
            <ul className="document-list">
              {filtered.map((row) => (
                <li key={row.id}>
                  <button type="button" onClick={() => go(`/documents/${row.id}`)}>
                    <span className="file-icon">
                      <FileText size={19} />
                    </span>
                    <span>
                      {row.title}
                      <small>
                        {row.owner_id === session.user.id ? "Personal document" : "Shared document"}
                      </small>
                    </span>
                    <time dateTime={row.updated_at}>
                      {new Date(row.updated_at).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric"
                      })}
                    </time>
                  </button>
                </li>
              ))}
            </ul>
          </main>
        </div>
      )}
    </div>
  );
}
