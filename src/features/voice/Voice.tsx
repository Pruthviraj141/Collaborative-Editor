import { useEffect, useRef, useState } from "react";
import type { Room as VoiceRoom } from "livekit-client";
import { AudioLines, ChevronDown, Mic, MicOff, PhoneOff, X } from "lucide-react";
import { loadVoiceClient } from "./client";
import { errorMessage, type Api } from "../../lib/api";

type VoicePerson = { id: string; name: string; speaking: boolean };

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
  const [state, setState] = useState("disconnected");
  const [muted, setMuted] = useState(true);
  const [people, setPeople] = useState<VoicePerson[]>([]);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState("default");
  const [devicesOpen, setDevicesOpen] = useState(false);
  const [playbackBlocked, setPlaybackBlocked] = useState(false);
  const [error, setError] = useState("");
  const [micBusy, setMicBusy] = useState(false);
  const generation = useRef(0);
  const joining = useRef(false);

  useEffect(() => {
    let active = true;
    if (autoJoin) {
      queueMicrotask(() => {
        if (active) void join();
      });
    }
    return () => {
      active = false;
      generation.current++;
      joining.current = false;
      void room.current?.dispose().catch(() => undefined);
      room.current = null;
    };
  }, [autoJoin]);

  async function refreshDevices(active: VoiceRoom) {
    const list = await navigator.mediaDevices?.enumerateDevices().catch(() => undefined);
    if (room.current !== active || !list) return;
    setDevices(list.filter((device) => device.kind === "audioinput" && device.deviceId));
    setDeviceId(active.getActiveDevice("audioinput") ?? "default");
  }

  async function resumeAudio(active: VoiceRoom) {
    try {
      await active.startAudio();
    } catch {
      // Keep the user gesture button available if autoplay is still blocked.
    }
    if (room.current === active) setPlaybackBlocked(!active.canPlaybackAudio);
  }

  async function join() {
    if (joining.current || room.current) return;
    joining.current = true;
    const attempt = ++generation.current;
    setState("connecting");
    setError("");
    let next: VoiceRoom | undefined;
    try {
      const [sdk, grant] = await Promise.all([
        loadVoiceClient(),
        api<{ token: string; url: string }>(`/${id}/voice`, "POST")
      ]);
      if (attempt !== generation.current) return;
      next = new sdk.Room({
        audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      const connected = next;
      room.current = connected;
      const refresh = () => {
        if (room.current !== connected) return;
        if (connected.state !== "disconnected") setState(connected.state);
        setMuted(!connected.localParticipant.isMicrophoneEnabled);
        const nextPeople = [connected.localParticipant, ...connected.remoteParticipants.values()]
          .slice(0, 5)
          .map((p) => ({ id: p.identity, name: p.name ?? p.identity, speaking: p.isSpeaking }));
        setPeople((previous) => previous.length === nextPeople.length && previous.every(
          (person, i) => person.id === nextPeople[i]?.id && person.name === nextPeople[i].name &&
            person.speaking === nextPeople[i].speaking
        ) ? previous : nextPeople);
      };
      connected.on(sdk.RoomEvent.ConnectionStateChanged, refresh);
      connected.on(sdk.RoomEvent.ParticipantConnected, refresh);
      connected.on(sdk.RoomEvent.ParticipantDisconnected, refresh);
      connected.on(sdk.RoomEvent.ActiveSpeakersChanged, refresh);
      connected.on(sdk.RoomEvent.LocalTrackPublished, refresh);
      connected.on(sdk.RoomEvent.LocalTrackUnpublished, refresh);
      connected.on(sdk.RoomEvent.TrackMuted, refresh);
      connected.on(sdk.RoomEvent.TrackUnmuted, refresh);
      connected.on(sdk.RoomEvent.ParticipantNameChanged, refresh);
      connected.on(sdk.RoomEvent.AudioPlaybackStatusChanged, () => {
        if (room.current === connected) setPlaybackBlocked(!connected.canPlaybackAudio);
      });
      connected.on(sdk.RoomEvent.MediaDevicesChanged, () => void refreshDevices(connected));
      connected.on(sdk.RoomEvent.ActiveDeviceChanged, (kind, device) => {
        if (room.current === connected && kind === "audioinput") setDeviceId(device);
      });
      connected.on(sdk.RoomEvent.Reconnected, () => {
        refresh();
        void refreshDevices(connected);
        if (room.current === connected && !connected.canPlaybackAudio) void resumeAudio(connected);
      });
      connected.on(sdk.RoomEvent.TrackSubscribed, (track) => {
        if (room.current === connected && track.kind === "audio") {
          audio.current?.appendChild(track.attach());
        }
      });
      connected.on(sdk.RoomEvent.TrackUnsubscribed, (track) =>
        track.detach().forEach((element) => element.remove())
      );
      connected.on(sdk.RoomEvent.Disconnected, () => {
        if (room.current === connected && !joining.current) leave();
      });
      await connected.connect(grant.url, grant.token);
      if (attempt !== generation.current) {
        await connected.dispose();
        return;
      }
      void resumeAudio(connected);
      void refreshDevices(connected);
      refresh();
      if (!isMicContextAvailable()) {
        setError(
          `Connected to listen only — microphone requires HTTPS or localhost (current: ${location.origin}).`
        );
      }
    } catch (err) {
      if (attempt !== generation.current) {
        await next?.dispose().catch(() => undefined);
        return;
      }
      leave();
      setError(errorMessage(err));
    } finally {
      if (attempt === generation.current) joining.current = false;
    }
  }

  async function microphone() {
    const active = room.current;
    if (!active || micBusy) return;
    setError("");
    const targetEnabled = muted;
    if (targetEnabled && !isMicContextAvailable()) {
      setError(describeMicError(null));
      return;
    }
    setMicBusy(true);
    if (playbackBlocked) void resumeAudio(active);
    try {
      try {
        await active.localParticipant.setMicrophoneEnabled(targetEnabled);
      } catch (firstErr) {
        const name =
          firstErr && typeof firstErr === "object" && "name" in firstErr
            ? String(firstErr.name)
            : "";
        if (
          room.current === active && targetEnabled &&
          (name === "OverconstrainedError" || name === "ConstraintNotSatisfiedError")
        ) {
          await active.localParticipant.setMicrophoneEnabled(true, {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false
          });
        } else {
          throw firstErr;
        }
      }
      if (room.current !== active) return;
      setMuted(!active.localParticipant.isMicrophoneEnabled);
      void refreshDevices(active);
    } catch (err) {
      if (room.current !== active) return;
      setMuted(!active.localParticipant.isMicrophoneEnabled);
      setError(describeMicError(err));
    } finally {
      if (room.current === active) setMicBusy(false);
    }
  }

  function leave() {
    generation.current++;
    joining.current = false;
    const active = room.current;
    room.current = null;
    void active?.dispose().catch(() => undefined);
    audio.current?.replaceChildren();
    setState("disconnected");
    setPeople([]);
    setMuted(true);
    setMicBusy(false);
    setDevices([]);
    setDevicesOpen(false);
    setPlaybackBlocked(false);
  }

  async function selectDevice(device: string) {
    const active = room.current;
    if (!active) return;
    setDevicesOpen(false);
    try {
      if (!(await active.switchActiveDevice("audioinput", device))) throw Error();
      if (room.current === active) setDeviceId(device);
    } catch {
      if (room.current === active) setError("Could not switch microphone.");
    }
  }

  const errorPopover = error ? (
    <div className="voice-error-popover" role="alert">
      <span>{error}</span>
      <button type="button" aria-label="Dismiss voice error" onClick={() => setError("")}>
        <X size={13} />
      </button>
    </div>
  ) : null;

  if (state === "disconnected") {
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
            state === "connected" ? "is-live" : state.includes("reconnecting") ? "is-reconnecting" : ""
          }`}
        />
        {state === "connecting"
          ? "Joining…"
          : state.includes("reconnecting")
            ? "Reconnecting…"
            : "Voice"}
      </span>

      {state !== "connecting" && (
        <>
          <div className="voice-avatars" aria-label="Voice participants">
            {people.map((person) => (
              <span
                key={person.id}
                className={`voice-avatar ${person.speaking ? "is-speaking" : ""}`}
                title={`${person.name}${person.speaking ? " (speaking)" : ""}`}
              >
                {person.name.slice(0, 2).toUpperCase()}
              </span>
            ))}
          </div>

          {playbackBlocked && (
            <button type="button" className="voice-mic-btn" onClick={() => {
              if (room.current) void resumeAudio(room.current);
            }}>
              Enable audio
            </button>
          )}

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
            <div className="voice-device-wrap" onKeyDown={(event) => {
              if (event.key === "Escape" && devicesOpen) {
                event.stopPropagation();
                event.currentTarget.querySelector("button")?.focus();
                setDevicesOpen(false);
              }
            }}>
              <button
                type="button"
                className="voice-device-btn"
                aria-label="Select microphone"
                aria-expanded={devicesOpen}
                title="Select microphone"
                onClick={() => setDevicesOpen((v) => !v)}
              >
                <ChevronDown size={14} />
              </button>
              {devicesOpen && (
                <div className="voice-device-popover">
                  <label>
                    Microphone
                    <select
                      value={devices.some((device) => device.deviceId === deviceId) ? deviceId : devices[0]?.deviceId}
                      onChange={(e) => void selectDevice(e.target.value)}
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
        </>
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

      {errorPopover}
    </div>
  );
}
