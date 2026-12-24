# UI/UX specification

WriterFlow identity: quiet neutral writing surface, ink typography, one restrained teal accent, strong focus rings, no decorative gradients/glass. Light/dark themes use semantic tokens. Writing is primary; controls appear in context.

Desktop wireframe:
```
[sidebar toggle] Document title [save state] [avatars] [voice] [share]
[collapsible recent docs]       centered writing page
                               contextual selection toolbar
                               diagram preview [Edit]
```
Diagram workspace:
```
[Back to document] Diagram name [undo/redo] [export]
[optional layers] infinite canvas [optional appearance inspector]
                compact tool palette / zoom controls
```
Mobile: compact title/status header, hidden sidebar, writing width minus 16px margins, formatting sheet, fullscreen canvas, bottom-sheet properties, persistent accessible voice mute/leave while joined. Respect safe areas and dynamic viewport/virtual keyboard.

The landing page pairs the existing username/password form with an animated writing and diagram preview. Its CSS loads with the signed-out screen and honors reduced motion. The dashboard shows a single Recent view of active personal and shared documents, with title search and metadata-based previews. Archived documents stay in storage and can still be opened from their existing document URLs.

Owners and editors can rename active documents directly in the editor header using the existing metadata endpoint. Enter or blur saves a nonempty title and Escape discards the draft. The share dialog defaults new links to Can edit and displays the stored permission for active links. Guests enter a display name before the existing share-link redemption. The browser remembers the name and uses it for collaboration awareness.

Startup, document open and link redemption use a shared loading layout. An open editor surfaces the provider's reconnecting, offline and access states while retaining the current document. The template gallery renders thumbnails as they approach the visible results grid and uses the existing catalog, layout and architecture icons.

The version drawer shows timestamps, authors and confirmation before restore. The AI dialog keeps its prompt, preview, apply and error states.

Keyboard: logical tab order, roving toolbars where appropriate, labelled icon buttons, Escape returns focus to origin, no global shortcuts while typing. Reduced-motion preference removes nonessential movement. Contrast target WCAG AA. Phase 1 verifies 390px/768px/1440px viewports and screen reader announcements for connection/save errors.
