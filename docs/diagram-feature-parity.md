# Diagram parity checklist

All advanced interactions below are Phase 1 planned unless a Phase 0 test is explicitly recorded in [report](phase-0-report.md). Source reference is [Archboard analysis](archboard-analysis.md).

| Capability | Archboard evidence | WriterFlow acceptance |
|---|---|---|
| Canvas | React Flow plus wheel navigation | Zoom/pan/fit, grid/snap, select/hand, fullscreen and embedded preview |
| Shapes | ShapeNode/schema/tool registry | Rectangle, rounded, circle/ellipse, diamond, text, image, container/frame, line, freehand, licensed icons |
| Connections | Handle geometry + SmartEdge | 4/8/12/16 handles, straight/orthogonal/free routes, waypoints, arrows/double arrows/dashes/labels; reconnect and follow resize |
| Appearance | InspectorPanels and label style helpers | Fill/border/text/opacity/radius/font/weight/alignment/padding/themes |
| Editing | Editor keyboard and selection handlers | Multi-select, duplicate/copy/paste, delete, layers and local-user Yjs undo/redo |
| Import/export | Project export and clipboard | Validated versioned JSON, PNG/SVG/clipboard, PDF preview integration |
| Templates | Existing WriterFlow presets plus new graphs | Blank, flowchart, mindmap, process, system, client-server, database, AI/ML, RAG |
| Collaboration | WriterFlow-specific replacement | Deterministic per-diagram Yjs node/edge maps with nested entity fields; no entire-graph replacement |
| Responsive | Collapsible toolbar source styles | Mobile fullscreen canvas, bottom-sheet properties and keyboard/touch tests |

A feature is complete only when shared graph convergence, permission enforcement, export fidelity and keyboard accessibility have been tested where applicable. Frame/container are distinct UI presets of parent nodes; circle is an equal-dimension ellipse preset.
