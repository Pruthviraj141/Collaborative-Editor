#!/usr/bin/env python3
"""Generate natural Indian-English female voiceover + exact 60fps scene & word timings."""

import asyncio
import json
import os
import subprocess
import sys
import tempfile

FPS = 60
TRANSITION_FRAMES = 18  # 0.30s overlap in TransitionSeries
GAP_SECONDS = 0.32

SCENES = [
    {
        "id": "tab-chaos",
        "text": "Whenever we plan a project, we open one tab for calling, one tab for diagrams, and another tab for writing. Why juggle three apps for one idea?",
    },
    {
        "id": "meet-writerflow",
        "text": "Meet WriterFlow. One calm workspace where your team writes docs, sketches systems, and talks live together.",
    },
    {
        "id": "voice-first",
        "text": "No separate meeting links needed. Just click Join Voice right inside your document, and keep talking smoothly even when you jump straight into diagrams.",
    },
    {
        "id": "smart-pen",
        "text": "Sketch naturally with Smart Pen. Your rough shapes and handwriting turn into clean diagrams automatically, with smooth resizing and light or dark canvas modes.",
    },
    {
        "id": "guest-share",
        "text": "Need quick feedback? Share one link. Anyone joins directly with zero login, and every edit syncs in real time.",
    },
    {
        "id": "outro",
        "text": "Write together. Sketch together. Talk live. Try WriterFlow today.",
    },
]


async def synth_scene(voice: str, text: str, out_mp3: str):
    import edge_tts

    communicate = edge_tts.Communicate(text, voice, rate="+4%")
    words = []
    with open(out_mp3, "wb") as audio_file:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_file.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start_s = chunk["offset"] / 10_000_000.0
                dur_s = chunk["duration"] / 10_000_000.0
                words.append(
                    {
                        "text": chunk["text"],
                        "startSec": round(start_s, 3),
                        "endSec": round(start_s + dur_s, 3),
                    }
                )
    return words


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


async def main():
    preferred_voice = os.environ.get("WF_DEMO_VOICE", "en-IN-NeerjaExpressiveNeural")
    fallback_voice = "en-IN-NeerjaNeural"

    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    public_dir = os.path.join(root, "public")
    src_dir = os.path.join(root, "src")
    os.makedirs(public_dir, exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        voice = preferred_voice
        # Quick probe on first scene to verify preferred voice availability
        first_mp3 = os.path.join(tmp, "scene-0.mp3")
        try:
            first_words = await synth_scene(voice, SCENES[0]["text"], first_mp3)
        except Exception as err:
            print(f"Preferred voice {voice} failed ({err}); falling back to {fallback_voice}", file=sys.stderr)
            voice = fallback_voice
            first_words = await synth_scene(voice, SCENES[0]["text"], first_mp3)

        scene_clips = []
        cursor_sec = 0.0
        all_captions = []

        for idx, scene in enumerate(SCENES):
            mp3_path = os.path.join(tmp, f"scene-{idx}.mp3")
            words = first_words if idx == 0 else await synth_scene(voice, scene["text"], mp3_path)
            raw_dur = probe_duration(mp3_path)
            # Pad each scene slightly for visual breathing room + transition overlap
            pad_after = GAP_SECONDS + (0.65 if idx == len(SCENES) - 1 else 0.18)
            total_scene_sec = raw_dur + pad_after + (TRANSITION_FRAMES / FPS if idx < len(SCENES) - 1 else 0.0)
            dur_frames = max(120, round(total_scene_sec * FPS))

            if not words:
                # Fallback uniform word distribution if boundary events were omitted
                toks = scene["text"].split()
                step = raw_dur / max(1, len(toks))
                words = [
                    {
                        "text": tok,
                        "startSec": round(i * step, 3),
                        "endSec": round((i + 1) * step, 3),
                    }
                    for i, tok in enumerate(toks)
                ]

            for w in words:
                all_captions.append(
                    {
                        "sceneId": scene["id"],
                        "text": w["text"],
                        "startFrame": round((cursor_sec + w["startSec"]) * FPS),
                        "endFrame": round((cursor_sec + w["endSec"]) * FPS),
                    }
                )

            scene_clips.append(
                {
                    "id": scene["id"],
                    "mp3": mp3_path,
                    "audioDur": raw_dur,
                    "durationInFrames": dur_frames,
                    "startFrame": round(cursor_sec * FPS),
                    "padAfter": total_scene_sec - raw_dur - (TRANSITION_FRAMES / FPS if idx < len(SCENES) - 1 else 0.0),
                }
            )
            effective_step = total_scene_sec - (TRANSITION_FRAMES / FPS if idx < len(SCENES) - 1 else 0.0)
            cursor_sec += effective_step

        # Build padded audio track matching exact scene starts
        inputs = []
        filter_parts = []
        for idx, clip in enumerate(scene_clips):
            inputs.extend(["-i", clip["mp3"]])
            delay_ms = round((clip["startFrame"] / FPS) * 1000)
            filter_parts.append(f"[{idx}:a]adelay={delay_ms}|{delay_ms}[a{idx}]")

        mix_inputs = "".join(f"[a{i}]" for i in range(len(scene_clips)))
        filter_parts.append(
            f"{mix_inputs}amix=inputs={len(scene_clips)}:duration=longest:normalize=0,apad=pad_dur=1.0[out]"
        )

        voiceover_out = os.path.join(public_dir, "voiceover.mp3")
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                *inputs,
                "-filter_complex",
                ";".join(filter_parts),
                "-map",
                "[out]",
                "-c:a",
                "libmp3lame",
                "-b:a",
                "192k",
                "-t",
                f"{cursor_sec + 0.1:.3f}",
                voiceover_out,
            ],
            check=True,
        )

        timings = {
            "fps": FPS,
            "voice": voice,
            "transitionFrames": TRANSITION_FRAMES,
            "totalDurationInFrames": round(cursor_sec * FPS),
            "scenes": [
                {
                    "id": c["id"],
                    "durationInFrames": c["durationInFrames"],
                    "startFrame": c["startFrame"],
                }
                for c in scene_clips
            ],
            "captions": all_captions,
        }
        timings_path = os.path.join(src_dir, "generated-timings.json")
        with open(timings_path, "w", encoding="utf-8") as f:
            json.dump(timings, f, indent=2)

        print(
            f"Generated {voiceover_out} using {voice}: "
            f"{cursor_sec:.2f}s ({timings['totalDurationInFrames']} frames @ {FPS}fps), "
            f"{len(all_captions)} timed words."
        )


if __name__ == "__main__":
    asyncio.run(main())

