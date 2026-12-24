import { useEffect, useRef, useState } from "react";
import type { Room as VoiceRoom } from "livekit-client";
import { AudioLines, ChevronDown, Mic, MicOff, PhoneOff, X } from "lucide-react";
import { loadVoiceClient } from "./client";
import { errorMessage, type Api } from "../../lib/api";

function isMicContextAvailable() {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

function describeMicError(err: unknown): string {
  if (!isMicContextAvailable()) {
    return `Microphone requires HTTPS or localhost (current origin: ${location.origin}). Open this document over https:// or http://localhost:5173.`;
  }
  const name =
    err && typeof err === "object" && "name" in err && typeof err.name === "string"
      ? err.name
      : "";
  const message = err instanceof Error ? err.message : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
    return "Microphone permission blocked. Allow microphone access in your browser site settings and click Unmute again.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No microphone found. Connect a microphone and try again.";
  }
  if (name === "NotReadableError" || name === "TrackStartError") {
    return "Microphone is busy or unavailable. Close other apps using the mic and try again.";
  }
  if (name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError") {
    return "Your microphone rejected the audio settings. Try selecting another microphone.";
  }
  return message
    ? `Microphone error: ${message}`
    : "Microphone unavailable. Check browser permissions and device settings.";
}

export default function Voice({
  api,
  id,
  compact = false,
  autoJoin = false
}: {
  api: Api;
  id: string;
  compact?: boolean;
  autoJoin?: boolean;
}) {
  const room = useRef<VoiceRoom | null>(null);
  const audio = useRef<HTMLDivElement>(null);
  const [state, setState] = useState("Disconnected");
  const [muted, setMuted] = useState(true);
  const [people, setPeople] = useState<{ id: string; name: string; speaking: boolean }[]>([]);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [devicesOpen, setDevicesOpen] = useState(false);
  const [error, setError] = useState("");
  const [micBusy, setMicBusy] = useState(false);
  const generation = useRef(0);

  useEffect(() => {
    if (autoJoin) {
      void join();
    }
    const onDeviceChange = () => {
      if (!room.current || !navigator.mediaDevices?.enumerateDevices) return;
      void navigator.mediaDevices
        .enumerateDevices()
        .then((list) => setDevices(list.filter((d) => d.kind === "audioinput")))
        .catch(() => undefined);
    };
    navigator.mediaDevices?.addEventListener?.("devicechange", onDeviceChange);
    return () => {
      navigator.mediaDevices?.removeEventListener?.("devicechange", onDeviceChange);
      generation.current++;
      void room.current?.disconnect();
      room.current = null;
    };
  }, [autoJoin]);

  async function join() {
    const attempt = ++generation.current;
    setState("Connecting");
    setError("");
    let next: VoiceRoom | undefined;
    try {
      const [sdk, grant] = await Promise.all([
        loadVoiceClient(),
        api<{ token: string; url: string }>(`/${id}/voice`, "POST")
      ]);
      if (attempt !== generation.current) return;
      next = new sdk.Room({
        audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true }
      });
      const connected = next;
      room.current = connected;
      const refresh = () => {
        if (attempt !== generation.current) return;
        setState(connected.state);
        setMuted(!connected.localParticipant.isMicrophoneEnabled);
        setPeople(
          [connected.localParticipant, ...connected.remoteParticipants.values()].map((p) => ({
            id: p.identity,
            name: p.name ?? p.identity,
            speaking: p.isSpeaking
          }))
        );
      };
      connected.on(sdk.RoomEvent.ConnectionStateChanged, refresh);
      connected.on(sdk.RoomEvent.ParticipantConnected, refresh);
      connected.on(sdk.RoomEvent.ParticipantDisconnected, refresh);
      connected.on(sdk.RoomEvent.ActiveSpeakersChanged, refresh);
      connected.on(sdk.RoomEvent.LocalTrackPublished, refresh);
      connected.on(sdk.RoomEvent.LocalTrackUnpublished, refresh);
      connected.on(sdk.RoomEvent.TrackMuted, refresh);
      connected.on(sdk.RoomEvent.TrackUnmuted, refresh);
      connected.on(sdk.RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === "audio") audio.current?.appendChild(track.attach());
      });
      connected.on(sdk.RoomEvent.TrackUnsubscribed, (track) =>
        track.detach().forEach((element) => element.remove())
      );
      connected.on(sdk.RoomEvent.Disconnected, () => {
        if (attempt !== generation.current) return;
        room.current = null;
        audio.current?.replaceChildren();
        setState("Disconnected");
        setPeople([]);
        setMuted(true);
        setDevicesOpen(false);
      });
      await connected.connect(grant.url, grant.token);
      if (attempt !== generation.current) {
        await connected.disconnect();
        return;
      }
      await connected.startAudio().catch(() => undefined);
      refresh();
      if (!isMicContextAvailable()) {
        setError(
          `Connected to listen only — microphone requires HTTPS or localhost (current: ${location.origin}).`
        );
      }
    } catch (err) {
      await next?.disconnect().catch(() => undefined);
      if (attempt !== generation.current) return;
      room.current = null;
      setError(errorMessage(err));
      setState("Disconnected");
    }
  }

  async function microphone() {
    if (!room.current || micBusy) return;
    setError("");
    const targetEnabled = muted;
    if (targetEnabled && !isMicContextAvailable()) {
      setError(describeMicError(null));
      return;
    }
    setMicBusy(true);
    try {
      try {
        await room.current.localParticipant.setMicrophoneEnabled(targetEnabled);
      } catch (firstErr) {
        const name =
          firstErr && typeof firstErr === "object" && "name" in firstErr
            ? String(firstErr.name)
            : "";
        if (
          targetEnabled &&
          (name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError")
        ) {
          await room.current.localParticipant.setMicrophoneEnabled(true, {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false
          });
        } else {
          throw firstErr;
        }
      }
      setMuted(!room.current.localParticipant.isMicrophoneEnabled);
      if (navigator.mediaDevices?.enumerateDevices) {
        setDevices(
          (await navigator.mediaDevices.enumerateDevices()).filter(
            (device) => device.kind === "audioinput"
          )
        );
      }
    } catch (err) {
      setMuted(!room.current.localParticipant.isMicrophoneEnabled);
      setError(describeMicError(err));
    } finally {
      setMicBusy(false);
    }
  }

  function leave() {
    void room.current?.disconnect();
  }

  const errorPopover = error ? (
    <div className="voice-error-popover" role="alert">
      <span>{error}</span>
      <button type="button" aria-label="Dismiss voice error" onClick={() => setError("")}>
        <X size={13} />
      </button>
    </div>
  ) : null;

  if (state === "Disconnected") {
    return (
      <div className="voice-bar">
        <div ref={audio} hidden />
        <button type="button" className="voice-join-btn" onClick={() => void join()}>
          <AudioLines size={16} /> {!compact && "Join voice"}
          {compact && "Voice"}
        </button>
        {errorPopover}
      </div>
    );
  }

  return (
    <div className="voice-bar is-active" role="region" aria-label="Voice room">
      <div ref={audio} hidden />
      <span className="voice-status" role="status">
        <i
          className={`voice-dot ${
            state === "connected" ? "is-live" : state === "reconnecting" ? "is-reconnecting" : ""
          }`}
        />
        {state === "Connecting"
          ? "Joining…"
          : state === "reconnecting"
            ? "Reconnecting…"
            : "Voice"}
      </span>

      {state !== "Connecting" && (
        <>
          <div className="voice-avatars" aria-label="Voice participants">
            {people.slice(0, 5).map((person) => (
              <span
                key={person.id}
                className={`voice-avatar ${person.speaking ? "is-speaking" : ""}`}
                title={`${person.name}${person.speaking ? " (speaking)" : ""}`}
              >
                {person.name.slice(0, 2).toUpperCase()}
              </span>
            ))}
          </div>

          <button
            type="button"
            className={`voice-mic-btn ${muted ? "is-muted" : "is-live"}`}
            disabled={micBusy}
            aria-label={muted ? "Unmute microphone" : "Mute microphone"}
            onClick={() => void microphone()}
          >
            {muted ? <MicOff size={15} /> : <Mic size={15} />}
            <span>{micBusy ? "…" : muted ? "Unmute" : "Mute"}</span>
          </button>

          {devices.length > 0 && (
            <div className="voice-device-wrap">
              <button
                type="button"
                className="voice-device-btn"
                aria-label="Select microphone"
                aria-expanded={devicesOpen}
                onClick={() => setDevicesOpen((v) => !v)}
              >
                <ChevronDown size={14} />
              </button>
              {devicesOpen && (
                <div className="voice-device-popover">
                  <label>
                    Microphone
                    <select
                      onChange={(e) => {
                        setDevicesOpen(false);
                        void room.current
                          ?.switchActiveDevice("audioinput", e.target.value)
                          .catch(() => setError("Could not switch microphone."));
                      }}
                    >
                      {devices.map((device, index) => (
                        <option value={device.deviceId} key={device.deviceId}>
                          {device.label || `Microphone ${index + 1}`}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            className="voice-leave-btn"
            aria-label="Leave voice"
            title="Leave voice"
            onClick={leave}
          >
            <PhoneOff size={15} />
          </button>
        </>
      )}

      {errorPopover}
    </div>
  );
}
