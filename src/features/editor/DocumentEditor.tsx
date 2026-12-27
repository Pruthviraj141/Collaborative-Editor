import Modal from "../workspace/Modal";
import { useDropdown } from "../../lib/useDropdown";
import * as Y from "yjs";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Session } from "@supabase/supabase-js";
import {
  ArrowLeft,
  Bold,
  Check,
  CheckSquare,
  ChevronDown,
  Code,
  Columns3,
  Copy,
  FileDown,
  Focus,
  Heading1,
  Heading2,
  Heading3,
  History as HistoryIcon,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  MoreHorizontal,
  Network,
  Quote,
  Rows3,
  Share2,
  Sparkles,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  Underline as UnderlineIcon,
  X
} from "lucide-react";
import {
  EditorContent,
  Node,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  useEditor,
  useEditorState,
  type NodeViewProps
} from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import { StarterKit } from "@tiptap/starter-kit";
import { Collaboration } from "@tiptap/extension-collaboration";
import { CollaborationCaret } from "@tiptap/extension-collaboration-caret";
import { TableKit } from "@tiptap/extension-table";
import { TaskList } from "@tiptap/extension-task-list";
import { TaskItem } from "@tiptap/extension-task-item";
import { errorMessage, readDocumentAsset, type Api, type DocumentAccess } from "../../lib/api";
import { downloadFile, exportFilename } from "../../lib/download";
import { randomId, setDiagramTitle } from "../../../shared/diagrams";
import type { Graph } from "../../../shared/graph";
import { appendGraph, useDiagramTitle, useGraph } from "../diagrams/model";
import { styleGeneratedGraph } from "../diagrams/generatedStyle";
import Preview from "../diagrams/Preview";
import History from "./History";
import ShareModal from "./ShareModal";
import DocumentTitle from "./DocumentTitle";
import WorkspaceStatus, { ProgressMark } from "../workspace/WorkspaceStatus";
import { connectRoom } from "./room";

const DiagramEditor = lazy(() => import("../diagrams/DiagramEditor"));
const Voice = lazy(() => import("../voice/Voice"));
type Room = ReturnType<typeof connectRoom>;

const USER_COLORS = [
  "#0f766e",
  "#0369a1",
  "#7c3aed",
  "#b45309",
  "#be123c",
  "#15803d",
  "#4338ca"
];

function userIdentityFromSession(session: Session, guestName?: string) {
  const meta = session.user.user_metadata ?? {};
  const rawName =
    typeof meta.display_name === "string"
      ? meta.display_name
      : typeof meta.username === "string"
        ? meta.username
        : session.user.email?.split("@")[0] ?? "Collaborator";
  const hash = [...session.user.id].reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const color =
    typeof meta.color === "string" ? meta.color : USER_COLORS[hash % USER_COLORS.length]!;
  return { name: guestName || rawName.slice(0, 28), color };
}

function DiagramBlock({ node, extension, editor }: NodeViewProps) {
  const id = String(node.attrs.diagramId);
  const doc = extension.options.room.doc as Room["doc"];
  const value = useGraph(doc, id);
  const title = useDiagramTitle(doc, id);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (!editing) setDraft(title);
  }, [editing, title]);

  const commitTitle = () => {
    if (!cancelledRef.current && editor.isEditable) {
      setDiagramTitle(doc, id, draft);
    }
    cancelledRef.current = false;
    setEditing(false);
  };

  return (
    <NodeViewWrapper className="diagram-block" contentEditable={false}>
      <div className="diagram-block-top">
        <span className="diagram-block-heading">
          <Network size={15} />
          {editing && editor.isEditable ? (
            <input
              type="text"
              className="diagram-block-title-input"
              aria-label="Diagram title"
              value={draft}
              maxLength={120}
              autoFocus
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.blur();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  cancelledRef.current = true;
                  setDraft(title);
                  setEditing(false);
                }
              }}
            />
          ) : (
            <button
              type="button"
              className="diagram-block-title-btn"
              disabled={!editor.isEditable}
              title={editor.isEditable ? "Click to rename diagram" : title}
              onClick={() => {
                cancelledRef.current = false;
                setDraft(title);
                setEditing(true);
              }}
            >
              {title}
            </button>
          )}
          {value.nodes.length > 0 && (
            <small className="diagram-block-meta">
              {value.nodes.length} {value.nodes.length === 1 ? "shape" : "shapes"}
              {value.edges.length > 0 ? ` · ${value.edges.length} links` : ""}
            </small>
          )}
        </span>
        <button type="button" onClick={() => extension.options.open(id)}>
          {editor.isEditable ? "Edit diagram" : "Open diagram"}
        </button>
      </div>
      {value.nodes.length ? (
        <div
          className="diagram-block-preview"
          role="button"
          tabIndex={0}
          aria-label="Open diagram editor"
          onClick={() => extension.options.open(id)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              extension.options.open(id);
            }
          }}
        >
          <Preview value={value} sequence={id} />
        </div>
      ) : (
        <button
          type="button"
          className="blank-graph"
          onClick={() => extension.options.open(id)}
        >
          <Network size={18} />
          <span>{editor.isEditable ? "Click to open drawing canvas" : "Empty diagram"}</span>
        </button>
      )}
    </NodeViewWrapper>
  );
}

function AssetBlock({ node, extension }: NodeViewProps) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    void fetch(`/api/documents/${extension.options.id}/assets/${node.attrs.assetId}`, {
      headers: { Authorization: `Bearer ${extension.options.token()}` },
      signal: controller.signal
    })
      .then((response) => {
        if (!response.ok) throw Error();
        return response.blob();
      })
      .then((blob) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [node.attrs.assetId, extension]);
  return (
    <NodeViewWrapper contentEditable={false} className="asset-block">
      {url ? (
        <img src={url} alt={String(node.attrs.alt)} />
      ) : (
        <p>{failed ? "Image unavailable" : "Loading image…"}</p>
      )}
    </NodeViewWrapper>
  );
}

const diagramNode = Node.create({
  name: "diagram",
  group: "block",
  atom: true,
  addAttributes: () => ({ diagramId: { default: null } }),
  parseHTML: () => [
    {
      tag: "div[data-diagram-id]",
      getAttrs: (node) => ({ diagramId: node.getAttribute("data-diagram-id") })
    }
  ],
  renderHTML: ({ node }) => ["div", { "data-diagram-id": node.attrs.diagramId }],
  addNodeView: () => ReactNodeViewRenderer(DiagramBlock)
});

const assetNode = Node.create({
  name: "assetImage",
  group: "block",
  atom: true,
  addAttributes: () => ({ assetId: { default: null }, alt: { default: "Document image" } }),
  parseHTML: () => [
    {
      tag: "div[data-asset-id]",
      getAttrs: (node) => ({
        assetId: node.getAttribute("data-asset-id"),
        alt: node.getAttribute("aria-label")
      })
    }
  ],
  renderHTML: ({ node }) => [
    "div",
    { "data-asset-id": node.attrs.assetId, "aria-label": node.attrs.alt }
  ],
  addNodeView: () => ReactNodeViewRenderer(AssetBlock)
});

export default function DocumentEditor({
  api,
  id,
  session,
  go,
  guestName,
  onTitleChange
}: {
  api: Api;
  id: string;
  session: Session;
  go: (path: string) => void;
  guestName?: string;
  onTitleChange: (id: string, title: string) => void;
}) {
  const [grant, setGrant] = useState<DocumentAccess>();
  const [room, setRoom] = useState<Room>();
  const [status, setStatus] = useState("Connecting to collaborators…");
  const [ready, setReady] = useState(false);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState("");
  const token = useRef(session.access_token);
  const apiRef = useRef(api);
  const titleRevision = useRef(0);
  const accessRequest = useRef(0);
  useEffect(() => {
    token.current = session.access_token;
    apiRef.current = api;
  }, [api, session.access_token]);

  const userId = session.user.id;
  const mountedAccess = useRef<DocumentAccess>(null);
  const openingAccess = useRef<{ id: string; userId: string; result: Promise<DocumentAccess> }>(null);
  const recheckAccess = useCallback(() => {
    const revision = titleRevision.current;
    const request = ++accessRequest.current;
    void apiRef
      .current<DocumentAccess>(`/${id}`)
      .then((next) => {
        if (request !== accessRequest.current) return;
        const initial = mountedAccess.current;
        const needsReopen = initial && (
          initial.document.content_epoch !== next.document.content_epoch ||
          ((initial.role === "viewer" || initial.document.archived_at) &&
            next.role !== "viewer" && !next.document.archived_at)
        );
        setGrant((current) =>
          current && revision !== titleRevision.current
            ? { ...next, document: { ...next.document, title: current.document.title } }
            : next
        );
        setDenied(Boolean(needsReopen));
      })
      .catch(() => {
        if (request === accessRequest.current) setDenied(true);
      });
  }, [id]);

  useEffect(() => {
    let active = true;
    let connection: Room | undefined;
    if (openingAccess.current?.id !== id || openingAccess.current.userId !== userId) {
      openingAccess.current = { id, userId, result: apiRef.current<DocumentAccess>(`/${id}`) };
    }
    const opening = openingAccess.current;
    void opening.result
      .then((access) => {
        if (!active) return;
        mountedAccess.current = access;
        setGrant(access);
        connection = connectRoom({
          id,
          epoch: access.document.content_epoch,
          userId,
          readOnly: access.role === "viewer" || Boolean(access.document.archived_at),
          token: () => token.current,
          status: setStatus,
          ready: () => setReady(true),
          denied: () => {
            accessRequest.current++;
            setDenied(true);
          },
          onSyncCheck: () => {
            if (active) recheckAccess();
          }
        });
        setRoom(connection);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (openingAccess.current === opening) openingAccess.current = null;
      });
    return () => {
      active = false;
      accessRequest.current++;
      connection?.destroy();
    };
  }, [id, userId, recheckAccess]);

  async function saveTitle(title: string) {
    await api(`/${id}`, "PATCH", { title });
    titleRevision.current += 1;
    setGrant((current) => current && { ...current, document: { ...current.document, title } });
    onTitleChange(id, title);
  }

  if (grant && room && ready) {
    return (
      <WritingRoom
        {...{ id, session, api, go, status, room, grant, denied, token, guestName, saveTitle }}
      />
    );
  }

  if (error || denied) {
    return (
      <WorkspaceStatus
        heading="Document unavailable"
        message={error || "Your access to this document has changed."}
      >
        <div className="status-actions">
          <button type="button" onClick={() => go("/")}>Back to WriterFlow</button>
          <button type="button" className="primary" onClick={() => location.reload()}>Try again</button>
        </div>
      </WorkspaceStatus>
    );
  }

  return (
    <WorkspaceStatus message={grant ? status : "Opening document…"}>
      <button type="button" onClick={() => go("/")}>Back to WriterFlow</button>
    </WorkspaceStatus>
  );
}

type SlashItem = {
  id: string;
  label: string;
  hint: string;
  keywords: string;
  icon: typeof Heading1;
  run: () => void;
};

function WritingRoom({
  id,
  session,
  api,
  go,
  status,
  room,
  grant,
  denied,
  token,
  guestName,
  saveTitle
}: {
  id: string;
  session: Session;
  api: Api;
  go: (path: string) => void;
  status: string;
  room: Room;
  grant: DocumentAccess;
  denied: boolean;
  token: { current: string };
  guestName?: string;
  saveTitle: (title: string) => Promise<void>;
}) {
  const editable = grant.role !== "viewer" && !grant.document.archived_at && !denied;
  const isGuest = Boolean(grant.isGuest || session.user.user_metadata?.is_guest);
  const identity = useMemo(() => userIdentityFromSession(session, guestName), [session, guestName]);

  const [canvas, setCanvas] = useState<string | null>(null);
  const [modal, setModal] = useState<"" | "share" | "history" | "ai" | "delete">("");
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsMenu = useDropdown(actionsOpen, useCallback(() => setActionsOpen(false), []));
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceHost] = useState(() => {
    const host = document.createElement("div");
    host.className = "voice-dock";
    return host;
  });
  const mountVoice = useCallback((slot: HTMLDivElement | null) => {
    if (slot) slot.appendChild(voiceHost);
  }, [voiceHost]);
  const [focus, setFocus] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(""), 3500);
    return () => clearTimeout(timer);
  }, [feedback]);
  const [slashState, setSlashState] = useState<{
    open: boolean;
    x: number;
    y: number;
    query: string;
    from: number;
    selectedIndex: number;
  }>({ open: false, x: 0, y: 0, query: "", from: 0, selectedIndex: 0 });

  const fileRef = useRef<HTMLInputElement>(null);
  const scrollBeforeCanvasRef = useRef(0);
  const openCanvasRef = useRef<(diagramId: string) => void>(() => undefined);
  const slashRef = useRef(slashState);
  slashRef.current = slashState;

  const report = (err: unknown) => setError(errorMessage(err));

  const editor = useEditor(
    {
      immediatelyRender: false,
      editable,
      extensions: [
        StarterKit.configure({
          undoRedo: false,
          link: { openOnClick: false, defaultProtocol: "https" }
        }),
        TableKit,
        TaskList,
        TaskItem.configure({ nested: true }),
        Collaboration.configure({ document: room.doc }),
        CollaborationCaret.configure({
          provider: room.provider,
          user: identity
        }),
        diagramNode.configure({
          room,
          open: (diagramId: string) => openCanvasRef.current(diagramId)
        }),
        assetNode.configure({ id, token: () => token.current })
      ],
      editorProps: {
        attributes: { "aria-label": "Document body", class: "writing-body" },
        handleKeyDown: (view, event) => {
          const cur = slashRef.current;
          if (cur.open) {
            if (event.key === "Escape") {
              event.preventDefault();
              setSlashState((s) => ({ ...s, open: false }));
              return true;
            }
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setSlashState((s) => ({ ...s, selectedIndex: s.selectedIndex + 1 }));
              return true;
            }
            if (event.key === "ArrowUp") {
              event.preventDefault();
              setSlashState((s) => ({
                ...s,
                selectedIndex: Math.max(0, s.selectedIndex - 1)
              }));
              return true;
            }
            if (event.key === "Enter") {
              event.preventDefault();
              window.dispatchEvent(new CustomEvent("writerflow-slash-enter"));
              return true;
            }
          }

          if (
            event.key === "/" &&
            view.editable &&
            !event.metaKey &&
            !event.ctrlKey &&
            !event.altKey
          ) {
            const { $from } = view.state.selection;
            const parent = $from.parent;
            if (parent.type.name === "paragraph") {
              const textBefore = parent.textBetween(0, $from.parentOffset);
              if (textBefore === "" || /\s$/.test(textBefore)) {
                const coords = view.coordsAtPos($from.pos);
                setSlashState({
                  open: true,
                  x: Math.max(16, Math.min(window.innerWidth - 280, coords.left)),
                  y: Math.min(window.innerHeight - 320, coords.bottom + 6),
                  query: "",
                  from: $from.pos,
                  selectedIndex: 0
                });
              }
            }
          }
          return false;
        }
      }
    },
    [room]
  );

  useEffect(() => {
    editor?.setEditable(editable);
  }, [editor, editable]);

  const openDiagram = useCallback(
    (diagramId: string) => {
      scrollBeforeCanvasRef.current = window.scrollY;
      setCanvas(diagramId);
    },
    []
  );
  openCanvasRef.current = openDiagram;

  const closeDiagram = useCallback(() => {
    setCanvas(null);
    requestAnimationFrame(() => {
      window.scrollTo(0, scrollBeforeCanvasRef.current);
      editor?.commands.focus();
    });
  }, [editor]);

  // Track slash query as user types after '/'
  useEffect(() => {
    if (!editor || !slashState.open) return;
    const onUpdate = () => {
      const pos = editor.state.selection.from;
      if (pos < slashState.from + 1) {
        setSlashState((s) => ({ ...s, open: false }));
        return;
      }
      const typed = editor.state.doc.textBetween(slashState.from, pos);
      if (!typed.startsWith("/") || /\s/.test(typed.slice(1))) {
        setSlashState((s) => ({ ...s, open: false }));
        return;
      }
      setSlashState((s) => ({ ...s, query: typed.slice(1), selectedIndex: 0 }));
    };
    editor.on("update", onUpdate);
    editor.on("selectionUpdate", onUpdate);
    return () => {
      editor.off("update", onUpdate);
      editor.off("selectionUpdate", onUpdate);
    };
  }, [editor, slashState.open, slashState.from]);

  const [people, setPeople] = useState<{ id: number; name: string; color: string }[]>([]);
  useEffect(() => {
    const awareness = room.provider.awareness;
    if (!awareness) return;
    const refresh = () =>
      setPeople(
        [...awareness.getStates()].flatMap(([clientId, state]) => {
          const name = state.user?.name;
          const color = state.user?.color ?? "#0f766e";
          return typeof name === "string"
            ? [{ id: clientId, name: name.slice(0, 48), color }]
            : [];
        })
      );
    awareness.on("change", refresh);
    refresh();
    return () => {
      awareness.off("change", refresh);
    };
  }, [room]);

  const rawEditorState = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      blockType: e?.isActive("heading", { level: 1 })
        ? "1"
        : e?.isActive("heading", { level: 2 })
          ? "2"
          : e?.isActive("heading", { level: 3 })
            ? "3"
            : "paragraph",
      bold: e?.isActive("bold") ?? false,
      italic: e?.isActive("italic") ?? false,
      underline: e?.isActive("underline") ?? false,
      strike: e?.isActive("strike") ?? false,
      code: e?.isActive("code") ?? false,
      bulletList: e?.isActive("bulletList") ?? false,
      orderedList: e?.isActive("orderedList") ?? false,
      taskList: e?.isActive("taskList") ?? false,
      blockquote: e?.isActive("blockquote") ?? false,
      codeBlock: e?.isActive("codeBlock") ?? false,
      inTable: e?.isActive("table") ?? false,
      link: e?.isActive("link") ?? false
    })
  });
  const editorState = rawEditorState ?? {
    blockType: "paragraph",
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    code: false,
    bulletList: false,
    orderedList: false,
    taskList: false,
    blockquote: false,
    codeBlock: false,
    inTable: false,
    link: false
  };

  const insertDiagram = useCallback(
    (value?: Graph) => {
      if (!editor?.isEditable) return;
      const diagramId = randomId();
      if (value) appendGraph(room.doc, diagramId, styleGeneratedGraph(value));
      editor.chain().focus().insertContent({ type: "diagram", attrs: { diagramId } }).run();
      if (!value) openDiagram(diagramId);
    },
    [editor, openDiagram, room.doc]
  );

  const slashItems: SlashItem[] = useMemo(() => {
    if (!editor) return [];
    const clearSlashAndRun = (fn: () => void) => {
      const pos = editor.state.selection.from;
      if (slashState.open && pos >= slashState.from) {
        editor.chain().focus().deleteRange({ from: slashState.from, to: pos }).run();
      }
      setSlashState((s) => ({ ...s, open: false }));
      fn();
    };
    return [
      {
        id: "h1",
        label: "Heading 1",
        hint: "Large section title",
        keywords: "heading title h1",
        icon: Heading1,
        run: () => clearSlashAndRun(() => editor.chain().focus().toggleHeading({ level: 1 }).run())
      },
      {
        id: "h2",
        label: "Heading 2",
        hint: "Medium section heading",
        keywords: "heading subtitle h2",
        icon: Heading2,
        run: () => clearSlashAndRun(() => editor.chain().focus().toggleHeading({ level: 2 }).run())
      },
      {
        id: "h3",
        label: "Heading 3",
        hint: "Sub-section heading",
        keywords: "heading h3",
        icon: Heading3,
        run: () => clearSlashAndRun(() => editor.chain().focus().toggleHeading({ level: 3 }).run())
      },
      {
        id: "bullet",
        label: "Bullet list",
        hint: "Simple unordered list",
        keywords: "bullet list ul",
        icon: List,
        run: () => clearSlashAndRun(() => editor.chain().focus().toggleBulletList().run())
      },
      {
        id: "ordered",
        label: "Numbered list",
        hint: "Ordered steps",
        keywords: "numbered ordered list ol",
        icon: ListOrdered,
        run: () => clearSlashAndRun(() => editor.chain().focus().toggleOrderedList().run())
      },
      {
        id: "tasks",
        label: "Task checklist",
        hint: "Track action items",
        keywords: "task todo check checklist",
        icon: CheckSquare,
        run: () => clearSlashAndRun(() => editor.chain().focus().toggleTaskList().run())
      },
      {
        id: "code",
        label: "Code block",
        hint: "Monospace code snippet",
        keywords: "code block pre",
        icon: Code,
        run: () => clearSlashAndRun(() => editor.chain().focus().toggleCodeBlock().run())
      },
      {
        id: "quote",
        label: "Quote",
        hint: "Highlighted callout quote",
        keywords: "quote blockquote",
        icon: Quote,
        run: () => clearSlashAndRun(() => editor.chain().focus().toggleBlockquote().run())
      },
      {
        id: "table",
        label: "Table",
        hint: "3 × 3 editable table",
        keywords: "table grid rows",
        icon: TableIcon,
        run: () =>
          clearSlashAndRun(() =>
            editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
          )
      },
      {
        id: "divider",
        label: "Divider",
        hint: "Horizontal rule",
        keywords: "divider line hr separator",
        icon: Minus,
        run: () => clearSlashAndRun(() => editor.chain().focus().setHorizontalRule().run())
      },
      {
        id: "diagram",
        label: "Diagram",
        hint: "Open interactive canvas",
        keywords: "diagram draw architecture flowchart",
        icon: Network,
        run: () => clearSlashAndRun(() => insertDiagram())
      },
      {
        id: "ai",
        label: "AI Diagram",
        hint: "Generate from description",
        keywords: "ai generate diagram prompt",
        icon: Sparkles,
        run: () => clearSlashAndRun(() => setModal("ai"))
      },
      {
        id: "image",
        label: "Upload image",
        hint: "PNG, JPEG, WebP or GIF",
        keywords: "image photo upload",
        icon: ImagePlus,
        run: () => clearSlashAndRun(() => fileRef.current?.click())
      }
    ];
  }, [editor, insertDiagram, slashState.from, slashState.open]);

  const filteredSlash = useMemo(() => {
    const q = slashState.query.trim().toLowerCase();
    if (!q) return slashItems;
    return slashItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.includes(q) ||
        item.hint.toLowerCase().includes(q)
    );
  }, [slashItems, slashState.query]);

  useEffect(() => {
    if (!slashState.open) return;
    const onSlashEnter = () => {
      const idx = Math.min(slashState.selectedIndex, Math.max(0, filteredSlash.length - 1));
      filteredSlash[idx]?.run();
    };
    window.addEventListener("writerflow-slash-enter", onSlashEnter);
    return () => window.removeEventListener("writerflow-slash-enter", onSlashEnter);
  }, [filteredSlash, slashState.open, slashState.selectedIndex]);

  // Global keyboard shortcuts (Focus mode, Insert diagram)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setFocus((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!editor) return <p className="loading">Preparing editor…</p>;

  async function uploadImage(image: File) {
    try {
      const response = await fetch(`/api/documents/${id}/assets`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token.current}`, "Content-Type": image.type },
        body: image
      });
      const result = (await response.json()) as { id: string; error?: string };
      if (!response.ok) throw Error(result.error);
      editor
        ?.chain()
        .focus()
        .insertContent({ type: "assetImage", attrs: { assetId: result.id, alt: image.name } })
        .run();
    } catch (err) {
      report(err);
    }
  }

  const runAction = async (work: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (err) {
      report(err);
    } finally {
      setBusy(false);
    }
  };

  const voiceSlot = editable && <div className="voice-dock" ref={mountVoice} />;
  const persistentVoice = editable && createPortal(
    <>
      {voiceActive ? (
        <Suspense fallback={<span className="voice-loading">Loading voice…</span>}>
          <Voice api={api} id={id} compact={Boolean(canvas)} autoJoin />
        </Suspense>
      ) : (
        <button
          type="button"
          className="voice-join-btn"
          onClick={() => setVoiceActive(true)}
        >
          Join voice
        </button>
      )}
    </>,
    voiceHost
  );

  return (
    <div className={`document-workspace ${focus ? "focus-mode" : ""}`}>
      <div className="document-bar">
        <div className="document-bar-left">
          {!isGuest && (
            <button type="button" className="doc-back-btn" onClick={() => go("/")}>
              <ArrowLeft size={16} /> Documents
            </button>
          )}
          {isGuest && (
            <span className="guest-pill" title={`Joined as ${identity.name}`}>
              <i style={{ background: identity.color }} />
              {identity.name} · {editable ? "Can edit" : "View only"}
            </span>
          )}
          <DocumentTitle title={grant.document.title} editable={editable} onSave={saveTitle} />
          <output
            className={`save-badge ${
              status === "Saved"
                ? "is-saved"
                : status.includes("failed") || denied
                  ? "is-error"
                  : ""
            }`}
            aria-live="polite"
          >
            {status === "Saved" && !denied && <Check size={13} />}
            {!denied && /^(Connecting|Reconnecting)/.test(status) && <ProgressMark />}
            {denied ? "Access changed" : status}
          </output>
        </div>

        <div className="document-actions">
          <div className="presence" aria-label="Collaborators">
            {people.slice(0, 6).map((person) => (
              <span
                key={person.id}
                title={person.name}
                style={{ borderColor: person.color, color: person.color }}
              >
                {person.name.slice(0, 2).toUpperCase()}
              </span>
            ))}
          </div>

          {!canvas && voiceSlot}

          {!isGuest && (
            <button
              type="button"
              className="doc-desktop-history-btn"
              onClick={() => setModal("history")}
            >
              <HistoryIcon size={15} /> History
            </button>
          )}

          {editable && (
            <button
              type="button"
              className="doc-mobile-diagram-btn"
              onClick={() => insertDiagram()}
            >
              <Network size={15} /> Diagram
            </button>
          )}

          {grant.role === "owner" && !denied && (
            <button type="button" className="primary-soft doc-share-btn" onClick={() => setModal("share")}>
              <Share2 size={15} /> Share
            </button>
          )}

          <button
            type="button"
            className="doc-focus-btn"
            aria-label="Toggle focus mode"
            aria-pressed={focus}
            title="Focus mode (Ctrl/Cmd+Shift+F)"
            onClick={() => setFocus(!focus)}
          >
            <Focus size={16} />
          </button>

          <div className="doc-more-wrap" {...actionsMenu}>
            <button
              type="button"
              className="doc-more-btn"
              aria-label="Document actions"
              aria-haspopup="menu"
              title="Document actions"
              aria-expanded={actionsOpen}
              onClick={() => setActionsOpen((v) => !v)}
            >
              <MoreHorizontal size={17} />
            </button>
            {actionsOpen && (
              <div className="doc-dropdown" role="menu">
                {!isGuest && (
                  <button
                    type="button"
                    role="menuitem"
                    className="doc-mobile-history-item"
                    onClick={() => {
                      setActionsOpen(false);
                      setModal("history");
                    }}
                  >
                    <HistoryIcon size={15} /> History
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  disabled={!editor || busy || denied}
                  onClick={() => {
                    if (!editor) return;
                    setActionsOpen(false);
                    const title = grant.document.title;
                    setExporting(true);
                    void runAction(async () => {
                      const { exportWord } = await import("./exportWord");
                      const file = await exportWord({
                        title,
                        html: editor.getHTML(),
                        doc: room.doc,
                        loadAsset: (assetId) => readDocumentAsset(id, assetId, token.current)
                      });
                      downloadFile(file, exportFilename(title, "docx"));
                      setFeedback("Word document downloaded.");
                    }).finally(() => setExporting(false));
                  }}
                >
                  <FileDown size={15} /> Export Word (.docx)
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setActionsOpen(false);
                    window.print();
                  }}
                >
                  <FileDown size={15} /> Print / Export PDF
                </button>
                {!isGuest && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={busy || status === "Saving…" || denied}
                    onClick={() => {
                      setActionsOpen(false);
                      void runAction(async () => {
                        const result = await api<{ id: string }>(`/${id}/duplicate`, "POST");
                        go(`/documents/${result.id}`);
                      });
                    }}
                  >
                    <Copy size={15} /> Duplicate document
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setActionsOpen(false);
                    const snapshot = new Blob([
                      new Uint8Array(Y.encodeStateAsUpdate(room.doc)).buffer
                    ]);
                    const url = URL.createObjectURL(snapshot);
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = "writerflow-recovery.yjs";
                    link.click();
                    setTimeout(() => URL.revokeObjectURL(url), 1200);
                  }}
                >
                  <FileDown size={15} /> Download recovery (.yjs)
                </button>
                {grant.role === "owner" && !denied && (
                  <>
                    <hr />
                    <button
                      type="button"
                      role="menuitem"
                      disabled={busy}
                      onClick={() => {
                        setActionsOpen(false);
                        void runAction(async () => {
                          await api(`/${id}`, "PATCH", {
                            archived_at: grant.document.archived_at
                              ? null
                              : new Date().toISOString()
                          });
                          go("/");
                        });
                      }}
                    >
                      {grant.document.archived_at ? "Unarchive document" : "Archive document"}
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="danger"
                      disabled={busy}
                      onClick={() => {
                        setActionsOpen(false);
                        setModal("delete");
                      }}
                    >
                      <Trash2 size={15} /> Delete document
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {focus && (
        <button
          type="button"
          className="focus-exit-pill"
          onClick={() => setFocus(false)}
        >
          Exit focus mode
        </button>
      )}

      <div aria-live="polite" className="editor-feedback">
        {(exporting || feedback) && <div className="editor-toast">{exporting ? "Preparing Word document…" : feedback}</div>}
      </div>

      {error && modal !== "ai" && modal !== "delete" && (
        <div className="notice editor-notice" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} aria-label="Dismiss error">
            <X size={14} />
          </button>
        </div>
      )}

      {editable && (
        <div className="format-bar" role="toolbar" aria-label="Text formatting">
          <div className="format-group">
            <select
              value={editorState.blockType}
              aria-label="Block format"
              onChange={(event) => {
                const command = editor.chain().focus();
                if (event.target.value === "paragraph") command.setParagraph().run();
                else command.toggleHeading({ level: Number(event.target.value) as 1 | 2 | 3 }).run();
              }}
            >
              <option value="paragraph">Paragraph</option>
              <option value="1">Heading 1</option>
              <option value="2">Heading 2</option>
              <option value="3">Heading 3</option>
            </select>
          </div>

          <span className="format-sep" aria-hidden="true" />

          <div className="format-group">
            <button
              type="button"
              aria-label="Bold"
              aria-pressed={editorState.bold}
              title="Bold (Ctrl/Cmd+B)"
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold size={16} />
            </button>
            <button
              type="button"
              aria-label="Italic"
              aria-pressed={editorState.italic}
              title="Italic (Ctrl/Cmd+I)"
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <Italic size={16} />
            </button>
            <button
              type="button"
              aria-label="Underline"
              aria-pressed={editorState.underline}
              title="Underline (Ctrl/Cmd+U)"
              onClick={() => editor.chain().focus().toggleUnderline().run()}
            >
              <UnderlineIcon size={16} />
            </button>
            <button
              type="button"
              aria-label="Strikethrough"
              aria-pressed={editorState.strike}
              title="Strikethrough"
              onClick={() => editor.chain().focus().toggleStrike().run()}
            >
              <Strikethrough size={16} />
            </button>
            <button
              type="button"
              aria-label="Inline code"
              aria-pressed={editorState.code}
              title="Inline code"
              onClick={() => editor.chain().focus().toggleCode().run()}
            >
              <Code size={16} />
            </button>
          </div>

          <span className="format-sep" aria-hidden="true" />

          <div className="format-group">
            <button
              type="button"
              aria-label="Bullet list"
              aria-pressed={editorState.bulletList}
              title="Bullet list"
              onClick={() => editor.chain().focus().toggleBulletList().run()}
            >
              <List size={16} />
            </button>
            <button
              type="button"
              aria-label="Numbered list"
              aria-pressed={editorState.orderedList}
              title="Numbered list"
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
            >
              <ListOrdered size={16} />
            </button>
            <button
              type="button"
              aria-label="Task list"
              aria-pressed={editorState.taskList}
              title="Task checklist"
              onClick={() => editor.chain().focus().toggleTaskList().run()}
            >
              <CheckSquare size={16} />
            </button>
            <button
              type="button"
              aria-label="Quote"
              aria-pressed={editorState.blockquote}
              title="Quote"
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
            >
              <Quote size={16} />
            </button>
            <button
              type="button"
              aria-label="Code block"
              aria-pressed={editorState.codeBlock}
              title="Code block"
              onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            >
              <ChevronDown size={12} style={{ display: "none" }} />
              <span className="code-block-glyph">{"{ }"}</span>
            </button>
          </div>

          <span className="format-sep" aria-hidden="true" />

          <div className="format-group">
            <button
              type="button"
              aria-label="Insert table"
              title="Insert 3×3 table"
              onClick={() =>
                editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
              }
            >
              <TableIcon size={16} />
            </button>
            <div className="format-popover-wrap">
              <button
                type="button"
                aria-label="Insert link"
                aria-pressed={editorState.link}
                title="Link"
                onClick={() => {
                  setLinkUrl(String(editor.getAttributes("link").href ?? ""));
                  setLinkOpen((v) => !v);
                }}
              >
                <Link2 size={16} />
              </button>
              {linkOpen && (
                <form
                  className="format-link-popover"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = linkUrl.trim();
                    if (!trimmed) {
                      editor.chain().focus().unsetLink().run();
                    } else if (/^https?:\/\//i.test(trimmed)) {
                      editor.chain().focus().setLink({ href: trimmed }).run();
                    }
                    setLinkOpen(false);
                  }}
                >
                  <input
                    type="url"
                    placeholder="https://example.com"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    autoFocus
                  />
                  <button type="submit" className="primary">
                    Apply
                  </button>
                  {editorState.link && (
                    <button
                      type="button"
                      onClick={() => {
                        editor.chain().focus().unsetLink().run();
                        setLinkOpen(false);
                      }}
                    >
                      Remove
                    </button>
                  )}
                </form>
              )}
            </div>
            <button
              type="button"
              aria-label="Upload image"
              title="Upload image"
              onClick={() => fileRef.current?.click()}
            >
              <ImagePlus size={16} />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              hidden
              onChange={(event) => {
                const image = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (image) void uploadImage(image);
              }}
            />
          </div>

          <span className="format-sep" aria-hidden="true" />

          <div className="format-group">
            <button
              type="button"
              className="format-pill-btn format-diagram-btn"
              onClick={() => insertDiagram()}
            >
              <Network size={15} /> Diagram
            </button>
            <button
              type="button"
              className="format-pill-btn"
              onClick={() => setModal("ai")}
            >
              <Sparkles size={15} /> Generate
            </button>
          </div>
        </div>
      )}

      {editable && editorState.inTable && (
        <div className="table-context-bar" role="toolbar" aria-label="Table controls">
          <span>Table:</span>
          <button type="button" onClick={() => editor.chain().focus().addRowAfter().run()}>
            <Rows3 size={13} /> +Row
          </button>
          <button type="button" onClick={() => editor.chain().focus().deleteRow().run()}>
            -Row
          </button>
          <button type="button" onClick={() => editor.chain().focus().addColumnAfter().run()}>
            <Columns3 size={13} /> +Col
          </button>
          <button type="button" onClick={() => editor.chain().focus().deleteColumn().run()}>
            -Col
          </button>
          <button
            type="button"
            className="danger"
            onClick={() => editor.chain().focus().deleteTable().run()}
          >
            Delete table
          </button>
        </div>
      )}

      <main className="paper">
        <h1 className="print-title">{grant.document.title}</h1>

        {editable && (
          <BubbleMenu editor={editor} className="selection-toolbar">
            <button
              type="button"
              aria-label="Bold selection"
              aria-pressed={editorState.bold}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold size={14} />
            </button>
            <button
              type="button"
              aria-label="Italic selection"
              aria-pressed={editorState.italic}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <Italic size={14} />
            </button>
            <button
              type="button"
              aria-label="Underline selection"
              aria-pressed={editorState.underline}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
            >
              <UnderlineIcon size={14} />
            </button>
            <button
              type="button"
              aria-label="Strikethrough selection"
              aria-pressed={editorState.strike}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => editor.chain().focus().toggleStrike().run()}
            >
              <Strikethrough size={14} />
            </button>
            <button
              type="button"
              aria-label="Inline code selection"
              aria-pressed={editorState.code}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => editor.chain().focus().toggleCode().run()}
            >
              <Code size={14} />
            </button>
          </BubbleMenu>
        )}

        <EditorContent editor={editor} />

        {editable && (
          <div className="paper-footer">
            <span className="slash-tip">Type / for commands</span>
          </div>
        )}
      </main>

      {slashState.open && editable && (
        <div
          className="slash-menu-floating"
          style={{ left: slashState.x, top: slashState.y }}
          role="listbox"
          aria-label="Insert block command"
        >
          {!filteredSlash.length ? (
            <div className="slash-empty">No matching blocks</div>
          ) : (
            filteredSlash.map((item, idx) => {
              const Icon = item.icon;
              const selected =
                idx === Math.min(slashState.selectedIndex, filteredSlash.length - 1);
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={selected ? "is-selected" : ""}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={item.run}
                >
                  <span className="slash-item-icon">
                    <Icon size={15} />
                  </span>
                  <span className="slash-item-copy">
                    <strong>{item.label}</strong>
                    <small>{item.hint}</small>
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}

      {modal === "share" && grant.role === "owner" && (
        <ShareModal api={api} id={id} onClose={() => setModal("")} />
      )}

      {modal === "history" && !isGuest && (
        <Modal label="Version history" className="history-modal" onClose={() => setModal("")}>
          <div className="modal-head">
            <h2>Version history</h2>
            <button type="button" className="icon-btn" aria-label="Close history" onClick={() => setModal("")}>
              <X size={17} />
            </button>
          </div>
          <History id={id} api={api} token={token.current} editable={editable} owner={grant.role === "owner"} status={status} />
        </Modal>
      )}

      {modal === "delete" && grant.role === "owner" && (
        <Modal label="Delete document" className="confirm-modal" onClose={() => { if (!busy) setModal(""); }}>
          <h2>Delete this document?</h2>
          <p>Everyone with access will lose access to this document.</p>
          {error && <p role="alert">{error}</p>}
          <div className="modal-actions">
            <button type="button" autoFocus disabled={busy} onClick={() => setModal("")}>Cancel</button>
            <button type="button" className="danger" disabled={busy} onClick={() => void runAction(async () => {
              await api(`/${id}`, "DELETE");
              go("/");
            })}>{busy ? "Deleting…" : "Delete document"}</button>
          </div>
        </Modal>
      )}

      {modal === "ai" && editable && (
        <Modal label="Generate diagram with AI" className="ai-modal" onClose={() => { if (!busy) setModal(""); }}>
          <form className="editor-dialog-form" onSubmit={(event) => {
            event.preventDefault();
            const prompt = String(new FormData(event.currentTarget).get("prompt"));
            void runAction(async () => {
              insertDiagram(await api<Graph>(`/${id}/ai`, "POST", { prompt }));
              setModal("");
            });
          }}>
            <div className="modal-head">
              <h2><Sparkles size={17} /> Generate diagram</h2>
              <button type="button" className="icon-btn" aria-label="Close diagram generator" disabled={busy} onClick={() => setModal("")}>
                <X size={17} />
              </button>
            </div>
            <label>
              Describe the architecture or workflow
              <textarea name="prompt" rows={4} minLength={2} maxLength={2000} placeholder="e.g. Login flow with a cache and database" required autoFocus />
            </label>
            {error && <p role="alert">{error}</p>}
            <div className="modal-actions">
              <button type="button" disabled={busy} onClick={() => setModal("")}>Cancel</button>
              <button type="submit" className="primary" disabled={busy}>
                {busy ? "Generating…" : error ? "Retry generation" : "Generate diagram"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {persistentVoice}
      {canvas && (
        <Suspense fallback={<p className="loading">Opening diagram…</p>}>
          <DiagramEditor
            doc={room.doc}
            id={canvas}
            editable={editable}
            documentId={id}
            getToken={() => token.current}
            awareness={room.provider.awareness}
            voiceSlot={voiceSlot}
            close={closeDiagram}
          />
        </Suspense>
      )}
    </div>
  );
}
