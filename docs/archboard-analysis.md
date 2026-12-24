# Archboard source analysis

Reference: https://github.com/tusharneje-07/archboard, commit `45d64d3eb09bfabcbab966a2ecd689bcb27d5986`, inspected 2026-12-23 in an external temporary checkout. Root AGENTS and MIT LICENSE read. No reference code/assets copied in Phase 0. Copyright: 2026 Archboard contributors. See [notices](../THIRD_PARTY_NOTICES.md).

Inspected package.json, README, LICENSE and every requested diagram/editor/project/styles file. Source findings:

| Source | Mechanism and extraction boundary |
|---|---|
| diagram.ts | Validated graph and patch operations; strips measured/selected/dragging transient fields. Reuse the durable/transient distinction, replace Effect schemas with shared Zod. |
| types.ts, dataSchemas.ts | Node shape/style/image/line metadata, edge route/arrows/waypoints/labels; 4/8/12/16 handles. Define narrower versioned WriterFlow contracts. |
| editorModel.ts | Frame-relative positioning, frame descendants, wheel navigation, dimension normalization, themes, handle geometry and remapping. Extract pure geometry separately from state. |
| diagramNodes.tsx, diagramNodeTypes.ts | Memoized ShapeNode and SmartEdge, stable registries, React Flow Handle/NodeResizer/BaseEdge/EdgeLabelRenderer. Split shape renderers from edge geometry. |
| diagramShapes.ts | Shape tool registry and layer icons. Support rectangle, rounded, ellipse, diamond, text, image, frame/container, line, freehand. |
| lineData.ts, labelShapes.ts | Translate line appearance and edge metadata; reusable label surface/text styling. Prefer shared connector style schema. |
| Editor.tsx | 4,332-line interaction orchestrator: selection, shortcuts, drawing, manipulation. Do not transplant this component. |
| CanvasToolbar.tsx | Compact bottom floating palette, keyboard shortcuts H/V/R/D/O/A/L/P/T/I/F, mobile collapse and horizontal overflow, reduced-motion styling. |
| InspectorPanels.tsx | 1,570-line appearance/selection/layer controls. Build small contextual panels instead. |
| FontPicker.tsx | Searchable picker with anchored viewport-clamped popover and keyboard lifecycle cleanup. Use a small approved font set. |
| clipboard.ts | Text/PNG clipboard API and fallback. Reimplement native helper without adopting Effect. |
| iconStore.ts | Catalog references Simple Icons, svg-logos and Iconify. Each icon/trademark requires separate license review; no blanket MIT asset assumption. |
| projectStorage.ts, useProjectPersistence.ts | LocalStorage-scoped projects, compressed snapshots, debounced latest-project remote save and lifecycle retry. Do not adopt as canonical WriterFlow save path. |
| styles/ | Tailwind v4, data-theme light/dark, typography/token system, React Flow styles. Original WriterFlow palette and system fonts avoid copying unverified font assets. |

Handle geometry uses percentages on rectangle sides, angular samples on ellipses and perimeter interpolation on diamonds. Changing handle count remaps existing edges to nearest new handle using width/height-weighted distance. SmartEdge supports explicit waypoints and straight/orthogonal/free routes; labels render separately from the path. Frames use parent-relative coordinates, so migration/export must handle absolute positions correctly.

The source has richer capabilities than a simple React Flow starter. Useful behavior includes hidden export UI, layer ordering, shape resize and connection following, clipboard, routing and typography. Excluded: WorkOS auth, Turso persistence, MCP app renderer, agent frameworks, Effect, markdown/code libraries, marketing and project infrastructure.

Browser inspection by the parent agent used Playwright Chrome at 1440×900 and 390×844. Observed compact title/menu top-left, actions top-right, dotted canvas, centered bottom toolbar and desktop bottom-left zoom/history. Tool accessible names expose H/V/R/D/O/A/L/P/T/I/F shortcuts. A real Rectangle tool click and canvas drag created one React Flow node, then opened the right inspector with Text/Appearance/Themes, Arial/font-size/weight/alignment controls and Delete selected. Mobile hid desktop zoom/sign-in text. Screenshots retained outside the repository at /tmp/writerflow-archboard-1440.png, /tmp/writerflow-archboard-390.png and /tmp/writerflow-archboard-shape.png. Only rectangle creation and visible hierarchy were exercised; edge routing, resizing, keyboard/touch workflows and visual accessibility remain Phase 1 tests.
