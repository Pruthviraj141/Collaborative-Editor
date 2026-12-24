# Design system

Theme tokens in `src/styles/index.css` are the source of truth. Light mode uses cool paper surfaces (#f3f5f7 and #fcfcfa), dark blue-gray text and a muted blue accent (#466d99). Dark mode layers deep charcoal (#15191f), blue-gray panels (#1d232c), warmer white text (#efede7), muted blue-gray secondary text (#a4aebb) and a restrained blue accent (#9db9dc). Borders, overlays, status colors, shadows and diagram surfaces share semantic variables. Hover borders are quiet; focus and active controls remain distinct.

System sans typography avoids external font requests. Writing and app layout are unchanged. Diagram shape labels default to 15px in both the interactive canvas and SVG previews; authored font sizes remain adjustable. Creation geometry remains compatible with existing templates. Connector labels use the same 15px default.

Spacing 4/8/12/16/24/32/48; writing measure 68-76 characters; sidebar 240px, inspector 280px optional; compact header 48-56px. Radius 6/10/14px; shadow only for popovers. Focus ring >=2px. Touch targets >=44px. Hover/focus transitions 120-160ms with reduced motion; no heavy animation package.

Component inventory: Button/IconButton, Input/Textarea, Dialog/Sheet, Popover, DropdownMenu, Tooltip, Tabs, Avatar, Badge, Separator, Toast, Skeleton, EmptyState, ErrorBanner, SaveStatus. Select shadcn source only when needed; retain upstream notices and use accessible primitive behavior. Avoid bulk component installation. Core controls need default/hover/focus/disabled/busy/destructive states. Themes use root data-theme and persist user preference, falling back to system.

The diagram canvas uses a deep blue charcoal background in dark mode and paper in light mode. Shape fills, text and connector colors render exactly as authored, without theme tinting. Sky remains the second quick swatch and default for ordinary shapes. The palette includes sage, blue, purple, amber, teal, rose and neutrals. Fill, border, text and connector custom colors use the existing per-record Yjs updates. Switching themes never rewrites graph colors. Logos retain their catalog colors.

Templates and new AI output receive frontend-only semantic styling: blue services, green rounded components, amber data/decisions, purple queues, teal cloud components and rose security. Generated frames use transparent fills and muted outlines. Geometry is expanded once at creation for readable labels; saved diagrams are not recolored or repositioned. Standalone exports keep literal paint values, independent of application theme variables.
