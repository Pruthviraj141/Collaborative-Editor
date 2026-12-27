#!/usr/bin/env python3
"""
Synthesize studio-quality narration (Kokoro-82M ONNX with edge-tts fallback),
extract exact millisecond word timestamps via faster-whisper (int8 CPU),
generate a subtle ambient synth bed, and output Remotion-aligned per-scene timing JSON.
"""

import asyncio
import json
import os
import subprocess
import sys

FPS = 60
TRANSITION_FRAMES = 16  # 0.27s overlap in TransitionSeries
AUDIO_LEAD_FRAMES = 6   # 0.10s lead after scene transition starts

SCENES = [
    {
        "id": "hook",
        "text": "Stop juggling three tabs just to explain one idea. Meet WriterFlow.",
    },
    {
        "id": "collab",
        "text": "Share a single link and write together in real time. Zero signup wall, live cursors in sync.",
    },
    {
        "id": "voice",
        "text": "Join built-in voice right inside your document, and keep talking seamlessly as you jump straight into diagrams.",
    },
    {
        "id": "diagrams",
        "text": "Sketch with Smart Pen to turn rough strokes into clean shapes, resize smoothly, and switch themes your own way.",
    },
    {
        "id": "outro",
        "text": "Write, sketch, and talk together in one fast workspace. Try WriterFlow today.",
    },
]


def synth_kokoro(text: str, out_mp3: str, model_dir: str, voice: str = "af_heart"):
    import soundfile as sf
    from kokoro_onnx import Kokoro

    model_path = os.path.join(model_dir, "kokoro-v1.0.onnx")
    voices_path = os.path.join(model_dir, "voices-v1.0.bin")
    kokoro = Kokoro(model_path, voices_path)
    samples, sample_rate = kokoro.create(text, voice=voice, speed=1.08, lang="en-us")
    wav_path = out_mp3 + ".wav"
    sf.write(wav_path, samples, sample_rate)
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            wav_path,
            "-af",
            "loudnorm=I=-16:TP=-1.5:LRA=7",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "192k",
            out_mp3,
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    os.remove(wav_path)


async def synth_edge_tts(text: str, out_mp3: str, voice: str = "en-IN-NeerjaNeural"):
    import edge_tts

    comm = edge_tts.Communicate(text, voice, rate="+6%")
    await comm.save(out_mp3)


def decode_16k_mono(mp3_path: str):
    import numpy as np

    pcm = subprocess.check_output(
        [
            "ffmpeg",
            "-y",
            "-i",
            mp3_path,
            "-f",
            "f32le",
            "-acodec",
            "pcm_f32le",
            "-ac",
            "1",
            "-ar",
            "16000",
            "pipe:1",
        ],
        stderr=subprocess.DEVNULL,
    )
    return np.frombuffer(pcm, dtype=np.float32).copy()


def probe_duration(path: str) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            path,
        ],
        text=True,
    ).strip()
    return float(out)


def build_ambient_bed(total_sec: float, out_mp3: str):
    """Create a subtle, warm Cmaj9 ambient pad cleanly ducked for voiceover background."""
    fade_out_start = max(1.0, total_sec - 1.8)
    expr = (
        "0.22*sin(2*PI*130.81*t) + "
        "0.18*sin(2*PI*196.00*t) + "
        "0.15*sin(2*PI*246.94*t) + "
        "0.12*sin(2*PI*293.66*t) + "
        "0.08*sin(2*PI*329.63*t)"
    )
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "lavfi",
            "-i",
            f"aevalsrc='{expr}':s=44100:d={total_sec:.2f}",
            "-af",
            f"lowpass=f=680,tremolo=f=0.35:d=0.25,afade=t=in:st=0:d=1.2,afade=t=out:st={fade_out_start:.2f}:d=1.8,volume=0.22",
            "-c:a",
            "libmp3lame",
            "-b:a",
            "160k",
            out_mp3,
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )


async def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    audio_dir = os.path.join(root, "public", "audio")
    src_dir = os.path.join(root, "src")
    model_dir = os.environ.get("KOKORO_MODEL_DIR", os.path.join(root, ".models"))
    os.makedirs(audio_dir, exist_ok=True)

    use_kokoro = os.path.exists(os.path.join(model_dir, "kokoro-v1.0.onnx")) and os.path.exists(
        os.path.join(model_dir, "voices-v1.0.bin")
    )
    voice_name = os.environ.get("WF_DEMO_VOICE", "af_heart" if use_kokoro else "en-IN-NeerjaNeural")

    from faster_whisper import WhisperModel

    whisper = WhisperModel("base.en", device="cpu", compute_type="int8")

    scenes_out = []
    captions_out = []
    scene_start_frame = 0

    for idx, scene in enumerate(SCENES):
        mp3_path = os.path.join(audio_dir, f"{scene['id']}.mp3")
        if use_kokoro and voice_name.startswith(("af_", "am_", "bf_", "bm_")):
            try:
                synth_kokoro(scene["text"], mp3_path, model_dir, voice=voice_name)
            except Exception as err:
                print(f"Kokoro fallback to edge-tts for {scene['id']}: {err}", file=sys.stderr)
                await synth_edge_tts(scene["text"], mp3_path)
        else:
            await synth_edge_tts(scene["text"], mp3_path, voice=voice_name if "Neural" in voice_name else "en-IN-NeerjaNeural")

        dur_sec = probe_duration(mp3_path)
        pad_after_sec = 0.45 if idx < len(SCENES) - 1 else 0.95
        overlap_sec = (TRANSITION_FRAMES / FPS) if idx < len(SCENES) - 1 else 0.0
        total_scene_sec = (AUDIO_LEAD_FRAMES / FPS) + dur_sec + pad_after_sec + overlap_sec
        dur_frames = max(150, round(total_scene_sec * FPS))

        # Exact millisecond word transcription via faster-whisper on the actual generated audio
        audio_16k = decode_16k_mono(mp3_path)
        segments, _ = whisper.transcribe(audio_16k, word_timestamps=True, language="en")
        scene_audio_start_ms = ((scene_start_frame + AUDIO_LEAD_FRAMES) / FPS) * 1000.0
        raw_words = []
        for seg in segments:
            if seg.words:
                for w in seg.words:
                    raw_words.append(
                        {
                            "text": w.word,
                            "startMs": round(scene_audio_start_ms + float(w.start) * 1000.0),
                            "endMs": round(scene_audio_start_ms + max(float(w.start) + 0.06, float(w.end)) * 1000.0),
                            "timestampMs": round(scene_audio_start_ms + ((float(w.start) + float(w.end)) * 0.5) * 1000.0),
                            "confidence": round(float(w.probability), 3),
                        }
                    )

        if not raw_words:
            toks = scene["text"].split()
            step_ms = (dur_sec * 1000.0) / max(1, len(toks))
            for wi, tok in enumerate(toks):
                s_ms = round(scene_audio_start_ms + wi * step_ms)
                e_ms = round(scene_audio_start_ms + (wi + 1) * step_ms)
                raw_words.append(
                    {
                        "text": (" " if wi > 0 else "") + tok,
                        "startMs": s_ms,
                        "endMs": e_ms,
                        "timestampMs": round((s_ms + e_ms) * 0.5),
                        "confidence": 1.0,
                    }
                )
        else:
            # Ensure first word of scene has no leading space and subsequent words do
            raw_words[0]["text"] = raw_words[0]["text"].lstrip()

        captions_out.extend(raw_words)
        scenes_out.append(
            {
                "id": scene["id"],
                "audioFile": f"audio/{scene['id']}.mp3",
                "audioLeadFrames": AUDIO_LEAD_FRAMES,
                "durationInFrames": dur_frames,
                "startFrame": scene_start_frame,
                "audioDurSec": round(dur_sec, 3),
            }
        )
        scene_start_frame += dur_frames - (TRANSITION_FRAMES if idx < len(SCENES) - 1 else 0)

    total_frames = scene_start_frame
    total_sec = total_frames / FPS
    build_ambient_bed(total_sec + 0.5, os.path.join(audio_dir, "ambient-bed.mp3"))

    timings = {
        "fps": FPS,
        "voice": voice_name if use_kokoro else "en-IN-NeerjaNeural",
        "transitionFrames": TRANSITION_FRAMES,
        "totalDurationInFrames": total_frames,
        "scenes": scenes_out,
        "captions": captions_out,
    }
    timings_path = os.path.join(src_dir, "generated-timings.json")
    with open(timings_path, "w", encoding="utf-8") as f:
        json.dump(timings, f, indent=2)

    print(
        f"Generated {len(scenes_out)} synced scene audio clips ({voice_name}): "
        f"{total_sec:.2f}s ({total_frames} frames @ {FPS}fps), {len(captions_out)} exact whisper word captions."
    )


if __name__ == "__main__":
    asyncio.run(main())
