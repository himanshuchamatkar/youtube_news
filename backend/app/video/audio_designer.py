import math
import os
import shutil
import subprocess
import wave
from typing import Dict, List, Optional, Tuple

import numpy as np


TONE_MUSIC_PROFILES: Dict[str, Dict[str, object]] = {
    "bullish_growth": {
        "chords": [(261.63, 329.63, 392.00), (293.66, 369.99, 440.00), (329.63, 392.00, 493.88), (261.63, 329.63, 392.00)],
        "pulse_hz": 2.0,
        "brightness": 0.14,
        "label": "Uplifting Corporate Ambient",
    },
    "cautionary_crash": {
        "chords": [(220.00, 261.63, 329.63), (196.00, 233.08, 293.66), (174.61, 207.65, 261.63), (164.81, 196.00, 246.94)],
        "pulse_hz": 1.2,
        "brightness": 0.08,
        "label": "Cautionary Analytical Pulse",
    },
    "urgent_breaking": {
        "chords": [(220.00, 329.63, 440.00), (233.08, 349.23, 466.16), (220.00, 329.63, 440.00), (196.00, 293.66, 392.00)],
        "pulse_hz": 2.8,
        "brightness": 0.16,
        "label": "Breaking News Tension Bed",
    },
    "diplomatic_map": {
        "chords": [(246.94, 293.66, 369.99), (220.00, 293.66, 329.63), (196.00, 246.94, 293.66), (220.00, 261.63, 329.63)],
        "pulse_hz": 1.0,
        "brightness": 0.09,
        "label": "Documentary World Briefing",
    },
    "tech_showcase": {
        "chords": [(261.63, 392.00, 493.88), (293.66, 440.00, 523.25), (246.94, 369.99, 493.88), (261.63, 392.00, 523.25)],
        "pulse_hz": 2.2,
        "brightness": 0.18,
        "label": "Futuristic Minimal Synth",
    },
    "sports_dynamic": {
        "chords": [(293.66, 369.99, 440.00), (329.63, 415.30, 493.88), (349.23, 440.00, 523.25), (293.66, 369.99, 440.00)],
        "pulse_hz": 2.6,
        "brightness": 0.17,
        "label": "Arena Momentum Bed",
    },
    "investigative_deep": {
        "chords": [(196.00, 233.08, 293.66), (174.61, 220.00, 261.63), (185.00, 220.00, 277.18), (196.00, 233.08, 293.66)],
        "pulse_hz": 0.9,
        "brightness": 0.07,
        "label": "Deep Investigative Pad",
    },
    "crypto_volatile": {
        "chords": [(246.94, 369.99, 440.00), (220.00, 329.63, 415.30), (261.63, 392.00, 493.88), (246.94, 369.99, 440.00)],
        "pulse_hz": 2.4,
        "brightness": 0.16,
        "label": "Digital Ledger Arpeggio",
    },
}


class AudioDesigner:
    """
    Production audio engine:
    - Generates copyright-free, mood-matched ambient background beds and crisp UI transition SFX.
    - Mixes narration + ducked music + scene-transition SFX using FFmpeg.
    - Normalizes output to broadcast loudness (EBU R128: -14 LUFS / -1.5 dBTP).
    """

    def __init__(self, cache_dir: Optional[str] = None):
        root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
        self.cache_dir = cache_dir or os.path.join(root_dir, "assets", "audio_cache")
        os.makedirs(self.cache_dir, exist_ok=True)
        self.sample_rate = 44100
        self.ffmpeg_bin = self._resolve_ffmpeg()

    def _resolve_ffmpeg(self) -> str:
        project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
        candidates = [
            os.path.join(project_root, "remotion", "node_modules", "@remotion", "compositor-win32-x64-msvc", "ffmpeg.exe"),
            os.path.join(project_root, "ffmpeg", "ffmpeg.exe"),
            r"D:\StockShorts_USB_Ready\ffmpeg\ffmpeg.exe",
            shutil.which("ffmpeg") or "",
        ]
        for path in candidates:
            if path and os.path.exists(path):
                return path
        return "ffmpeg"

    def _write_wav(self, filepath: str, mono_samples: np.ndarray) -> str:
        clipped = np.clip(mono_samples, -0.95, 0.95)
        pcm = (clipped * 32767.0).astype(np.int16)
        with wave.open(filepath, "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(self.sample_rate)
            wf.writeframes(pcm.tobytes())
        return filepath

    def ensure_background_music(self, tone: str = "diplomatic_map", loop_sec: float = 24.0) -> str:
        safe_tone = tone if tone in TONE_MUSIC_PROFILES else "diplomatic_map"
        out_path = os.path.join(self.cache_dir, f"bg_{safe_tone}.wav")
        if os.path.exists(out_path) and os.path.getsize(out_path) > 4096:
            return out_path

        profile = TONE_MUSIC_PROFILES[safe_tone]
        chords = profile["chords"]
        pulse_hz = float(profile["pulse_hz"])
        brightness = float(profile["brightness"])

        n_samples = int(loop_sec * self.sample_rate)
        t = np.linspace(0.0, loop_sec, n_samples, endpoint=False)
        chord_dur = loop_sec / len(chords)
        audio = np.zeros(n_samples, dtype=np.float64)

        for idx, (f1, f2, f3) in enumerate(chords):
            start_i = int(idx * chord_dur * self.sample_rate)
            end_i = int((idx + 1) * chord_dur * self.sample_rate) if idx < len(chords) - 1 else n_samples
            seg_t = t[start_i:end_i] - (idx * chord_dur)
            seg_len = len(seg_t)
            if seg_len == 0:
                continue

            # Warm pad with gentle harmonic shimmer
            pad = (
                0.45 * np.sin(2.0 * math.pi * (f1 * 0.5) * seg_t)
                + 0.30 * np.sin(2.0 * math.pi * f1 * seg_t)
                + 0.25 * np.sin(2.0 * math.pi * f2 * seg_t)
                + 0.20 * np.sin(2.0 * math.pi * f3 * seg_t)
                + brightness * np.sin(2.0 * math.pi * (f3 * 2.0) * seg_t)
            )
            # Subtle rhythmic pulse
            pulse = 0.72 + 0.28 * np.sin(2.0 * math.pi * pulse_hz * seg_t)
            # Smooth crossfade envelope at chord edges for seamless loop
            fade_len = min(int(0.35 * self.sample_rate), seg_len // 4)
            env = np.ones(seg_len, dtype=np.float64)
            if fade_len > 0:
                env[:fade_len] = np.linspace(0.25, 1.0, fade_len)
                env[-fade_len:] = np.linspace(1.0, 0.25, fade_len)

            audio[start_i:end_i] = pad * pulse * env * 0.22

        return self._write_wav(out_path, audio)

    def ensure_transition_sfx(self) -> str:
        """Subtle crisp soft-swoosh SFX (<0.28s) suitable for editorial scene changes."""
        out_path = os.path.join(self.cache_dir, "transition_soft.wav")
        if os.path.exists(out_path) and os.path.getsize(out_path) > 1024:
            return out_path

        dur = 0.26
        n = int(dur * self.sample_rate)
        t = np.linspace(0.0, dur, n, endpoint=False)
        # Rising soft tone + gentle filtered noise puff
        freq = 320.0 + 480.0 * (t / dur)
        sine_part = np.sin(2.0 * math.pi * np.cumsum(freq) / self.sample_rate) * 0.35
        rng = np.random.default_rng(42)
        noise = rng.normal(0.0, 0.12, n)
        # Simple 5-tap moving average softens harsh high frequencies
        kernel = np.ones(9) / 9.0
        soft_noise = np.convolve(noise, kernel, mode="same")
        env = np.sin(math.pi * (t / dur)) ** 1.6
        sfx = (sine_part + soft_noise) * env * 0.28
        return self._write_wav(out_path, sfx)

    def _build_music_and_sfx_bed(
        self,
        tone: str,
        scene_start_secs: List[float],
        total_duration_sec: float,
        out_wav_path: str,
    ) -> Tuple[str, int]:
        """Composes a full-length ambient bed + scene transition SFX in pure NumPy."""
        bg_path = self.ensure_background_music(tone)
        sfx_path = self.ensure_transition_sfx()

        with wave.open(bg_path, "rb") as wf:
            bg_pcm = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float64) / 32767.0
        with wave.open(sfx_path, "rb") as wf:
            sfx_pcm = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float64) / 32767.0

        total_samples = max(int(math.ceil(total_duration_sec * self.sample_rate)), self.sample_rate * 2)
        if len(bg_pcm) == 0:
            bed = np.zeros(total_samples, dtype=np.float64)
        else:
            reps = int(math.ceil(total_samples / len(bg_pcm)))
            bed = np.tile(bg_pcm, reps)[:total_samples] * 0.36  # Subtle underscore bed below voice

        # Gentle fade-in and fade-out on bed
        fade_in = min(int(1.2 * self.sample_rate), total_samples // 4)
        fade_out = min(int(1.8 * self.sample_rate), total_samples // 4)
        if fade_in > 0:
            bed[:fade_in] *= np.linspace(0.0, 1.0, fade_in)
        if fade_out > 0:
            bed[-fade_out:] *= np.linspace(1.0, 0.0, fade_out)

        valid_cuts = [round(t, 2) for t in (scene_start_secs or []) if 2.0 <= t < max(total_duration_sec - 2.0, 2.5)]
        if len(valid_cuts) > 8:
            step = max(1, len(valid_cuts) // 8)
            valid_cuts = valid_cuts[::step][:8]

        sfx_count = 0
        for cut_sec in valid_cuts:
            pos = int(cut_sec * self.sample_rate)
            end = min(pos + len(sfx_pcm), total_samples)
            if pos < total_samples and end > pos:
                bed[pos:end] += sfx_pcm[: end - pos] * 0.65
                sfx_count += 1

        self._write_wav(out_wav_path, bed)
        return out_wav_path, sfx_count

    def master_video_audio(
        self,
        input_video_path: str,
        output_video_path: str,
        editorial_tone: str = "diplomatic_map",
        scene_start_secs: Optional[List[float]] = None,
        video_duration_sec: float = 60.0,
    ) -> Tuple[bool, str]:
        """
        Mixes mood-matched background music + subtle transition SFX + broadcast loudnorm (-14 LUFS)
        onto an already-rendered Remotion MP4 (preserving H.264 video stream via -c:v copy).
        """
        if not os.path.exists(input_video_path):
            return False, f"Input video not found: {input_video_path}"

        bed_wav = os.path.join(self.cache_dir, f"bed_{os.getpid()}.wav")
        _, sfx_count = self._build_music_and_sfx_bed(
            tone=editorial_tone,
            scene_start_secs=scene_start_secs or [],
            total_duration_sec=max(video_duration_sec, 5.0),
            out_wav_path=bed_wav,
        )

        # Uses ONLY universal FFmpeg filters supported even on minimal builds (aresample, volume, amix, loudnorm)
        filter_complex = (
            "[0:a]aresample=44100,volume=1.0[voice];"
            "[1:a]aresample=44100,volume=0.85[bed];"
            "[voice][bed]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[aout]"
        )

        cmd = [
            self.ffmpeg_bin,
            "-y",
            "-i", input_video_path,
            "-i", bed_wav,
            "-filter_complex", filter_complex,
            "-map", "0:v:0",
            "-map", "[aout]",
            "-c:v", "copy",
            "-c:a", "aac",
            "-b:a", "192k",
            "-shortest",
            output_video_path,
        ]

        try:
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=180)
            if proc.returncode == 0 and os.path.exists(output_video_path) and os.path.getsize(output_video_path) > 10000:
                profile_label = TONE_MUSIC_PROFILES.get(editorial_tone, {}).get("label", "Ambient Bed")
                return True, f"Audio mastered ({profile_label}, {sfx_count} transition SFX, -14 LUFS)"
            return False, f"FFmpeg audio master failed: {proc.stderr[-300:]}"
        except Exception as e:
            return False, f"Audio mastering error: {e}"
        finally:
            if os.path.exists(bed_wav):
                try:
                    os.remove(bed_wav)
                except Exception:
                    pass
