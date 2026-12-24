# Diagram engine implementation specification

Normal document blocks show lightweight SVG previews with title, alt description and Edit action. Lazy-load one React Flow editing workspace when needed; do not mount one interactive canvas per block. Desktop supports embedded expansion/fullscreen; mobile uses fullscreen.

Split geometry, shape renderers, SmartEdge renderer, tools/commands, inspector, Yjs binding, template graphs and import/export. Stable memoized nodeTypes/edgeTypes/callbacks avoid full-canvas rerenders. Use per-ID selectors. Canvas input handles select/hand, marquee and multi-selection, pan/zoom/fit, snap/grid, keyboard, clipboard and Y.UndoManager tracking only local transaction origins.

Implement [parity matrix](diagram-feature-parity.md) completely in Phase 1. Node handles derive from geometry, not arbitrary stored screen coordinates; use 4/8/12/16 perimeter points and stable IDs. Resize updates React Flow internals and edge positions. Remap deleted handles to nearest valid point. Orthogonal routing uses source/target orientations plus editable waypoints; do not add a heavy layout engine until simple bounded layout proves insufficient.

During drag keep local position responsive, publish throttled awareness preview if useful, and commit final durable position on pointer-up/cancel. Periodic commits may bound loss on tab crash. Never claim final position saved until persistence acknowledgment. Use bounded point arrays for freehand. Frames use validated parent-relative coordinates.

Templates: blank, flowchart, mindmap, process, system, client-server, database, AI/ML, RAG. Export SVG from pure geometry; rasterize SVG for PNG/clipboard where browser supports it. Browser print uses the same static preview. Import is validated before a single Yjs transaction; oversized or unsupported records produce actionable errors. Licensed icons are opt-in catalog assets with provenance; arbitrary SVG/HTML requires strict sanitization or disallowance.
