# Diagram engine implementation specification

Normal document blocks show lightweight SVG previews with title, alt description and Edit action. Lazy-load one React Flow editing workspace when needed; do not mount one interactive canvas per block. Desktop supports embedded expansion/fullscreen; mobile uses fullscreen.

Split geometry, shape renderers, SmartEdge renderer, tools/commands, inspector, Yjs binding, template graphs and import/export. Stable memoized nodeTypes/edgeTypes/callbacks avoid full-canvas rerenders. Use per-ID selectors. Canvas input handles select/hand, marquee and multi-selection, pan/zoom/fit, snap/grid, keyboard, clipboard and Y.UndoManager tracking only local transaction origins.

Implement [parity matrix](diagram-feature-parity.md) completely in Phase 1. Node handles derive from geometry, not arbitrary stored screen coordinates; use 4/8/12/16 perimeter points and stable IDs. Resize updates React Flow internals and edge positions. Remap deleted handles to nearest valid point. Orthogonal routing uses source/target orientations plus editable waypoints; do not add a heavy layout engine until simple bounded layout proves insufficient.

During drag keep local position responsive, publish throttled awareness preview if useful, and commit final durable position on pointer-up/cancel. Periodic commits may bound loss on tab crash. Never claim final position saved until persistence acknowledgment. Use bounded point arrays for freehand. Frames use validated parent-relative coordinates.

Templates: blank, flowchart, mindmap, process, system, client-server, database, AI/ML, RAG. Export SVG from pure geometry; rasterize SVG for PNG/clipboard where browser supports it. Browser print uses the same static preview. Import is validated before a single Yjs transaction; oversized or unsupported records produce actionable errors. Licensed icons are opt-in catalog assets with provenance; arbitrary SVG/HTML requires strict sanitization or disallowance.

## Implemented viewport controls

The existing React Flow engine owns the viewport locally. Two-finger/wheel scrolling pans both axes at 1.25 screen pixels per scroll pixel (previously the native 0.5 default). Native handling normalizes pixel/line wheel events. A small capture listener handles page units and cursor-anchored Ctrl/Meta wheel zoom through React Flow's immediate `setViewport` API. Fractional deltas are retained, coarse zoom steps are bounded, zoom stays within 15–300%, and no easing is applied to wheel or zoom-button input. Native touch pinch, middle/right dragging, selection, resizing and connections remain in React Flow. There is no wheel-device guessing or separate viewport store.

Space temporarily pans and restores the selected tool on release; window blur clears it. Viewport movement writes neither Yjs graph records nor pan-related awareness cursor updates. Toolbar shortcut hints remain visible on mobile, native tooltips show tool names/keys, and editor shortcuts ignore text fields, contenteditable regions and IME composition. H/V are also available to viewers. Native node/connection drag thresholds remain at 1px to distinguish clicks from drags. Marquee selection includes partially covered shapes.

`src/features/diagrams/defaults.ts` defines the permanent 15px label default for new shapes/text, generated graphs, templates, static previews and property controls. Explicitly stored font sizes retain their authored value. Connector labels use the same default. Existing shapes, colors and positions are not rewritten.

Research: [React Flow viewport configurations](https://reactflow.dev/learn/concepts/the-viewport), [React Flow interaction properties](https://reactflow.dev/api-reference/react-flow), [draw.io zoom and Linux trackpad guidance](https://www.drawio.com/docs/manual/editor/zoom/), [draw.io pan and scroll](https://www.drawio.com/docs/manual/editor/pan-scroll/), and the [Excalidraw application](https://excalidraw.com/).

Verified in real Chromium and Firefox on Linux with browser-driven mouse/keyboard input and synthesized fractional pinch, line and page wheel events: both pan axes, Ctrl/Meta cursor zoom, Space/middle pan, all tool shortcuts and typing guards, drawing, resizing, arrow creation, marquee selection, 15px defaults/custom-font preservation, Yjs peer convergence, zero document writes during viewport movement, and mobile shortcut visibility. Physical trackpad hardware and sustained frame-rate benchmarking were unavailable; no hardware latency or 60 FPS result is claimed.
