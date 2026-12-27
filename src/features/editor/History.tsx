import { LoadingLines } from "../workspace/WorkspaceStatus";
import { useCallback, useEffect, useState } from "react";
import { Doc, XmlElement, XmlText, applyUpdate } from "yjs";
import { errorMessage, type Api } from "../../lib/api";
import { readGraph } from "../diagrams/model";
import Preview from "../diagrams/Preview";

type Version = { id: string; label: string; created_at: string };
function PreviewVersion({ snapshot }: { snapshot: Doc }) {
  return (
    <article className="history-preview" aria-label="Checkpoint preview">
      {snapshot
        .getXmlFragment("default")
        .toArray()
        .map((node, index) => {
          if (!(node instanceof XmlElement)) return null;
          const diagramId = node.getAttribute("diagramId");
          if (node.nodeName === "diagram" && typeof diagramId === "string")
            return (
              <Preview
                key={index}
                value={readGraph(snapshot, diagramId)}
                sequence={`history-${index}`}
              />
            );
          const text = (element: XmlElement | XmlText): string =>
            element instanceof XmlText
              ? element
                  .toDelta()
                  .map((part: { insert: unknown }) => String(part.insert))
                  .join("")
              : element
                  .toArray()
                  .map((child) =>
                    child instanceof XmlText || child instanceof XmlElement ? text(child) : ""
                  )
                  .join(" ");
          return <p key={index}>{text(node) || (node.nodeName === "assetImage" ? "Image" : "")}</p>;
        })}
    </article>
  );
}

export default function History({
  id,
  api,
  token,
  editable,
  owner,
  status
}: {
  id: string;
  api: Api;
  token: string;
  editable: boolean;
  owner: boolean;
  status: string;
}) {
  const [versions, setVersions] = useState<Version[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<Doc | null>(null);
  const path = `/${id}/versions`;
  const load = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    setMessage("");
    try {
      const result = await api<{ versions: Version[] }>(path);
      setVersions(result.versions);
    } catch (error) {
      setLoadFailed(true);
      setMessage(errorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [api, path]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => () => preview?.destroy(), [preview]);
  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await fn();
    } catch (error) {
      setMessage(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {editable && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const label = new FormData(event.currentTarget).get("label");
            void action(async () => {
              await api(path, "POST", { label });
              await load();
            });
          }}
        >
          <label>
            Checkpoint name
            <input name="label" required maxLength={100} />
          </label>
          <button className="primary" disabled={busy || status !== "Saved"}>
            Create checkpoint
          </button>
        </form>
      )}
      {loading && <LoadingLines label="Loading checkpoints…" count={2} />}
      {loadFailed && <button type="button" onClick={() => void load()}>Retry loading checkpoints</button>}
      {!loading && !loadFailed && !versions.length && (
        <p>{editable ? "Create a checkpoint to keep a version you can come back to." : "There are no checkpoints for this document yet."}</p>
      )}
      <ul>
        {versions.map((version) => (
          <li className="member-row" key={version.id}>
            <span>
              {version.label} · {new Date(version.created_at).toLocaleString()}
            </span>
            <button
              disabled={busy}
              onClick={() =>
                void action(async () => {
                  const response = await fetch(`/api/documents${path}/${version.id}`, {
                    headers: { Authorization: `Bearer ${token}` }
                  });
                  if (!response.ok) throw Error("Checkpoint unavailable.");
                  const snapshot = new Doc();
                  try {
                    applyUpdate(snapshot, new Uint8Array(await response.arrayBuffer()));
                  } catch {
                    snapshot.destroy();
                    throw Error("Could not read checkpoint.");
                  }
                  setPreview(snapshot);
                })
              }
            >
              Preview
            </button>
            {owner && editable && (
              <button
                disabled={busy || status !== "Saved"}
                onClick={() => {
                  if (
                    window.confirm(
                      "Restore this checkpoint? The current saved document will be kept in history."
                    )
                  )
                    void action(async () => {
                      await api(`${path}/${version.id}/restore`, "POST");
                      location.reload();
                    });
                }}
              >
                Restore
              </button>
            )}
          </li>
        ))}
      </ul>
      {preview && <PreviewVersion snapshot={preview} />}
      {message && <p role="alert">{message}</p>}
    </>
  );
}
