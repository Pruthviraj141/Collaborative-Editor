import { Check, Copy, Globe, Link2, Lock, RefreshCw, UserPlus, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { errorMessage, type Api, type ShareSettings } from "../../lib/api";

export default function ShareModal({
  api,
  id,
  onClose
}: {
  api: Api;
  id: string;
  onClose: () => void;
}) {
  const [settings, setSettings] = useState<ShareSettings | null>(null);
  const [members, setMembers] = useState<{ user_id: string; role: "editor" | "viewer" }[]>([]);
  const [inviteLink, setInviteLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const [shareRes, membersRes] = await Promise.all([
      api<ShareSettings>(`/${id}/share`),
      api<{ members: { user_id: string; role: "editor" | "viewer" }[] }>(`/${id}/members`)
    ]);
    setSettings(shareRes);
    setMembers(membersRes.members);
  }, [api, id]);

  useEffect(() => {
    void load().catch((err) => setMessage(errorMessage(err)));
  }, [load]);

  async function updateShare(patch: {
    enabled: boolean;
    role: "editor" | "viewer";
    regenerate?: boolean;
  }) {
    setBusy(true);
    setMessage("");
    try {
      const next = await api<ShareSettings>(`/${id}/share`, "PUT", patch);
      setSettings(next);
      const membersRes = await api<{ members: { user_id: string; role: "editor" | "viewer" }[] }>(
        `/${id}/members`
      );
      setMembers(membersRes.members);
    } catch (err) {
      setMessage(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function copyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setMessage("Select the link above and copy it.");
    }
  }

  function changeMember(userId: string, role: "editor" | "viewer" | null) {
    void api(`/${id}/members/${userId}`, "PATCH", { role })
      .then(() => {
        setMembers((current) =>
          role
            ? current.map((m) => (m.user_id === userId ? { ...m, role } : m))
            : current.filter((m) => m.user_id !== userId)
        );
      })
      .catch((err) => setMessage(errorMessage(err)));
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Share document"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div className="modal-card share-modal">
        <div className="modal-head">
          <h2>Share document</h2>
          <button type="button" className="icon-btn" aria-label="Close share dialog" onClick={onClose}>
            <X size={17} />
          </button>
        </div>

        <section className="share-section">
          <div className="share-toggle-row">
            <div className="share-toggle-info">
              <span className="share-icon-badge">
                {settings?.enabled ? <Globe size={17} /> : <Lock size={17} />}
              </span>
              <div>
                <strong>Anyone with the link</strong>
                <p>
                  {settings?.enabled
                    ? settings.role === "editor"
                      ? "Anyone with this link can edit and join voice without signing in."
                      : "Anyone with this link can view this document without signing in."
                    : "Private — only invited collaborators can open this document."}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(settings?.enabled)}
              className={`share-switch ${settings?.enabled ? "is-on" : ""}`}
              disabled={busy || !settings}
              onClick={() =>
                void updateShare({
                  enabled: !settings?.enabled,
                  role: settings?.role ?? "editor"
                })
              }
            >
              {settings?.enabled ? "Enabled" : "Disabled"}
            </button>
          </div>

          {settings?.enabled && settings.url && (
            <div className="share-link-box">
              <div className="share-role-row">
                <label>
                  Link permission
                  <select
                    aria-label="Anyone with the link role"
                    value={settings.role}
                    disabled={busy}
                    onChange={(e) =>
                      void updateShare({
                        enabled: true,
                        role: e.target.value as "editor" | "viewer"
                      })
                    }
                  >
                    <option value="viewer">Can view</option>
                    <option value="editor">Can edit</option>
                  </select>
                </label>
                <button
                  type="button"
                  disabled={busy}
                  title="Revoke old link and create a new one"
                  onClick={() =>
                    void updateShare({
                      enabled: true,
                      role: settings.role,
                      regenerate: true
                    })
                  }
                >
                  <RefreshCw size={14} /> Regenerate link
                </button>
              </div>

              <div className="share-url-row">
                <Link2 size={15} aria-hidden="true" />
                <input
                  readOnly
                  aria-label="Shareable link"
                  value={settings.url}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <button
                  type="button"
                  className="primary"
                  disabled={busy}
                  onClick={() => void copyUrl(settings.url!)}
                >
                  {copied ? (
                    <>
                      <Check size={14} /> Copied
                    </>
                  ) : (
                    <>
                      <Copy size={14} /> Copy link
                    </>
                  )}
                </button>
              </div>

              {settings.isLoopback && (
                <p className="share-hint">
                  This URL uses localhost and only works on this device. Open WriterFlow from your
                  network IP or HTTPS preview URL to share across devices.
                </p>
              )}
            </div>
          )}
        </section>

        <details className="share-details">
          <summary>
            <UserPlus size={15} /> Invite specific account or manage members ({members.length})
          </summary>
          <div className="share-details-body">
            <form
              className="share-invite-form"
              onSubmit={(e) => {
                e.preventDefault();
                const fields = new FormData(e.currentTarget);
                setBusy(true);
                setMessage("");
                void api<{ code: string }>(`/${id}/invites`, "POST", {
                  username: fields.get("username"),
                  role: fields.get("role")
                })
                  .then(({ code }) => setInviteLink(`${location.origin}/?invite=${code}`))
                  .catch((err) => setMessage(errorMessage(err)))
                  .finally(() => setBusy(false));
              }}
            >
              <input
                type="text"
                name="username"
                placeholder="Username"
                aria-label="Invite username"
                autoCapitalize="none"
                spellCheck={false}
                required
              />
              <select name="role" aria-label="Invite role">
                <option value="editor">Can edit</option>
                <option value="viewer">Can view</option>
              </select>
              <button type="submit" disabled={busy}>
                Invite
              </button>
            </form>

            {inviteLink && (
              <div className="share-url-row" style={{ marginTop: 8 }}>
                <input
                  readOnly
                  aria-label="Personal invitation link"
                  value={inviteLink}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <button type="button" onClick={() => void copyUrl(inviteLink)}>
                  Copy
                </button>
              </div>
            )}

            {members.length > 0 && (
              <div className="share-members-list">
                {members.map((member) => (
                  <div key={member.user_id} className="member-row">
                    <span className="member-id">{member.user_id.slice(0, 8)}</span>
                    <select
                      aria-label={`Role for ${member.user_id.slice(0, 8)}`}
                      value={member.role}
                      onChange={(e) =>
                        changeMember(member.user_id, e.target.value as "editor" | "viewer")
                      }
                    >
                      <option value="editor">editor</option>
                      <option value="viewer">viewer</option>
                    </select>
                    <button type="button" onClick={() => changeMember(member.user_id, null)}>
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </details>

        {message && (
          <p className="notice" role="alert">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}

