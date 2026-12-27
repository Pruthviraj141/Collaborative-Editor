import {
  ArrowRight,
  ChevronUp,
  Circle,
  Cloud,
  Database,
  Diamond,
  Frame,
  Globe,
  Hand,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Lock,
  Minus,
  MousePointer2,
  Pencil,
  RectangleHorizontal,
  Search,
  Server,
  Sparkles,
  Square,
  Triangle,
  Type,
  User
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { memo, useEffect, useMemo, useState } from "react";
import type { ShapeKind } from "../../../shared/graph";
import { BrandIconGlyph } from "./BrandIcon";
import type { ArchitectureIcon, IconCategory } from "./iconCatalog";
import { EDGE_COLORS } from "./geometry";

export type PencilStyle = "solid" | "dashed" | "dotted";
export type PencilSettings = {
  color: string;
  thickness: number;
  style: PencilStyle;
  smart: boolean;
};
export type DiagramTool =
  | "hand"
  | "select"
  | "arrow"
  | "pencil"
  | Exclude<ShapeKind, "freehand">;

type ToolDef = {
  tool: DiagramTool;
  label: string;
  shortcut: string;
  icon: LucideIcon;
  draggableShape?: ShapeKind;
  separatorBefore?: boolean;
};

const PRIMARY_TOOLS: readonly ToolDef[] = [
  { tool: "hand", label: "Hand (pan)", shortcut: "Shift", icon: Hand },
  { tool: "select", label: "Select", shortcut: "V", icon: MousePointer2, separatorBefore: true },
  { tool: "rectangle", label: "Rectangle", shortcut: "R", icon: Square, draggableShape: "rectangle" },
  {
    tool: "rounded",
    label: "Rounded rectangle",
    shortcut: "U",
    icon: RectangleHorizontal,
    draggableShape: "rounded"
  },
  { tool: "ellipse", label: "Ellipse", shortcut: "O", icon: Circle, draggableShape: "ellipse" },
  { tool: "diamond", label: "Diamond", shortcut: "D", icon: Diamond, draggableShape: "diamond" },
  { tool: "arrow", label: "Connector arrow", shortcut: "A", icon: ArrowRight, separatorBefore: true },
  { tool: "line", label: "Line", shortcut: "L", icon: Minus, draggableShape: "line" },
  { tool: "pencil", label: "Freehand draw", shortcut: "P", icon: Pencil },
  { tool: "text", label: "Text", shortcut: "T", icon: Type, draggableShape: "text", separatorBefore: true },
  { tool: "frame", label: "Frame", shortcut: "F", icon: Frame, draggableShape: "frame" },
  { tool: "image", label: "Image", shortcut: "I", icon: ImageIcon, draggableShape: "image" }
];

const ARCH_SHAPES: readonly {
  shape: Exclude<ShapeKind, "freehand">;
  label: string;
  icon: LucideIcon;
}[] = [
  { shape: "triangle", label: "Triangle", icon: Triangle },
  { shape: "service", label: "Service", icon: Server },
  { shape: "database", label: "Database", icon: Database },
  { shape: "cloud", label: "Cloud", icon: Cloud },
  { shape: "api", label: "API Gateway", icon: Globe },
  { shape: "queue", label: "Queue", icon: Layers },
  { shape: "cache", label: "Cache", icon: HardDrive },
  { shape: "user", label: "Client / User", icon: User },
  { shape: "lock", label: "Auth / Lock", icon: Lock }
];

export const TOOL_SHORTCUTS: ReadonlyMap<string, DiagramTool> = new Map(
  PRIMARY_TOOLS.map((item) => [
    item.tool === "hand" ? "shift" : item.shortcut.toLowerCase(),
    item.tool
  ])
);

export const DiagramToolbar = memo(function DiagramToolbar({
  activeTool,
  onSelectTool,
  onInsertBrandIcon,
  pencilSettings,
  onPencilSettingsChange
}: {
  activeTool: DiagramTool;
  onSelectTool: (tool: DiagramTool) => void;
  onInsertBrandIcon?: (icon: { slug: string; name: string }) => void;
  pencilSettings: PencilSettings;
  onPencilSettingsChange: (next: PencilSettings) => void;
}) {
  const [archOpen, setArchOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [iconQuery, setIconQuery] = useState("");
  const [iconCategory, setIconCategory] = useState<IconCategory | "All">("All");
  const [catalog, setCatalog] = useState<{
    icons: readonly ArchitectureIcon[];
    categories: readonly IconCategory[];
  } | null>(null);
  const isArchActive = ARCH_SHAPES.some((item) => item.shape === activeTool);

  useEffect(() => {
    if (!archOpen || catalog) return;
    let active = true;
    void import("./iconCatalog").then((mod) => {
      if (active) {
        setCatalog({
          icons: mod.ARCHITECTURE_ICONS,
          categories: mod.ICON_CATEGORIES
        });
      }
    });
    return () => {
      active = false;
    };
  }, [archOpen, catalog]);

  const filteredIcons = useMemo(() => {
    if (!catalog) return [];
    const q = iconQuery.trim().toLowerCase();
    return catalog.icons.filter((icon) => {
      if (iconCategory !== "All" && icon.category !== iconCategory) return false;
      if (!q) return true;
      return (
        icon.name.toLowerCase().includes(q) ||
        icon.slug.includes(q) ||
        icon.keywords.includes(q) ||
        icon.category.toLowerCase().includes(q)
      );
    });
  }, [catalog, iconCategory, iconQuery]);

  return (
    <div className="diagram-toolbar-anchor">
      {activeTool === "pencil" && (
        <div className="diagram-pencil-popover" role="group" aria-label="Pen mode and stroke options">
          <div className="diagram-segmented" role="group" aria-label="Pen mode">
            <button
              type="button"
              aria-pressed={!pencilSettings.smart}
              onClick={() => onPencilSettingsChange({ ...pencilSettings, smart: false })}
            >
              Normal
            </button>
            <button
              type="button"
              aria-pressed={pencilSettings.smart}
              onClick={() => onPencilSettingsChange({ ...pencilSettings, smart: true })}
            >
              <Sparkles size={12} /> Smart
            </button>
          </div>
          {pencilSettings.smart && (
            <span className="diagram-popover-hint">Converts shapes & writing after a pause</span>
          )}
          <div className="diagram-swatch-row">
            {EDGE_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                className={`diagram-color-dot ${pencilSettings.color === color ? "is-active" : ""}`}
                style={{ background: color }}
                aria-label={`Stroke color ${color}`}
                onClick={() => onPencilSettingsChange({ ...pencilSettings, color })}
              />
            ))}
          </div>
          <label className="diagram-mini-range">
            <span>{pencilSettings.thickness}px</span>
            <input
              type="range"
              min="1"
              max="10"
              step="0.5"
              value={pencilSettings.thickness}
              aria-label="Freehand thickness"
              onChange={(e) =>
                onPencilSettingsChange({ ...pencilSettings, thickness: Number(e.target.value) })
              }
            />
          </label>
          <div className="diagram-segmented">
            {(["solid", "dashed", "dotted"] as const).map((style) => (
              <button
                key={style}
                type="button"
                aria-pressed={pencilSettings.style === style}
                onClick={() => onPencilSettingsChange({ ...pencilSettings, style })}
              >
                {style}
              </button>
            ))}
          </div>
        </div>
      )}

      {archOpen && (
        <div className="diagram-arch-popover diagram-icon-library" role="menu" aria-label="Architecture components and icons">
          <span className="diagram-popover-hint">Basic components (click or drag)</span>
          <div className="diagram-arch-grid">
            {ARCH_SHAPES.map(({ shape, label, icon: Icon }) => (
              <button
                key={shape}
                type="button"
                role="menuitem"
                draggable
                className={activeTool === shape ? "is-active" : ""}
                onDragStart={(e) => {
                  e.dataTransfer.setData("application/writerflow-shape", shape);
                  e.dataTransfer.effectAllowed = "copy";
                }}
                onClick={() => {
                  onSelectTool(shape);
                  setArchOpen(false);
                }}
              >
                <Icon size={15} />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="diagram-icon-lib-head">
            <span className="diagram-popover-hint">Technology logos & icons</span>
            <div className="diagram-icon-search">
              <Search size={13} />
              <input
                type="search"
                placeholder="Search AWS, React, Redis, Qdrant…"
                value={iconQuery}
                onChange={(e) => setIconQuery(e.target.value)}
              />
            </div>
            {catalog && (
              <div className="diagram-icon-cats">
                {(["All", ...catalog.categories] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={iconCategory === cat ? "is-active" : ""}
                    onClick={() => setIconCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="diagram-brand-grid">
            {!catalog ? (
              <span className="diagram-popover-hint">Loading icons…</span>
            ) : !filteredIcons.length ? (
              <span className="diagram-popover-hint">No matching icons</span>
            ) : (
              filteredIcons.map((icon) => (
                <button
                  key={icon.slug}
                  type="button"
                  role="menuitem"
                  draggable
                  title={`${icon.name} · Click or drag to canvas`}
                  onDragStart={(e) => {
                    e.dataTransfer.setData(
                      "application/writerflow-brand-icon",
                      JSON.stringify({ slug: icon.slug, name: icon.name })
                    );
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  onClick={() => {
                    onInsertBrandIcon?.({ slug: icon.slug, name: icon.name });
                    setArchOpen(false);
                  }}
                >
                  <BrandIconGlyph icon={icon} size={17} />
                  <span>{icon.name}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      <div
        className={`diagram-floating-toolbar ${collapsed ? "is-collapsed" : ""}`}
        role="toolbar"
        aria-label="Diagram tools"
      >
        <button
          type="button"
          className="diagram-toolbar-collapse"
          aria-label={collapsed ? "Expand tools" : "Collapse tools"}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((v) => !v)}
        >
          <ChevronUp size={16} />
        </button>

        <div className="diagram-toolbar-items">
          {PRIMARY_TOOLS.map(({ tool, label, shortcut, icon: Icon, draggableShape, separatorBefore }) => (
            <div key={tool} className="diagram-tool-slot">
              {separatorBefore && <span className="diagram-tool-sep" aria-hidden="true" />}
              <button
                type="button"
                className={`diagram-tool-btn ${activeTool === tool ? "is-active" : ""}`}
                title={tool === "hand" ? "Hand · Tap Shift with no selection, or hold Space while dragging" : `${label} (${shortcut})${draggableShape ? " · Click or drag to canvas" : ""}`}
                aria-label={`${label}, shortcut ${shortcut}`}
                aria-keyshortcuts={tool === "hand" ? "Shift" : shortcut.toLowerCase()}
                aria-pressed={activeTool === tool}
                draggable={Boolean(draggableShape)}
                onDragStart={(e) => {
                  if (!draggableShape) return;
                  e.dataTransfer.setData("application/writerflow-shape", draggableShape);
                  e.dataTransfer.effectAllowed = "copy";
                }}
                onClick={() => {
                  setArchOpen(false);
                  onSelectTool(tool);
                }}
              >
                <Icon size={18} strokeWidth={1.85} />
                <kbd aria-hidden="true">{shortcut}</kbd>
              </button>
            </div>
          ))}
          <span className="diagram-tool-sep" aria-hidden="true" />
          <button
            type="button"
            className={`diagram-tool-btn ${isArchActive || archOpen ? "is-active" : ""}`}
            title="Architecture icons"
            aria-label="Architecture icons"
            aria-expanded={archOpen}
            onClick={() => setArchOpen((v) => !v)}
          >
            <svg
              className="diagram-arch-animated-icon"
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.85"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path
                className="arch-shape-tri"
                d="M8.3 10a.7.7 0 0 1-.626-1.079L11.4 3a.7.7 0 0 1 1.198-.043L16.3 8.9a.7.7 0 0 1-.572 1.1Z"
              />
              <rect className="arch-shape-sq" x="3" y="14" width="7" height="7" rx="1" />
              <circle className="arch-shape-cir" cx="17.5" cy="17.5" r="3.5" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
});
