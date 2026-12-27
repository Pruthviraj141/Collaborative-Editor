# Rich-text editor

Document actions include **Export Word (.docx)**. The download uses the current editor content, keeps rich text and tables editable, and embeds diagrams as images with captions. Private images are fetched through the document's existing permissions. Export runs in the browser and loads the Word writer on demand.

Phase 1 uses one Tiptap instance bound to Yjs fragment, with collaborative undo/redo replacing standalone history. Disable StarterKit history according to installed major API; avoid duplicate extensions. Required formatting: paragraphs, H1-H3, bold/italic/underline/strike, bullet/ordered/task lists, quotes, code blocks/inline code, tables, links, images and horizontal rules. Add only missing required extensions.

Title is shared metadata with server-controlled document list projection. UI: slash commands, floating toolbar, word count, shortcuts, find-in-document, focus mode and responsive writing area. Image insertion uploads a private asset and stores an asset ID, not base64.

Diagram node attrs: stable `diagramId`, schemaVersion, accessible description. Duplicate creates a new diagram ID and deep-clones graph with remapped entity IDs. Delete removes block and records tombstone; actual assets/graphs are retained until version-aware garbage collection. Undo/restore must recover graph data. Avoid immediate destructive scene GC when collaborative block references are transient during transactions.

Failures: unauthorized room disables editing; missing asset shows placeholder; offline changes remain queued; persistence failures are visible. Test duplicate/delete/undo, remote diagram insertion, restored blocks, long text, touch keyboard, formatting and Yjs undo that does not undo another user's changes.
