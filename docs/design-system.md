# Design system

Initial semantic tokens in src/styles/index.css (implementation source may evolve): background #f8f9fb, surface white, ink #18232e, muted #596777, border #dce2e8, accent #236b55; dark background #10171e, surface #19232d, ink #e7edf3, muted #a8b7c6, border #344352. Verify each text/background pair rather than assuming contrast. System sans font avoids external font requests; monospace for code. Body writing 16-18px/1.65, UI 14px/1.4, labels 12px, page title 28-32px.

Spacing 4/8/12/16/24/32/48; writing measure 68-76 characters; sidebar 240px, inspector 280px optional; compact header 48-56px. Radius 6/10/14px; shadow only for popovers. Focus ring >=2px. Touch targets >=44px. Hover/focus transitions 120-160ms with reduced motion; no heavy animation package.

Component inventory: Button/IconButton, Input/Textarea, Dialog/Sheet, Popover, DropdownMenu, Tooltip, Tabs, Avatar, Badge, Separator, Toast, Skeleton, EmptyState, ErrorBanner, SaveStatus. Select shadcn source only when needed; retain upstream notices and use accessible primitive behavior. Avoid bulk component installation. Core controls need default/hover/focus/disabled/busy/destructive states. Themes use root data-theme and persist user preference, falling back to system.

The matte dark theme uses charcoal surfaces and light neutral ink. Diagram canvases and previews use a near-black background, pale connectors, light labels, and dark fills with a subtle tint from the chosen colors. The theme applies at render time. Saved diagram colors and standalone exports keep their authored values.

Sky, the second quick palette swatch, is the default fill, border, and text color for diagram shapes without authored colors. New generated group frames and unstyled connectors use its blue tones. Explicitly chosen colors in existing diagrams remain unchanged.
