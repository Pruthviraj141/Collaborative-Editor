# Human group voice

Phase 1: lazy-load livekit-client on Join. Room name is a non-guessable or deterministic server-created `writerflow:<documentId>` identifier; room name alone is not authorization. Worker verifies user and document role before a short-lived room-scoped token. Initial product policy: owners/editors may join and publish microphone; viewers have no voice access until an explicit policy enables listening. No camera or screen publication; allowed publish sources microphone only.

```mermaid
sequenceDiagram
 Browser->>Worker: POST document voice token + auth
 Worker->>Supabase: verify membership
 Worker-->>Browser: short room token + LiveKit URL
 Browser->>LiveKit: WebRTC join and microphone
 LiveKit-->>Browser: participants / active speakers
```

Controls: Join/Leave, mute, participant/speaking indicators, permission errors, reconnecting state and microphone selector when supported. Request audio only, use echo cancellation/noise suppression constraints when supported, handle unsupported device selection. Leave stops local tracks, disconnects room and removes listeners. Voice reconnect must not block document saving. Permissions revocation removes the participant through server API or bounds continued participation using expiry and explicit disconnect policy.

Phase 0 dummy-token tests prove claim generation/runtime compatibility only, not live media. Phase 1 needs two independent browser users and real development LiveKit credentials; Phase 2 needs HTTPS, restrictive networks/mobile, output device changes and 3-5 participants. No AI agents/transcription/TTS.
