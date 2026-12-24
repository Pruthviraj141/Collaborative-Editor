import { Search, Upload, X } from "lucide-react";
import { useMemo, useState } from "react";
import type { Graph } from "../../../shared/graph";
import Preview from "./Preview";
import {
  DIAGRAM_TEMPLATES,
  TEMPLATE_CATEGORIES,
  getLaidOutTemplate,
  type TemplateCategory
} from "./templates";

export default function TemplateModal({
  onInsert,
  onImportJson,
  onClose
}: {
  onInsert: (graph: Graph, title: string) => void;
  onImportJson: () => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<TemplateCategory | "All">("All");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return DIAGRAM_TEMPLATES.filter((tpl) => {
      if (category !== "All" && tpl.category !== category) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Diagram templates"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card template-modal">
        <div className="modal-head">
          <h2>Templates ({DIAGRAM_TEMPLATES.length})</h2>
          <div className="template-modal-head-actions">
            <button
              type="button"
              onClick={() => {
                onClose();
                onImportJson();
              }}
            >
              <Upload size={14} /> Import JSON
            </button>
            <button type="button" className="icon-btn" aria-label="Close templates" onClick={onClose}>
              <X size={17} />
            </button>
          </div>
        </div>

        <div className="template-search-row">
          <div className="search template-search">
            <Search size={15} />
            <input
              type="search"
              placeholder="Search architecture, RAG, Kubernetes, flowchart…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </div>
        </div>

        <div className="template-category-tabs" role="tablist" aria-label="Template categories">
          {(["All", ...TEMPLATE_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={category === cat}
              className={category === cat ? "is-active" : ""}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="template-grid">
          {!filtered.length ? (
            <p className="template-empty">No templates match “{query}”.</p>
          ) : (
            filtered.map((tpl) => {
              const laidOut = getLaidOutTemplate(tpl);
              return (
                <button
                  key={tpl.id}
                  type="button"
                  className="template-card"
                  onClick={() => onInsert(laidOut, tpl.name)}
                >
                  <div className="template-thumb">
                    <Preview value={laidOut} sequence={`tpl-${tpl.id}`} />
                  </div>
                  <div className="template-copy">
                    <strong>{tpl.name}</strong>
                    <small>{tpl.description}</small>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

