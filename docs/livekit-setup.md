# LiveKit setup

Create a development LiveKit Cloud project; retain WSS URL, API key and API secret in Worker `.dev.vars`. Never put key/secret in VITE variables. Tokens are issued only after server authorization, with unique user identity, document room, roomJoin, canSubscribe, canPublish and microphone-only canPublishSources. Short expiry target 5 minutes; refresh/reconnect policy must handle token expiry.

Use dummy credentials solely in isolated token claim tests; never contact a real service with dummy or production credentials. Optional missing voice configuration must return a clear unavailable response while basic editing starts normally.

Live smoke acceptance: two authorized users hear each other, viewer denied according to policy, mute updates, denied mic gives recoverable message, network reconnection, device unplug, leave releases microphone. See [voice](voice.md) and [environment](environment.md).
