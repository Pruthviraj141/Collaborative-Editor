import { Check, Copy, Globe, Link2, RefreshCw, UserPlus, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import Modal from "../workspace/Modal";
import { LoadingLines } from "../workspace/WorkspaceStatus";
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
  const [copied, setCopied] = useState("");
  const [draftRole, setDraftRole] = useState<ShareSettings["role"]>("editor");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const loadMembers = useCallback(async () => {
    const result = await api<{ members: { user_id: string; role: "editor" | "viewer" }[] }>(
      `/${id}/members`
    );
    setMembers(result.members);
  }, [api, id]);

  const loadSettings = useCallback(async () => {
    setMessage("");
    try {
      setSettings(await api<ShareSettings>(`/${id}/share`));
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }, [api, id]);

  useEffect(() => {
    void loadSettings();
    void loadMembers().catch((err) => setMessage(errorMessage(err)));
  }, [loadSettings, loadMembers]);

  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(""), 2200);
    return () => clearTimeout(timeout);
  }, [copied]);

  async function updateShare(patch: {
    enabled: boolean;
    role: ShareSettings["role"];
    regenerate?: boolean;
  }) {
    setBusy(true);
    setCopied("");
    setMessage("");
    try {
      setSettings(await api<ShareSettings>(`/${id}/share`, "PUT", patch));
      await loadMembers();
    } catch (err) {
      setMessage(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function copyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("");
      setCopied(url);
    } catch {
      setMessage("Select the link above and copy it.");
    }
  }

  function changeMember(userId: string, role: ShareSettings["role"] | null) {
    if (role === null && !window.confirm("Remove this person’s access to the document?")) return;
    void api(`/${id}/members/${userId}`, "PATCH", { role })
      .then(() => {
        setMembers((current) =>
          role
            ? current.map((member) => (member.user_id === userId ? { ...member, role } : member))
            : current.filter((member) => member.user_id !== userId)
        );
      })
      .catch((err) => setMessage(errorMessage(err)));
  }

  const active = Boolean(settings?.enabled);
  const role = settings?.enabled ? settings.role : draftRole;
  const link = active ? settings?.url : null;

  return (
    <Modal label="Share document" className="share-modal" onClose={onClose}>
      <div className="modal-head">
        <h2>Share document</h2>
        <button
          type="button"
          className="icon-btn"
          aria-label="Close share dialog"
          onClick={onClose}
        >
          <X size={17} />
        </button>
      </div>

      <section className="share-section" aria-label="Link access">
        <div className="share-toggle-row">
          <div className="share-toggle-info">
            <span className="share-icon-badge">
              <Globe size={17} />
            </span>
            <div>
              <strong>Anyone with the link</strong>
              {settings && <p>{active ? "Link access is on" : "Link access is off"}</p>}
            </div>
          </div>
          {settings && (
            <select
              aria-label="Anyone with the link role"
              value={role}
              disabled={busy}
              onChange={(event) => {
                const next = event.target.value as ShareSettings["role"];
                if (active) void updateShare({ enabled: true, role: next });
                else setDraftRole(next);
              }}
            >
              <option value="editor">Can edit</option>
              <option value="viewer">Can view</option>
            </select>
          )}
        </div>
        {settings ? (
          <>
            <p className="share-permission">
              {role === "editor"
                ? "Anyone with an editable link can modify this document and join voice."
                : "Anyone with this link can view this document."}
            </p>
            {link ? (
              <>
                <div className="share-url-row">
                  <Link2 size={15} aria-hidden="true" />
                  <input
                    readOnly
                    aria-label="Shareable link"
                    value={link}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                  <button
                    type="button"
                    className="primary"
                    disabled={busy}
                    onClick={() => void copyUrl(link)}
                  >
                    {copied === link ? (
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
                    This localhost link works on this device. Use a network or HTTPS preview address
                    to share across devices.
                  </p>
                )}
                <div className="share-secondary">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm("Replace this link? People using the old link will lose access."))
                        void updateShare({ enabled: true, role, regenerate: true });
                    }}
                  >
                    <RefreshCw size={13} /> Regenerate link
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (window.confirm("Disable this link and remove access granted through it?"))
                        void updateShare({ enabled: false, role });
                    }}
                  >
                    Disable link
                  </button>
                </div>
              </>
            ) : (
              <button
                className="primary share-generate"
                type="button"
                disabled={busy}
                onClick={() => void updateShare({ enabled: true, role })}
              >
                <Link2 size={15} /> {busy ? "Creating link…" : "Create link"}
              </button>
            )}
          </>
        ) : message ? (
          <button type="button" onClick={() => void loadSettings()}>
            Try again
          </button>
        ) : (
          <LoadingLines label="Loading link settings…" count={2} />
        )}
      </section>

      <details className="share-details">
        <summary>
          <UserPlus size={15} /> Invite by username or manage access ({members.length})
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
                {copied === inviteLink ? "Copied" : "Copy"}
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
      <span className="sr-only" role="status">
        {copied && "Link copied to clipboard."}
      </span>
    </Modal>
  );
}
