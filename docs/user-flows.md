# User flows

1. Sign in -> Recent documents -> create -> authorized room load -> edit -> durable Saved -> reopen with same content.
2. Owner Share -> choose invite username and role -> recipient accepts while signed in -> active document appears in Recent. For public links, choose Can edit or Can view -> guest enters a display name -> the existing link redemption grants the server-authorized role.
3. Insert diagram -> select template -> fullscreen editing -> commit graph changes -> static preview updates -> other users observe same graph.
4. AI prompt -> authorized generation -> validated preview -> apply transaction or cancel -> durable save.
5. Join voice -> token authorization -> microphone request -> room connection -> mute/speak/leave -> microphone released.
6. Offline -> local edits visibly queued -> reload recovers queue -> authenticated reconnect -> convergence -> durable acknowledgment -> Saved.
7. Owner version preview -> confirm -> pre-restore backup -> new content epoch -> clients rejoin -> old offline changes offered as export.

Failure paths must preserve drafts and return focus to initiating control. See [permissions](permissions.md), [offline](offline-recovery.md), [ui](ui-ux.md).
