import os
from typing import Any, Dict, Optional
from PIL import Image, ImageDraw, ImageFont


TONE_ACCENT_RGB = {
    "bullish_growth": (16, 185, 129),
    "cautionary_crash": (244, 63, 94),
    "urgent_breaking": (239, 68, 68),
    "tech_showcase": (56, 189, 248),
    "diplomatic_map": (245, 158, 11),
    "sports_dynamic": (34, 197, 94),
    "crypto_volatile": (168, 85, 247),
    "investigative_deep": (250, 204, 21),
}


class ThumbnailGenerator:
    """Renders crisp 1280x720 high-CTR YouTube thumbnails using real story visuals."""

    def _load_font(self, size: int, bold: bool = True) -> ImageFont.FreeTypeFont:
        candidates = [
            r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf",
            r"C:\Windows\Fonts\arialbd.ttf" if bold else r"C:\Windows\Fonts\arial.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        ]
        for path in candidates:
            if os.path.exists(path):
                try:
                    return ImageFont.truetype(path, size)
                except Exception:
                    pass
        return ImageFont.load_default()

    def generate(
        self,
        output_path: str,
        title: str,
        category: str,
        editorial_tone: str,
        source_name: str,
        staged_assets: Optional[Dict[str, Any]] = None,
        remotion_public_dir: Optional[str] = None,
    ) -> Optional[str]:
        try:
            W, H = 1280, 720
            accent = TONE_ACCENT_RGB.get(editorial_tone, (250, 204, 21))
            canvas = Image.new("RGB", (W, H), (8, 13, 24))

            staged = staged_assets or {}
            bg_path = None
            for p in staged.get("photos", []):
                if p.get("local_path") and os.path.exists(p["local_path"]):
                    bg_path = p["local_path"]
                    break
            if not bg_path and (staged.get("geo_map") or {}).get("local_path"):
                bg_path = staged["geo_map"]["local_path"]

            if bg_path:
                try:
                    with Image.open(bg_path) as bg_im:
                        bg_rgb = bg_im.convert("RGB")
                        # Center-crop to 16:9 and resize
                        bw, bh = bg_rgb.size
                        target_r = W / H
                        cur_r = bw / max(bh, 1)
                        if cur_r > target_r:
                            new_w = int(bh * target_r)
                            left = (bw - new_w) // 2
                            bg_rgb = bg_rgb.crop((left, 0, left + new_w, bh))
                        else:
                            new_h = int(bw / target_r)
                            top = (bh - new_h) // 2
                            bg_rgb = bg_rgb.crop((0, top, bw, top + new_h))
                        bg_rgb = bg_rgb.resize((W, H), Image.Resampling.LANCZOS)
                        canvas = bg_rgb
                except Exception:
                    pass

            # Dramatic left-to-right dark gradient overlay so text pops cleanly
            overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            ov_draw = ImageDraw.Draw(overlay)
            for x in range(W):
                alpha = int(235 - (x / W) * 105)
                ov_draw.line([(x, 0), (x, H)], fill=(7, 11, 20, alpha))
            canvas = Image.alpha_composite(canvas.convert("RGBA"), overlay).convert("RGB")

            draw = ImageDraw.Draw(canvas)
            # Accent left bar
            draw.rectangle([0, 0, 18, H], fill=accent)

            # Top badge pill
            badge_text = f"{category.replace('_', ' ').upper()}  ·  {(source_name or 'LIVE').upper()}"
            font_badge = self._load_font(30, bold=True)
            draw.rounded_rectangle([54, 48, min(W - 60, 54 + len(badge_text) * 20 + 40), 104], radius=14, fill=accent)
            draw.text((76, 58), badge_text, font=font_badge, fill=(6, 10, 19))

            # Punch 3-line bold headline (max ~6-8 words for mobile readability)
            short_words = (title or "Breaking News").split(" | ")[0].split()[:9]
            lines = []
            cur = []
            for w in short_words:
                cur.append(w)
                if len(" ".join(cur)) >= 16 or len(cur) >= 3:
                    lines.append(" ".join(cur))
                    cur = []
            if cur:
                lines.append(" ".join(cur))
            lines = lines[:3]

            font_title = self._load_font(84, bold=True)
            y_pos = 165
            for idx, ln in enumerate(lines):
                color = accent if idx == len(lines) - 1 else (248, 250, 252)
                draw.text((58, y_pos + 4), ln, font=font_title, fill=(0, 0, 0))
                draw.text((54, y_pos), ln, font=font_title, fill=color)
                y_pos += 105

            # Stamp entity logo or country flags on right bottom card
            badges = (staged.get("logos", [])[:1] + staged.get("flags", [])[:2])
            bx = W - 180
            for item in badges:
                lp = item.get("local_path")
                if lp and os.path.exists(lp):
                    try:
                        with Image.open(lp) as em:
                            em_rgba = em.convert("RGBA")
                            em_rgba.thumbnail((130, 100), Image.Resampling.LANCZOS)
                            ew, eh = em_rgba.size
                            pad_box = Image.new("RGBA", (ew + 24, eh + 24), (255, 255, 255, 238))
                            pad_box.paste(em_rgba, (12, 12), em_rgba)
                            canvas.paste(pad_box.convert("RGB"), (bx - ew - 10, H - eh - 68))
                            bx -= ew + 38
                    except Exception:
                        pass

            os.makedirs(os.path.dirname(output_path), exist_ok=True)
            canvas.save(output_path, "JPEG", quality=92)
            return output_path
        except Exception as e:
            print(f"ThumbnailGenerator warning: {e}")
            return None
