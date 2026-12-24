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

Landing explains writing+diagrams+collaboration with a direct start action. Auth uses clear email/password/recovery states. Dashboard defaults to recent personal/shared list with search and New document; avoid decorative statistics. Settings owns theme/profile/devices. Share dialog lists roles and invite status. Version drawer shows timestamps/authors and confirmation/preview before restore. AI modal has prompt/preview/apply/error. Empty states give one useful action; loading skeletons preserve layout; failed saves stay visible and retryable; offline shows queued edits, not false Saved.

Keyboard: logical tab order, roving toolbars where appropriate, labelled icon buttons, Escape returns focus to origin, no global shortcuts while typing. Reduced-motion preference removes nonessential movement. Contrast target WCAG AA. Phase 1 verifies 390px/768px/1440px viewports and screen reader announcements for connection/save errors.
