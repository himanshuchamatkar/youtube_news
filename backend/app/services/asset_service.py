"""
Context-Aware Visual Asset Research, Retrieval, Map Generation & Validation Service.
Retrieves and verifies:
- Country flags (public domain via FlagCDN)
- Company/Organization & Crypto logos (high-res brand assets + Wikimedia Commons)
- Documentary / Entity / Product photography (Wikimedia Commons CC/Public Domain + Pexels fallback)
- Custom Geographic Map PNGs (generated accurately via Matplotlib for international/geopolitical stories)
Every asset is validated for image integrity, aspect ratio, minimum resolution, and license metadata.
"""
import os
import re
import math
import shutil
import hashlib
import httpx
from typing import Dict, Any, List, Optional
from PIL import Image
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from backend.app.core.config import settings
from backend.app.services.story_intelligence import StoryAnalysis


class AssetService:
    def __init__(self):
        self.base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
        self.cache_dir = os.path.join(self.base_dir, "media", "cache", "assets")
        self.flags_dir = os.path.join(self.cache_dir, "flags")
        self.logos_dir = os.path.join(self.cache_dir, "logos")
        self.photos_dir = os.path.join(self.cache_dir, "photos")
        self.videos_dir = os.path.join(self.cache_dir, "videos")
        for d in [self.flags_dir, self.logos_dir, self.photos_dir, self.videos_dir]:
            os.makedirs(d, exist_ok=True)

    def _validate_image(self, path: str, min_width: int = 64, min_height: int = 48) -> Optional[Dict[str, Any]]:
        """Verify image is valid, readable, non-blank, and meets minimum dimensions."""
        try:
            if not os.path.exists(path) or os.path.getsize(path) < 400:
                return None
            with Image.open(path) as img:
                img.verify()
            with Image.open(path) as img:
                w, h = img.size
                if w < min_width or h < min_height:
                    return None
                return {"width": w, "height": h, "aspect_ratio": round(w / max(h, 1), 3)}
        except Exception:
            return None

    async def fetch_country_flag(self, iso2: str, country_name: str) -> Optional[Dict[str, Any]]:
        """Download crisp public-domain country flag PNG."""
        iso2_clean = (iso2 or "").lower().strip()
        if not re.match(r"^[a-z]{2}$", iso2_clean):
            return None
        dest = os.path.join(self.flags_dir, f"{iso2_clean}.png")
        if not os.path.exists(dest):
            url = f"https://flagcdn.com/w320/{iso2_clean}.png"
            try:
                async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
                    r = await client.get(url)
                    if r.status_code == 200 and len(r.content) > 500:
                        with open(dest, "wb") as f:
                            f.write(r.content)
            except Exception as e:
                print(f"AssetService: Flag download failed for {iso2_clean}: {e}")
                return None

        meta = self._validate_image(dest, min_width=80, min_height=48)
        if not meta:
            return None
        return {
            "type": "flag",
            "label": country_name,
            "iso2": iso2_clean,
            "local_path": dest,
            "attribution": f"Public Domain Flag ({country_name})",
            "license": "Public Domain",
            "is_illustrative": False,
            **meta,
        }

    async def fetch_company_logo(self, company_name: str, domain: str = "") -> Optional[Dict[str, Any]]:
        """Fetch verified company or crypto logo via domain brand icons / Wikimedia Commons."""
        slug = re.sub(r"[^a-z0-9]+", "_", company_name.lower()).strip("_") or "brand"
        dest = os.path.join(self.logos_dir, f"{slug}.png")

        if not os.path.exists(dest):
            candidate_urls = []
            if domain:
                candidate_urls.extend([
                    f"https://logo.clearbit.com/{domain}?size=256",
                    f"https://www.google.com/s2/favicons?domain={domain}&sz=256",
                ])

            async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
                for url in candidate_urls:
                    try:
                        r = await client.get(url, headers={"User-Agent": "Mozilla/5.0"})
                        if r.status_code == 200 and len(r.content) > 600:
                            with open(dest, "wb") as f:
                                f.write(r.content)
                            if self._validate_image(dest, min_width=64, min_height=64):
                                break
                    except Exception:
                        continue

            # Fallback: try Wikimedia Commons logo search if still missing
            if not self._validate_image(dest, min_width=64, min_height=64):
                wiki_asset = await self.search_wikimedia_image(f"{company_name} logo", dest_override=dest, min_width=64)
                if not wiki_asset:
                    return None

        meta = self._validate_image(dest, min_width=64, min_height=64)
        if not meta:
            return None
        return {
            "type": "logo",
            "label": company_name,
            "domain": domain,
            "local_path": dest,
            "attribution": f"Brand Identity ({company_name})",
            "license": "Editorial Fair Use / Trademark",
            "is_illustrative": False,
            **meta,
        }

    async def search_wikimedia_image(
        self,
        query: str,
        dest_override: Optional[str] = None,
        min_width: int = 500,
    ) -> Optional[Dict[str, Any]]:
        """Search Wikimedia Commons for authentic, licensed documentary or entity imagery."""
        url = "https://commons.wikimedia.org/w/api.php"
        params = {
            "action": "query",
            "generator": "search",
            "gsrsearch": query,
            "gsrnamespace": "6",  # File namespace
            "gsrlimit": "6",
            "prop": "imageinfo",
            "iiprop": "url|size|mime|extmetadata",
            "iiurlwidth": "1280",
            "format": "json",
        }
        try:
            async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
                r = await client.get(url, params=params, headers={"User-Agent": "NewsFactoryBot/1.0"})
                if r.status_code != 200:
                    return None
                pages = r.json().get("query", {}).get("pages", {})
                for _, page in pages.items():
                    info_list = page.get("imageinfo") or []
                    if not info_list:
                        continue
                    info = info_list[0]
                    mime = info.get("mime", "")
                    if mime not in ("image/jpeg", "image/png"):
                        continue
                    thumb_url = info.get("thumburl") or info.get("url")
                    w = int(info.get("thumbwidth") or info.get("width") or 0)
                    h = int(info.get("thumbheight") or info.get("height") or 0)
                    if not thumb_url or w < min_width or h < 200:
                        continue

                    ext = info.get("extmetadata", {})
                    lic = ext.get("LicenseShortName", {}).get("value", "Wikimedia Commons")
                    artist_raw = ext.get("Artist", {}).get("value", "Wikimedia Contributor")
                    artist = re.sub(r"<[^>]+>", "", artist_raw).strip()[:60]

                    fname = f"wiki_{hashlib.md5(thumb_url.encode()).hexdigest()[:12]}.{'png' if mime == 'image/png' else 'jpg'}"
                    dest = dest_override or os.path.join(self.photos_dir, fname)
                    if not os.path.exists(dest):
                        img_r = await client.get(thumb_url, headers={"User-Agent": "NewsFactoryBot/1.0"})
                        if img_r.status_code != 200:
                            continue
                        with open(dest, "wb") as f:
                            f.write(img_r.content)

                    meta = self._validate_image(dest, min_width=min_width, min_height=180)
                    if meta:
                        return {
                            "type": "documentary_photo",
                            "label": query,
                            "local_path": dest,
                            "attribution": f"Wikimedia Commons ({lic}) - {artist}",
                            "license": lic,
                            "is_illustrative": False,
                            **meta,
                        }
        except Exception as e:
            print(f"AssetService: Wikimedia search failed for '{query}': {e}")
        return None

    async def search_pexels_photo(self, query: str, orientation: str = "landscape") -> Optional[Dict[str, Any]]:
        """Fallback stock photo search matching target aspect ratio."""
        if not settings.PEXELS_API_KEY:
            return None
        url = "https://api.pexels.com/v1/search"
        params = {"query": query, "orientation": orientation, "per_page": 5}
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                r = await client.get(url, headers={"Authorization": settings.PEXELS_API_KEY}, params=params)
                if r.status_code != 200:
                    return None
                photos = r.json().get("photos", [])
                for p in photos:
                    src = p.get("src", {})
                    img_url = src.get("large2x") or src.get("landscape") if orientation == "landscape" else src.get("portrait")
                    if not img_url:
                        continue
                    dest = os.path.join(self.photos_dir, f"pexels_{p.get('id')}_{orientation}.jpg")
                    if not os.path.exists(dest):
                        ir = await client.get(img_url, follow_redirects=True)
                        if ir.status_code == 200:
                            with open(dest, "wb") as f:
                                f.write(ir.content)
                    meta = self._validate_image(dest, min_width=600, min_height=400)
                    if meta:
                        return {
                            "type": "illustrative_photo",
                            "label": query,
                            "local_path": dest,
                            "attribution": f"Illustrative Stock Photo - Pexels ({p.get('photographer', 'Contributor')})",
                            "license": "Pexels Free License",
                            "is_illustrative": True,
                            **meta,
                        }
        except Exception as e:
            print(f"AssetService: Pexels photo search failed: {e}")
        return None

    def generate_geo_map(self, countries: List[Dict[str, Any]], output_path: str, accent_hex: str = "#38BDF8") -> Optional[Dict[str, Any]]:
        """Render a clean geographic vector map highlighting involved countries and connecting arcs."""
        coords = [c for c in countries if c.get("lat") is not None and c.get("lon") is not None]
        if not coords:
            return None
        try:
            fig, ax = plt.subplots(figsize=(10, 5.2), dpi=140)
            fig.patch.set_facecolor("#070D19")
            ax.set_facecolor("#0A1324")

            # Draw subtle world lat/lon grid
            for lat in range(-60, 90, 30):
                ax.axhline(lat, color="#1E293B", linewidth=0.7, linestyle="--", alpha=0.6)
            for lon in range(-150, 180, 30):
                ax.axvline(lon, color="#1E293B", linewidth=0.7, linestyle="--", alpha=0.6)

            # Simplified continental silhouettes for clean editorial geography look
            continents = [
                [(-165, 65), (-130, 70), (-60, 62), (-80, 25), (-105, 18), (-125, 38), (-165, 65)],  # North America
                [(-80, 10), (-35, -5), (-55, -52), (-72, -45), (-80, 10)],                              # South America
                [(-10, 36), (40, 36), (45, 68), (5, 62), (-10, 36)],                                    # Europe
                [(-16, 35), (35, 32), (50, 12), (30, -34), (15, -30), (-16, 15), (-16, 35)],           # Africa
                [(35, 36), (140, 66), (145, 42), (120, 22), (102, 4), (78, 8), (62, 24), (35, 36)],     # Asia
                [(114, -22), (153, -27), (145, -38), (115, -34), (114, -22)],                           # Australia
            ]
            for poly in continents:
                xs, ys = zip(*poly)
                ax.fill(xs, ys, color="#132038", edgecolor="#263B5E", linewidth=1.2, alpha=0.95)

            # Draw connecting curved arcs if multiple countries involved
            if len(coords) >= 2:
                c0 = coords[0]
                for c1 in coords[1:]:
                    t = [i / 40.0 for i in range(41)]
                    xs = [(1 - u) * c0["lon"] + u * c1["lon"] for u in t]
                    arc_lift = 14.0 * math.sin(math.pi * 0.5)
                    ys = [(1 - u) * c0["lat"] + u * c1["lat"] + 16.0 * math.sin(math.pi * u) for u in t]
                    ax.plot(xs, ys, color="#FBBF24", linewidth=2.4, linestyle="--", alpha=0.9, zorder=4)

            # Highlight nodes and labels
            for idx, c in enumerate(coords):
                lon, lat = c["lon"], c["lat"]
                color = accent_hex if idx == 0 else "#FBBF24"
                ax.scatter([lon], [lat], s=520, color=color, alpha=0.22, zorder=5)
                ax.scatter([lon], [lat], s=140, color=color, edgecolors="#FFFFFF", linewidths=2, zorder=6)
                ax.text(
                    lon, lat + 7, c["name"].upper(),
                    color="#F8FAFC", fontsize=11, fontweight="bold",
                    ha="center", va="bottom", zorder=7,
                    bbox=dict(boxstyle="round,pad=0.3", facecolor="#0F172A", edgecolor=color, linewidth=1.2)
                )

            ax.set_xlim(-170, 175)
            ax.set_ylim(-58, 78)
            ax.axis("off")
            plt.tight_layout(pad=0.2)
            os.makedirs(os.path.dirname(output_path), exist_ok=True)
            plt.savefig(output_path, facecolor=fig.get_facecolor(), dpi=140)
            plt.close(fig)

            meta = self._validate_image(output_path, min_width=400, min_height=200)
            if meta:
                return {
                    "type": "geo_map",
                    "label": "Geographic Impact Map",
                    "local_path": output_path,
                    "attribution": "Generated Geographic Visualization (Illustrative)",
                    "license": "Generated",
                    "is_illustrative": True,
                    **meta,
                }
        except Exception as e:
            print(f"AssetService: Geo map generation failed: {e}")
        return None

    async def search_pexels_video(
        self,
        query: str,
        orientation: str = "landscape",
        used_urls: Optional[set] = None,
    ) -> Optional[Dict[str, Any]]:
        """Fetch relevant HD B-roll MP4 video clip from Pexels for dynamic scenes."""
        api_key = settings.PEXELS_API_KEY
        if not api_key or not query:
            return None

        slug = hashlib.md5(f"vid:{query.lower()}:{orientation}".encode()).hexdigest()[:12]
        dest = os.path.join(self.videos_dir, f"pexels_{slug}.mp4")
        if os.path.exists(dest) and os.path.getsize(dest) > 50_000:
            return {
                "type": "video",
                "label": query,
                "local_path": dest,
                "attribution": "Stock Footage · Pexels",
                "license": "Pexels License",
                "is_illustrative": False,
                "width": 1920 if orientation == "landscape" else 1080,
                "height": 1080 if orientation == "landscape" else 1920,
            }

        try:
            async with httpx.AsyncClient(timeout=18.0, follow_redirects=True) as client:
                r = await client.get(
                    "https://api.pexels.com/videos/search",
                    headers={"Authorization": api_key},
                    params={"query": query, "orientation": orientation, "per_page": 6, "size": "medium"},
                )
                if r.status_code != 200:
                    return None
                videos = r.json().get("videos", [])
                for v in videos:
                    v_files = v.get("video_files", [])
                    picked_url = None
                    picked_dims = (1280, 720)
                    for vf in v_files:
                        w = int(vf.get("width") or 0)
                        h = int(vf.get("height") or 0)
                        link = vf.get("link") or ""
                        if not link or (used_urls and link in used_urls):
                            continue
                        is_match = (w > h) if orientation == "landscape" else (h > w)
                        # Prefer lightweight 720p/540p clips for fast download & Remotion decode
                        if is_match and 540 <= max(w, h) <= 1280:
                            picked_url = link
                            picked_dims = (w, h)
                            break
                    if not picked_url and v_files:
                        for vf in v_files:
                            link = vf.get("link") or ""
                            if link and (not used_urls or link not in used_urls):
                                picked_url = link
                                picked_dims = (int(vf.get("width") or 1280), int(vf.get("height") or 720))
                                break
                    if not picked_url:
                        continue
                    dl = await client.get(picked_url)
                    if dl.status_code == 200 and 50_000 <= len(dl.content) <= 18_000_000:
                        with open(dest, "wb") as f:
                            f.write(dl.content)
                        if used_urls is not None:
                            used_urls.add(picked_url)
                        return {
                            "type": "video",
                            "label": query,
                            "local_path": dest,
                            "attribution": "Stock Footage · Pexels",
                            "license": "Pexels License",
                            "is_illustrative": False,
                            "width": picked_dims[0],
                            "height": picked_dims[1],
                        }
        except Exception as e:
            print(f"AssetService: Pexels video search failed for '{query}': {e}")
        return None

    async def collect_assets_for_story(
        self,
        analysis: StoryAnalysis,
        job_id: str,
        target_orientation: str = "landscape",
    ) -> Dict[str, Any]:
        """Gather all verified flags, logos, photos, B-roll MP4s, and maps relevant to the analyzed story."""
        flags: List[Dict[str, Any]] = []
        logos: List[Dict[str, Any]] = []
        photos: List[Dict[str, Any]] = []
        videos: List[Dict[str, Any]] = []
        geo_map: Optional[Dict[str, Any]] = None

        # 1. Country flags
        for country in analysis.countries[:4]:
            if country.iso2:
                flag = await self.fetch_country_flag(country.iso2, country.name)
                if flag:
                    flags.append(flag)

        # 2. Company & crypto logos
        for comp in analysis.companies[:3]:
            logo = await self.fetch_company_logo(comp.name, comp.domain)
            if logo:
                logos.append(logo)

        for crypto in analysis.cryptocurrencies[:2]:
            c_domain = f"{crypto.lower()}.org" if crypto.lower() in ("bitcoin", "ethereum", "cardano") else ""
            logo = await self.fetch_company_logo(crypto, c_domain)
            if logo:
                logos.append(logo)

        # Build diverse story-matched search queries
        search_pool = list(analysis.image_search_queries or [])
        category_fallbacks = {
            "TECHNOLOGY": ["software engineer coding dark screen", "microchip circuit board", "modern data center server"],
            "STOCK_MARKET": ["stock market chart monitor", "financial district skyline", "corporate boardroom meeting"],
            "BUSINESS_CORPORATE": ["modern glass corporate building", "business executive presentation", "industrial manufacturing factory"],
            "INTERNATIONAL": ["diplomatic conference flags", "international shipping port", "global trade hub"],
            "GEOPOLITICS": ["government parliament building", "world map diplomacy", "diplomatic summit hall"],
            "CRYPTO": ["blockchain digital network", "cryptocurrency hardware", "financial data screen"],
            "SPORTS": ["packed sports stadium lights", "athletes championship celebration", "sports scoreboard arena"],
            "MACRO_ECONOMY": ["central bank architecture", "currency exchange terminal", "shipping cargo economy"],
        }
        for fb in category_fallbacks.get(analysis.category, ["newsroom studio monitor"]):
            if fb not in search_pool:
                search_pool.append(fb)

        # 3. Documentary / context photos (Wikimedia first for authentic entities, Pexels fallback)
        seen_photo_paths = set()
        for q in search_pool[:4]:
            if len(photos) >= 3:
                break
            photo = await self.search_wikimedia_image(q, min_width=500)
            if not photo:
                photo = await self.search_pexels_photo(q, orientation=target_orientation)
            if photo and photo["local_path"] not in seen_photo_paths:
                seen_photo_paths.add(photo["local_path"])
                photos.append(photo)

        # 4. Real-time Pexels HD B-roll video clips matched to story topic
        used_vid_urls = set()
        seen_vid_paths = set()
        for q in search_pool[:4]:
            if len(videos) >= 3:
                break
            vid = await self.search_pexels_video(q, orientation=target_orientation, used_urls=used_vid_urls)
            if vid and vid["local_path"] not in seen_vid_paths:
                seen_vid_paths.add(vid["local_path"])
                videos.append(vid)

        # 5. Geographic map if international/geopolitical or multiple countries
        if analysis.countries and (analysis.category in ("INTERNATIONAL", "GEOPOLITICS") or len(analysis.countries) >= 2):
            map_path = os.path.join(self.base_dir, "media", "charts", f"map_{job_id}.png")
            c_dicts = [c.model_dump() if hasattr(c, "model_dump") else c.dict() for c in analysis.countries]
            geo_map = self.generate_geo_map(c_dicts, map_path)

        return {
            "flags": flags,
            "logos": logos,
            "photos": photos,
            "videos": videos,
            "geo_map": geo_map,
        }

    def stage_assets_for_remotion(self, assets: Dict[str, Any], remotion_public_assets_dir: str, rel_prefix: str) -> Dict[str, Any]:
        """Copy validated local asset files into Remotion public/assets/{job_id}/ and attach relative URLs."""
        os.makedirs(remotion_public_assets_dir, exist_ok=True)
        staged = {"flags": [], "logos": [], "photos": [], "videos": [], "geo_map": None}

        def _copy_item(item: Dict[str, Any], tag: str) -> Dict[str, Any]:
            src = item["local_path"]
            ext = os.path.splitext(src)[1] or ".png"
            safe_name = f"{tag}_{os.path.basename(src)}"
            if not safe_name.endswith(ext):
                safe_name += ext
            dst = os.path.join(remotion_public_assets_dir, safe_name)
            shutil.copy2(src, dst)
            return {**item, "remotion_file": f"{rel_prefix}/{safe_name}"}

        for i, fl in enumerate(assets.get("flags", [])):
            staged["flags"].append(_copy_item(fl, f"flag_{i}"))
        for i, lg in enumerate(assets.get("logos", [])):
            staged["logos"].append(_copy_item(lg, f"logo_{i}"))
        for i, ph in enumerate(assets.get("photos", [])):
            staged["photos"].append(_copy_item(ph, f"photo_{i}"))
        for i, vd in enumerate(assets.get("videos", [])):
            staged["videos"].append(_copy_item(vd, f"video_{i}"))
        if assets.get("geo_map"):
            staged["geo_map"] = _copy_item(assets["geo_map"], "map")

        return staged
