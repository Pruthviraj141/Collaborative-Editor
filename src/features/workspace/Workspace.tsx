import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { ArrowUpRight, FileText, LogOut, Moon, PanelLeft, Plus, Search, Sun } from "lucide-react";
import { publicEnvironment } from "../../lib/environment";
import { createBrowserDatabase } from "../../lib/supabase";
import { errorMessage, request, type Api, type DocumentRow } from "../../lib/api";
import GuestEntry, { guestNameKey, guestNameLimit } from "./GuestEntry";
import WorkspaceStatus, { BrandMark, LoadingLines } from "./WorkspaceStatus";

const Auth = lazy(() => import("./Auth"));
const Editor = lazy(() => import("../editor/DocumentEditor"));
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = publicEnvironment;
const client = url && key ? createBrowserDatabase(url, key) : null;

export default function Workspace() {
  const [session, setSession] = useState<Session | null>(null);
  const [signOutNotice, setSignOutNotice] = useState("");
  const lastUser = useRef<string | undefined>(undefined);
  const [ready, setReady] = useState(!client);
  const [pathname, setPathname] = useState(location.pathname);
  const [dark, setDark] = useState(
    () => localStorage.getItem("writerflow:theme") === "dark"
  );
  const [rows, setRows] = useState<DocumentRow[]>([]);
  const [sidebar, setSidebar] = useState(false);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [shareError, setShareError] = useState("");
  const [shareAttempt, setShareAttempt] = useState(0);
  const [joinedToken, setJoinedToken] = useState<string>();
  const [guestName, setGuestName] = useState(() => {
    try {
      return localStorage.getItem(guestNameKey)?.trim().slice(0, guestNameLimit) ?? "";
    } catch {
      return "";
    }
  });
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const id = /^\/documents\/([^/]+)$/.exec(pathname)?.[1];
  const shareToken = /^\/s\/([^/]+)$/.exec(pathname)?.[1];
  const isGuest = Boolean(session?.user.user_metadata?.is_guest);
  const needsGuestName = Boolean(shareToken && joinedToken !== shareToken && (!session || isGuest));
  const accessToken = useRef(session?.access_token);
  useEffect(() => {
    accessToken.current = session?.access_token;
  }, [session?.access_token]);

  const updateRow = useCallback((documentId: string, title: string) => {
    setRows((current) => current.map((row) => (row.id === documentId ? { ...row, title } : row)));
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    const previous = lastUser.current;
    lastUser.current = userId;
    if (userId) setSignOutNotice("");
    if (!previous || previous === userId) return;
    void import("../editor/documentCache").then(({ clearDurableDocumentCopies }) =>
      clearDurableDocumentCopies(previous)
    ).then(({ retained }) => {
      if (retained && !lastUser.current) setSignOutNotice(
        "Some local edits were kept for recovery. Sign back in with the same account to reconnect them."
      );
    }).catch(() => {
      if (!lastUser.current) setSignOutNotice("Local copies could not be cleared on this device.");
    });
  }, [userId]);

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

  // The display name is browser-local. Only the server redeems the access token.
  useEffect(() => {
    if (!ready || !shareToken || !client || needsGuestName) return;
    let active = true;
    setShareError("");
    void (async () => {
      try {
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (accessToken.current) headers.Authorization = `Bearer ${accessToken.current}`;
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
        if (!active) return;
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
      }
    })();
    return () => {
      active = false;
    };
  }, [ready, shareToken, needsGuestName, shareAttempt, go]);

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
    setError("");
    try {
      const result = await api<{ id: string }>("", "POST", { title: "Untitled Document" });
      go(`/documents/${result.id}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function accept() {
    setBusy(true);
    setError("");
    try {
      const result = await api<{ id: string }>("/accept", "POST", { code: invite });
      go(`/documents/${result.id}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const theme = (
    <button
      type="button"
      className="icon-button"
      aria-label={dark ? "Use light theme" : "Use dark theme"}
      onClick={() => setDark((value) => !value)}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );

  if (!ready) return <WorkspaceStatus message="Opening WriterFlow…" />;

  if (shareToken) {
    if (!client || (shareError && !needsGuestName)) {
      return (
        <WorkspaceStatus
          heading="Link unavailable"
          message={shareError || "Authentication is not configured."}
        >
          <div className="status-actions">
            <button type="button" onClick={() => go("/", true)}>
              Go to WriterFlow
            </button>
            {client && (
              <button
                type="button"
                className="primary"
                onClick={() => {
                  setShareError("");
                  setShareAttempt((attempt) => attempt + 1);
                }}
              >
                Try again
              </button>
            )}
          </div>
        </WorkspaceStatus>
      );
    }
    if (needsGuestName) {
      return (
        <GuestEntry
          key={shareToken}
          name={guestName}
          theme={theme}
          onJoin={(name) => {
            try {
              localStorage.setItem(guestNameKey, name);
            } catch {
              // Guests can still join when browser storage is unavailable.
            }
            setShareError("");
            setGuestName(name);
            setJoinedToken(shareToken);
          }}
        />
      );
    }
    return <WorkspaceStatus message="Opening shared document…" />;
  }

  if (!session)
    return (
      <Suspense fallback={<WorkspaceStatus message="Opening WriterFlow…" />}>
        <Auth client={client} theme={theme} notice={signOutNotice} />
      </Suspense>
    );

  const search = query.trim().toLowerCase();
  const filtered = rows.filter(
    (row) => !row.archived_at && row.title.toLowerCase().includes(search)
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
            title="Toggle document sidebar"
            onClick={() => setSidebar(!sidebar)}
          >
            <PanelLeft size={18} />
          </button>
        )}
        {isGuest ? (
          <span className="brand">
            <BrandMark /> WriterFlow
          </span>
        ) : (
          <button type="button" className="brand" onClick={() => go("/")}>
            <BrandMark /> WriterFlow
          </button>
        )}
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
            <aside className="editor-sidebar" aria-label="Recent documents" onKeyDown={(event) => {
              if (event.key === "Escape") {
                setSidebar(false);
                document.querySelector<HTMLButtonElement>(".sidebar-toggle")?.focus();
              }
            }}>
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
                <LoadingLines label="Loading documents…" />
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
          <Suspense fallback={<WorkspaceStatus message="Opening document…" />}>
            <Editor
              key={`${session.user.id}:${id}`}
              id={id}
              session={session}
              api={api}
              go={go}
              guestName={isGuest ? guestName : undefined}
              onTitleChange={updateRow}
            />
          </Suspense>
        </div>
      ) : (
        <main className="library">
          <div className="library-heading">
            <h1>Documents</h1>
            {!isGuest && (
              <button
                type="button"
                className="primary"
                onClick={() => void create()}
                disabled={busy}
              >
                <Plus size={17} /> {busy ? "Working…" : "New document"}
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
          <div className="library-controls">
            <h2>Recent</h2>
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
          </div>
          {error && (
            <div className="notice" role="alert">
              {error}
              <button type="button" onClick={() => void refresh()}>
                Try again
              </button>
            </div>
          )}
          {loading && !rows.length && (
            <LoadingLines label="Loading documents…" />
          )}
          {!loading && !error && !filtered.length && (
            <div className="library-empty">
              <span className="file-icon">
                <FileText size={22} />
              </span>
              <h3>{search ? "No matching documents" : "No recent documents"}</h3>
              <p>
                {search
                  ? "Try another title."
                  : isGuest
                    ? "Documents shared with you will appear here."
                    : "Start with a blank document to write or sketch."}
              </p>
              {search && (
                <button type="button" onClick={() => setQuery("")}>
                  Clear search
                </button>
              )}
            </div>
          )}
          <ul className="document-grid">
            {filtered.map((row) => (
              <li key={row.id}>
                <a
                  className="document-card"
                  href={`/documents/${row.id}`}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    go(`/documents/${row.id}`);
                  }}
                >
                  <div className="document-thumbnail" aria-hidden="true">
                    <div className="thumbnail-paper">
                      <FileText size={16} />
                      <span>{row.title}</span>
                      <i />
                      <i />
                      <i />
                    </div>
                  </div>
                  <div className="document-card-copy">
                    <strong title={row.title}>{row.title}</strong>
                    <time dateTime={row.updated_at}>
                      Edited{" "}
                      {new Date(row.updated_at).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric"
                      })}
                    </time>
                  </div>
                </a>
                <a
                  className="document-open"
                  href={`/documents/${row.id}`}
                  target="_blank"
                  rel="noopener"
                  aria-label={`Open ${row.title} in a new tab`}
                  title="Open in a new tab"
                >
                  <ArrowUpRight size={16} />
                </a>
              </li>
            ))}
          </ul>
        </main>
      )}
    </div>
  );
}
