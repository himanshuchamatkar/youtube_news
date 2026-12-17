"""
Remotion landscape motion-graphics video renderer.
Synthesizes per-scene Edge-TTS narration clips, builds frame-accurate audio manifests,
and renders full-screen 1920x1080 H.264 explainer videos with Remotion.
"""
import os
import sys
import json
import shutil
import subprocess
from typing import Dict, Any, List
from backend.app.services.google_tts import TTSService
from backend.app.video.audio_designer import AudioDesigner


class RemotionRenderer:
    def __init__(self):
        self.base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
        self.remotion_dir = os.path.join(self.base_dir, "remotion")
        self.tts = TTSService()
        self.audio_designer = AudioDesigner()

    def _resolve_ffprobe(self) -> str:
        candidates = [
            shutil.which("ffprobe"),
            os.path.join(self.base_dir, "ffmpeg", "ffprobe.exe"),
            os.path.join(self.remotion_dir, "node_modules", "@remotion", "compositor-win32-x64-msvc", "ffprobe.exe"),
            r"D:\StockShorts_USB_Ready\ffmpeg\ffprobe.exe",
            r"C:\ffmpeg\bin\ffprobe.exe",
        ]
        for c in candidates:
            if c and os.path.exists(c):
                return c
        return "ffprobe"

    def _pure_python_mp3_duration(self, path: str) -> float:
        """Zero-dependency pure-Python MPEG-1 Layer III frame duration parser."""
        bitrates_v1_l3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0]
        bitrates_v2_l3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0]
        sample_rates_v1 = [44100, 48000, 32000, 0]
        sample_rates_v2 = [22050, 24000, 16000, 0]
        sample_rates_v25 = [11025, 12000, 8000, 0]

        with open(path, "rb") as f:
            data = f.read()

        pos = 0
        # Skip ID3v2 header if present
        if len(data) >= 10 and data[:3] == b"ID3":
            size = ((data[6] & 0x7F) << 21) | ((data[7] & 0x7F) << 14) | ((data[8] & 0x7F) << 7) | (data[9] & 0x7F)
            pos = 10 + size

        total_sec = 0.0
        n = len(data)
        while pos + 4 <= n:
            if data[pos] == 0xFF and (data[pos + 1] & 0xE0) == 0xE0:
                b1, b2 = data[pos + 1], data[pos + 2]
                ver_id = (b1 >> 3) & 0x03
                layer = (b1 >> 1) & 0x03
                br_idx = (b2 >> 4) & 0x0F
                sr_idx = (b2 >> 2) & 0x03
                pad = (b2 >> 1) & 0x01

                if ver_id != 1 and layer == 1 and 0 < br_idx < 15 and sr_idx < 3:
                    if ver_id == 3:  # MPEG 1
                        br = bitrates_v1_l3[br_idx] * 1000
                        sr = sample_rates_v1[sr_idx]
                        samples = 1152
                    elif ver_id == 2:  # MPEG 2
                        br = bitrates_v2_l3[br_idx] * 1000
                        sr = sample_rates_v2[sr_idx]
                        samples = 576
                    else:  # MPEG 2.5
                        br = bitrates_v2_l3[br_idx] * 1000
                        sr = sample_rates_v25[sr_idx]
                        samples = 576

                    frame_len = int((samples / 8) * br / sr) + pad
                    if frame_len >= 4:
                        total_sec += samples / sr
                        pos += frame_len
                        continue
            pos += 1
        return total_sec

    def _get_mp3_duration(self, path: str) -> float:
        """Measure audio duration using ffprobe with pure-Python MP3 parser fallback."""
        ffprobe_bin = self._resolve_ffprobe()
        cmd = [
            ffprobe_bin, "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", path
        ]
        try:
            result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=True)
            return float(result.stdout.strip())
        except Exception:
            try:
                dur = self._pure_python_mp3_duration(path)
                if dur > 0:
                    return dur
            except Exception as e:
                print(f"RemotionRenderer: MP3 duration fallback failed for {path}: {e}")
            return 15.0

    async def render_long_video(
        self,
        job_id: str,
        long_script: Dict[str, Any],
        company: str,
        sector: str,
        voice_name: str,
        output_path: str,
        stage_callback: Any = None,
        video_format: str = "long",
    ) -> str:
        """Generate per-scene audio tracks, assemble context-aware props, render via Remotion (16:9 or 9:16), and master audio."""
        import time

        if not os.path.exists(os.path.join(self.remotion_dir, "src", "index.ts")):
            raise FileNotFoundError(f"Remotion project not found at {self.remotion_dir}")

        fps = 30
        target_width = 1080 if video_format == "short" else 1920
        target_height = 1920 if video_format == "short" else 1080
        scenes: List[Dict[str, Any]] = long_script.get("scenes", [])
        if not scenes:
            raise ValueError("Storyboard contains zero scenes to render.")

        audio_rel_dir = f"audio/{job_id}"
        audio_abs_dir = os.path.join(self.remotion_dir, "public", "audio", job_id)
        assets_abs_dir = os.path.join(self.remotion_dir, "public", "assets", job_id)
        os.makedirs(audio_abs_dir, exist_ok=True)
        os.makedirs(os.path.dirname(output_path), exist_ok=True)

        props_path = os.path.join(self.remotion_dir, f"props_{job_id}.json")
        raw_video_path = output_path.replace(".mp4", "_raw.mp4")

        # === STEP 1: Synthesize Per-Scene Voiceover Clips ===
        t_audio_start = time.time()
        if stage_callback:
            stage_callback("GENERATING_AUDIO", "INFO", f"Synthesizing {len(scenes)} scene voiceover tracks ({voice_name})...")

        manifest_scenes = []
        current_frame = 0
        total_audio_sec = 0.0

        try:
            import asyncio
            for idx, sc in enumerate(scenes):
                if idx > 0:
                    await asyncio.sleep(0.28)
                scene_id = sc.get("id") or f"scene_{idx + 1}"
                narration = (sc.get("narration") or sc.get("headline") or "").strip()
                filename = f"{idx + 1:02d}_{scene_id}.mp3"
                abs_mp3 = os.path.join(audio_abs_dir, filename)
                rel_mp3 = f"{audio_rel_dir}/{filename}"

                # Subtle natural pacing contrast: punchy hook (1.07x), clear explanation (1.02x)
                rate = 1.07 if idx == 0 or sc.get("layout") in ("kinetic_hook", "hero_stat") else 1.02
                await self.tts.generate_narration(
                    text=narration,
                    output_path=abs_mp3,
                    voice_name=voice_name,
                    speaking_rate=rate,
                )

                dur_sec = self._get_mp3_duration(abs_mp3)
                total_audio_sec += dur_sec
                # Tight 0.25s breathing room between fast beats so cuts never drag
                duration_frames = max(int(round((dur_sec + 0.25) * fps)), 45)

                manifest_scenes.append({
                    "id": scene_id,
                    "file": rel_mp3,
                    "durationSec": round(dur_sec, 3),
                    "fromFrame": current_frame,
                    "durationInFrames": duration_frames,
                })
                current_frame += duration_frames

            t_audio_dur = time.time() - t_audio_start
            if stage_callback:
                stage_callback(
                    "GENERATING_AUDIO",
                    "SUCCESS",
                    f"Generated {len(scenes)} narration tracks ({current_frame / fps:.1f}s / {current_frame} frames)",
                    duration=t_audio_dur,
                )

            # === STEP 2: Prepare Dynamic Motion-Graphics Props ===
            t_vis_start = time.time()
            if stage_callback:
                stage_callback(
                    "GENERATING_VISUALS",
                    "INFO",
                    f"Building dynamic Remotion storyboard (Theme: {long_script.get('theme')}, Motif: {long_script.get('bgMotif')})...",
                )

            video_props = {
                "title": long_script.get("title", "News Analysis"),
                "company": company or "",
                "sector": sector or long_script.get("category", "News Briefing"),
                "channelName": "Global & Market News Desk",
                "theme": long_script.get("theme", "cyber_terminal"),
                "bgMotif": long_script.get("bgMotif", "grid_pulse"),
                "headerStyle": long_script.get("headerStyle", "editorial_badge"),
                "typographyStyle": long_script.get("typographyStyle", "modern_sans"),
                "transitionStyle": long_script.get("transitionStyle", "fade"),
                "category": long_script.get("category", "BUSINESS_CORPORATE"),
                "width": target_width,
                "height": target_height,
                "disclaimer": long_script.get("disclaimer", "This content is for informational purposes only."),
                "fps": fps,
                "totalFrames": current_frame,
                "scenes": scenes,
                "manifestScenes": manifest_scenes,
            }

            with open(props_path, "w", encoding="utf-8") as f:
                json.dump(video_props, f, indent=2)

            t_vis_dur = time.time() - t_vis_start
            layout_seq = " -> ".join(s.get("layout", "card") for s in scenes)
            if stage_callback:
                stage_callback(
                    "GENERATING_VISUALS",
                    "SUCCESS",
                    f"Prepared {len(scenes)} context-aware {target_width}x{target_height} scenes: {layout_seq}",
                    duration=t_vis_dur,
                )

            # === STEP 3: Render Video via Remotion ===
            t_rend_start = time.time()
            if stage_callback:
                stage_callback(
                    "RENDERING",
                    "INFO",
                    f"Rendering {target_width}x{target_height} @ {fps}fps motion-graphics video ({current_frame} frames) via Remotion...",
                )

            npx_bin = "npx.cmd" if sys.platform == "win32" else "npx"
            cmd = [
                npx_bin, "remotion", "render",
                "src/index.ts", "DynamicExplainer",
                os.path.abspath(raw_video_path),
                f"--props={os.path.abspath(props_path)}",
                "--codec=h264",
                "--hardware-acceleration=if-possible",
                "--gl=angle",
                "--concurrency=2",
            ]

            print(f"RemotionRenderer: Running {' '.join(cmd)} in {self.remotion_dir}")
            proc = subprocess.run(
                cmd,
                cwd=self.remotion_dir,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
            )
            if proc.returncode != 0:
                err_tail = (proc.stderr or proc.stdout or "")[-1500:]
                raise RuntimeError(f"Remotion render failed (exit {proc.returncode}): {err_tail}")

            # === STEP 4: Mix Mood-Matched Background Music, Transition SFX & Broadcast Loudnorm ===
            scene_cut_secs = [round(ms["fromFrame"] / fps, 2) for ms in manifest_scenes[1:]]
            editorial_tone = long_script.get("editorialTone", "diplomatic_map")
            total_dur_sec = current_frame / fps
            ok_master, master_msg = self.audio_designer.master_video_audio(
                input_video_path=raw_video_path,
                output_video_path=output_path,
                editorial_tone=editorial_tone,
                scene_start_secs=scene_cut_secs,
                video_duration_sec=total_dur_sec,
            )
            if ok_master:
                print(f"RemotionRenderer: {master_msg}")
                if os.path.exists(raw_video_path):
                    try:
                        os.remove(raw_video_path)
                    except Exception:
                        pass
            else:
                print(f"RemotionRenderer: Audio master fallback ({master_msg}), using Remotion direct audio.")
                shutil.move(raw_video_path, output_path)

            t_rend_dur = time.time() - t_rend_start
            if stage_callback:
                stage_callback(
                    "RENDERING",
                    "SUCCESS",
                    f"Rendered {target_width}x{target_height} production video ({total_dur_sec:.1f}s) · {master_msg if ok_master else 'Direct Mix'}",
                    duration=t_rend_dur,
                )

            return output_path

        finally:
            # Cleanup temporary per-job audio, visual assets & props json
            for d in (audio_abs_dir, assets_abs_dir):
                if os.path.exists(d):
                    try:
                        shutil.rmtree(d, ignore_errors=True)
                    except Exception:
                        pass
            if os.path.exists(props_path):
                try:
                    os.remove(props_path)
                except Exception:
                    pass
            if os.path.exists(raw_video_path):
                try:
                    os.remove(raw_video_path)
                except Exception:
                    pass
