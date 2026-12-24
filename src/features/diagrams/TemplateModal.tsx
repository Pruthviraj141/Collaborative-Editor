import { Search, Upload, X } from "lucide-react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import type { Graph } from "../../../shared/graph";
import Modal from "../workspace/Modal";
import Preview from "./Preview";
import {
  DIAGRAM_TEMPLATES,
  TEMPLATE_CATEGORIES,
  getLaidOutTemplate,
  type DiagramTemplate,
  type TemplateCategory
} from "./templates";

const TemplateThumbnail = memo(function TemplateThumbnail({
  template
}: {
  template: DiagramTemplate;
}) {
  return <Preview value={getLaidOutTemplate(template)} sequence={`tpl-${template.id}`} />;
});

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
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(() => new Set());
  const grid = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    const container = grid.current;
    if (!container) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (!visible.length) return;
        for (const { target } of visible) observer.unobserve(target);
        setLoaded(
          (previous) =>
            new Set([
              ...previous,
              ...visible.map(({ target }) => target.getAttribute("data-template-id")!)
            ])
        );
      },
      { root: container, rootMargin: "70px 0px" }
    );
    container
      .querySelectorAll("[data-template-id]")
      .forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [filtered]);

  return (
    <Modal label="Diagram templates" className="template-modal" onClose={onClose}>
      <div className="modal-head">
        <h2>Diagram templates</h2>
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
            aria-label="Search templates"
            placeholder="Search templates"
            value={query}
            onChange={(e) => {
              if (grid.current) grid.current.scrollTop = 0;
              setQuery(e.target.value);
            }}
          />
        </div>
      </div>

      <div className="template-category-tabs" role="group" aria-label="Template categories">
        {(["All", ...TEMPLATE_CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            aria-pressed={category === cat}
            className={category === cat ? "is-active" : ""}
            onClick={() => {
              if (grid.current) grid.current.scrollTop = 0;
              setCategory(cat);
            }}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="template-grid" ref={grid}>
        {!filtered.length ? (
          <p className="template-empty" role="status">
            No templates match your filters.
          </p>
        ) : (
          filtered.map((template) => (
            <button
              key={template.id}
              type="button"
              className="template-card"
              aria-label={template.name}
              title={template.description}
              onClick={() => onInsert(getLaidOutTemplate(template), template.name)}
            >
              <div className="template-thumb" data-template-id={template.id} aria-hidden="true">
                {loaded.has(template.id) && <TemplateThumbnail template={template} />}
              </div>
              <div className="template-copy">
                <strong>{template.name}</strong>
                <small>{template.category}</small>
              </div>
            </button>
          ))
        )}
      </div>
    </Modal>
  );
}
