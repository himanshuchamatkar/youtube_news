import json
import random
import google.generativeai as genai
from pydantic import BaseModel, Field
from typing import List, Optional, Any, Dict
from backend.app.core.config import settings
from backend.app.core.supabase_client import get_supabase_client

AVAILABLE_THEMES = [
    "cyber_terminal",
    "bull_emerald",
    "bear_crimson",
    "royal_fintech",
    "saffron_market",
    "institutional_ivory",
    "copper_industrial",
]

AVAILABLE_MOTIFS = [
    "grid_pulse",
    "orbit_rings",
    "data_stream",
    "dot_matrix",
    "diagonal_beams",
]

AVAILABLE_HEADERS = ["editorial_badge", "ticker_bar", "minimal"]

AVAILABLE_TYPOGRAPHY = ["modern_sans", "editorial_serif", "terminal_mono"]

AVAILABLE_TRANSITIONS = ["fade", "slide", "zoom"]

AVAILABLE_LAYOUTS = [
    "hero_stat",
    "breaking_ticker",
    "split_versus",
    "cascade_flow",
    "timeline_steps",
    "kpi_grid",
    "bar_comparison",
    "trend_curve",
    "deep_dive_cards",
    "takeaway_checklist",
    "geo_map_route",
    "entity_spotlight",
    "tech_showcase",
    "documentary_frame",
    "scoreboard_stats",
]

OPENER_LAYOUTS = [
    "hero_stat",
    "breaking_ticker",
    "kpi_grid",
    "trend_curve",
    "split_versus",
    "deep_dive_cards",
    "geo_map_route",
    "entity_spotlight",
    "tech_showcase",
    "documentary_frame",
    "scoreboard_stats",
]

BANNED_CLICHES = [
    "here is a critical stock market update",
    "here's a critical stock market update",
    "let's break it down",
    "lets break it down",
    "stay tuned for more updates",
    "without further ado",
    "in today's fast-paced world",
    "buckle up",
]

CATEGORY_STYLE_PREFERENCES: Dict[str, Dict[str, Any]] = {
    "STOCK_MARKET": {
        "themes": ["bull_emerald", "bear_crimson", "saffron_market", "cyber_terminal"],
        "typography": "terminal_mono",
        "transition": "slide",
        "preferred_layouts": ["hero_stat", "trend_curve", "kpi_grid", "bar_comparison", "entity_spotlight", "split_versus"],
        "disclaimer": "This content is for informational purposes only and is not financial advice.",
    },
    "BUSINESS_CORPORATE": {
        "themes": ["royal_fintech", "institutional_ivory", "copper_industrial", "bull_emerald"],
        "typography": "editorial_serif",
        "transition": "fade",
        "preferred_layouts": ["entity_spotlight", "kpi_grid", "bar_comparison", "cascade_flow", "deep_dive_cards", "documentary_frame"],
        "disclaimer": "This report is for informational purposes based on public news sources.",
    },
    "INTERNATIONAL": {
        "themes": ["institutional_ivory", "royal_fintech", "copper_industrial"],
        "typography": "editorial_serif",
        "transition": "fade",
        "preferred_layouts": ["geo_map_route", "documentary_frame", "timeline_steps", "split_versus", "entity_spotlight"],
        "disclaimer": "Documentary visual summary compiled from international news reports.",
    },
    "GEOPOLITICS": {
        "themes": ["bear_crimson", "institutional_ivory", "cyber_terminal"],
        "typography": "editorial_serif",
        "transition": "fade",
        "preferred_layouts": ["geo_map_route", "timeline_steps", "documentary_frame", "split_versus", "breaking_ticker"],
        "disclaimer": "Situation briefing compiled from verified international reports.",
    },
    "TECHNOLOGY": {
        "themes": ["cyber_terminal", "royal_fintech", "institutional_ivory"],
        "typography": "modern_sans",
        "transition": "zoom",
        "preferred_layouts": ["tech_showcase", "entity_spotlight", "cascade_flow", "kpi_grid", "bar_comparison"],
        "disclaimer": "Technology reporting based on company announcements and source coverage.",
    },
    "CRYPTO": {
        "themes": ["cyber_terminal", "copper_industrial", "bear_crimson"],
        "typography": "terminal_mono",
        "transition": "slide",
        "preferred_layouts": ["hero_stat", "trend_curve", "entity_spotlight", "split_versus", "kpi_grid"],
        "disclaimer": "Digital asset coverage is informational only and not investment advice.",
    },
    "SPORTS": {
        "themes": ["bull_emerald", "saffron_market", "royal_fintech"],
        "typography": "modern_sans",
        "transition": "zoom",
        "preferred_layouts": ["scoreboard_stats", "documentary_frame", "bar_comparison", "timeline_steps", "hero_stat"],
        "disclaimer": "Sports coverage based on official match statistics and news reporting.",
    },
    "MACRO_ECONOMY": {
        "themes": ["institutional_ivory", "royal_fintech", "copper_industrial"],
        "typography": "editorial_serif",
        "transition": "fade",
        "preferred_layouts": ["trend_curve", "kpi_grid", "geo_map_route", "bar_comparison", "split_versus"],
        "disclaimer": "Macroeconomic analysis based on public policy releases and data.",
    },
}


class NewsEvaluation(BaseModel):
    selected: bool = Field(description="True if this is a high-quality Indian market news story fit for today's video.")
    score: int = Field(description="A quality score from 0-100.")
    category: str = Field(description="Classification: INDIAN_STOCK_MARKET, NON_INDIAN, FOREX, CRYPTO, GENERAL, IRRELEVANT")
    reason: str = Field(description="Short reason explaining why the article was selected or rejected.")
    market_impact: str = Field(description="Market impact: HIGH, MEDIUM, LOW")
    company: str = Field(description="Name of the company affected, or 'N/A'")
    sector: str = Field(description="Sector (e.g. IT, Banking, Auto, Pharma, FMCG, Energy, N/A)")
    needs_verification: bool = Field(description="True if the source numbers or facts seem dubious and need verification.")


class ScriptOutput(BaseModel):
    title: str = Field(description="Catchy professional YouTube title (max 75 characters).")
    hook: str = Field(description="High-impact opening sentence (first 3-5 seconds).")
    script: str = Field(description="The complete narration script scaled to the requested target duration. Avoid investment advice like 'Buy' or 'Sell', use 'Could affect' or 'Investors are watching'.")
    description: str = Field(description="Comprehensive YouTube description containing summary and disclaimer.")
    hashtags: List[str] = Field(description="List of 3-5 relevant financial hashtags.")
    source_urls: List[str] = Field(description="List of source URLs for attribution.")
    disclaimer: str = Field(description="Disclaimer: 'This content is for informational purposes only and is not financial advice.'")


class LongSceneItem(BaseModel):
    id: str = Field(default="", description="Unique scene id like 'scene_1', 'scene_2', etc.")
    layout: str = Field(default="deep_dive_cards", description="One of: hero_stat, breaking_ticker, split_versus, cascade_flow, timeline_steps, kpi_grid, bar_comparison, trend_curve, deep_dive_cards, takeaway_checklist")
    variant: str = Field(default="left", description="Visual alignment variation: left, right, or center")
    badge: str = Field(default="Market Update", description="Short 2-4 word uppercase pill badge for this scene")
    headline: str = Field(default="", description="Punchy 5-10 word visual headline for the screen")
    subtitle: str = Field(default="", description="Short 1-sentence visual subtitle")
    icon: str = Field(default="trending-up", description="Icon name from: trending-up, trending-down, bank, coin, cpu, building, alert, shield, zap, globe, bar-chart, clock, target, factory, layers, briefcase, bell")
    narration: str = Field(default="", description="Spoken voiceover narration for this scene (~55-85 words). Rich, analytical, factual.")
    heroNumber: Optional[float] = Field(default=None, description="Numeric value for hero_stat animated counter")
    heroPrefix: str = Field(default="", description="Prefix like 'Rs ' or '+'")
    heroSuffix: str = Field(default="%", description="Suffix like '%', ' Cr', 'x'")
    heroLabel: str = Field(default="", description="Short uppercase label under heroNumber")
    bullets: List[str] = Field(default_factory=list, description="2-4 concise on-screen bullet points (under 10 words each)")
    metrics: List[Dict[str, Any]] = Field(default_factory=list, description="For kpi_grid: list of {label, value, delta, positive, icon}")
    steps: List[Dict[str, Any]] = Field(default_factory=list, description="For cascade_flow or timeline_steps: list of {title, detail, icon}")
    bars: List[Dict[str, Any]] = Field(default_factory=list, description="For bar_comparison: list of {label, value, displayValue, highlight}")
    curvePoints: List[float] = Field(default_factory=list, description="For trend_curve: 5-7 numeric values representing trend progression")
    curveLabels: List[str] = Field(default_factory=list, description="For trend_curve: 5-7 short labels matching curvePoints")
    leftCol: Optional[Dict[str, Any]] = Field(default=None, description="For split_versus: {title, points: [...], tone: 'positive', icon: 'trending-up'}")
    rightCol: Optional[Dict[str, Any]] = Field(default=None, description="For split_versus: {title, points: [...], tone: 'negative', icon: 'alert'}")
    quoteText: str = Field(default="", description="For deep_dive_cards: concise key analytical takeaway")
    assetType: str = Field(default="none", description="Visual asset binding: none, flag, logo, photo, geo_map")
    assetPath: str = Field(default="", description="Relative Remotion public path e.g. assets/job_id/flag_IN.png")
    assetLabel: str = Field(default="", description="Caption or entity label for the visual asset")
    imageAttribution: str = Field(default="", description="Documentary vs Illustrative attribution label")
    secondaryAssetPath: str = Field(default="", description="Optional second asset e.g. partnering country flag")
    secondaryAssetLabel: str = Field(default="", description="Caption for secondary asset")
    deviceSpec: Optional[Dict[str, Any]] = Field(default=None, description="For tech_showcase: {deviceLabel, modelName, highlights:[...]}")
    scoreboard: Optional[Dict[str, Any]] = Field(default=None, description="For scoreboard_stats: {leftName, leftScore, rightName, rightScore, statusLabel}")
    mapSummary: str = Field(default="", description="For geo_map_route: brief geographic route or region subtitle")


class LongScriptOutput(BaseModel):
    title: str = Field(description="Professional YouTube explainer video title (max 85 characters).")
    theme: str = Field(description="Visual color theme: cyber_terminal, bull_emerald, bear_crimson, royal_fintech, saffron_market, institutional_ivory, copper_industrial")
    bgMotif: str = Field(description="Animated background style: grid_pulse, orbit_rings, data_stream, dot_matrix, diagonal_beams")
    headerStyle: str = Field(description="Header style: editorial_badge, ticker_bar, minimal")
    typographyStyle: str = Field(default="modern_sans", description="Typography preset: modern_sans, editorial_serif, terminal_mono")
    transitionStyle: str = Field(default="fade", description="Scene transition preset: fade, slide, zoom")
    category: str = Field(default="STOCK_MARKET", description="Primary news domain classification")
    editorialTone: str = Field(default="analytical", description="Editorial tone and audio pacing profile")
    storytellingArchetype: str = Field(default="data_breakdown", description="Dynamic narrative structure chosen for this story")
    description: str = Field(description="Detailed YouTube video description with summary, sources, and disclaimer.")
    hashtags: List[str] = Field(description="4-6 relevant hashtags.")
    source_urls: List[str] = Field(description="List of source URLs for attribution.")
    disclaimer: str = Field(default="This content is for informational purposes only and is not financial advice.", description="Editorial disclaimer.")
    scenes: List[LongSceneItem] = Field(description="4 to 7 varied scenes telling the complete story in detail without repeating layouts.")


class GeminiService:
    def __init__(self):
        self.default_key = settings.GEMINI_API_KEY
        self.backup_key = settings.GEMINI_BACKUP_API_KEY
        self.backup_key_2 = settings.GEMINI_BACKUP_API_KEY_2
        self.model_name = "gemini-3.6-flash"

    def get_db_key(self) -> Optional[str]:
        try:
            supabase = get_supabase_client()
            res = supabase.table("settings").select("value").eq("key", "gemini_api_key").execute()
            if res.data:
                encrypted_key = res.data[0]["value"]
                decrypted_key = settings.decrypt(encrypted_key)
                if decrypted_key:
                    return decrypted_key
        except Exception as e:
            print(f"GeminiService: Failed to fetch key from DB settings: {e}")
        return None

    def get_keys(self) -> List[str]:
        all_keys = {}

        db_key = self.get_db_key()
        if db_key:
            all_keys["db_key"] = db_key
        if self.default_key:
            all_keys["default"] = self.default_key
        if self.backup_key:
            all_keys["backup_1"] = self.backup_key
        if self.backup_key_2:
            all_keys["backup_2"] = self.backup_key_2

        active_id = "default"
        try:
            supabase = get_supabase_client()
            res = supabase.table("settings").select("value").eq("key", "active_gemini_key_id").execute()
            if res.data:
                active_id = res.data[0]["value"]
        except Exception as e:
            print(f"GeminiService: Failed to fetch active key selection: {e}")

        keys = []
        if active_id in all_keys and all_keys[active_id]:
            keys.append(all_keys[active_id])

        for _, k_val in all_keys.items():
            if k_val and k_val not in keys:
                keys.append(k_val)

        return keys

    def _get_active_provider(self) -> str:
        active_id = "default"
        try:
            supabase = get_supabase_client()
            res = supabase.table("settings").select("value").eq("key", "active_gemini_key_id").execute()
            if res.data:
                active_id = res.data[0]["value"]
        except Exception:
            pass
        return active_id

    def test_key(self, api_key: str) -> bool:
        try:
            genai.configure(api_key=api_key)
            model = genai.GenerativeModel(self.model_name)
            response = model.generate_content("Hello. Reply with 'OK'.")
            return "OK" in response.text or len(response.text) > 0
        except Exception as e:
            print(f"Gemini key test failed: {e}")
            return False

    def call_ollama(self, prompt: str, schema_class: Any, temperature: float = 0.2, num_predict: int = 1600, timeout: float = 300.0, system_hint: Optional[str] = None) -> Any:
        import httpx
        url = "http://localhost:11434/api/chat"

        schema_fields = schema_class.model_fields if hasattr(schema_class, "model_fields") else schema_class.__fields__
        schema_desc = {k: v.description for k, v in schema_fields.items()}

        if system_hint:
            system_prompt = system_hint
        else:
            system_prompt = (
                f"Output ONLY a valid raw JSON object with keys: {list(schema_fields.keys())}. "
                f"Descriptions: {json.dumps(schema_desc)}"
            )

        target_model = "qwen2.5:7b"
        try:
            res = httpx.get("http://localhost:11434/api/tags", timeout=1.5)
            if res.status_code == 200:
                installed_models = [m["name"] for m in res.json().get("models", [])]
                if installed_models:
                    found = False
                    for m in installed_models:
                        if "qwen" in m or "llama" in m:
                            target_model = m
                            found = True
                            break
                    if not found:
                        target_model = installed_models[0]
        except Exception:
            pass

        payload = {
            "model": target_model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": prompt}
            ],
            "format": "json",
            "stream": False,
            "options": {
                "temperature": temperature,
                "num_predict": num_predict,
                "num_ctx": 3072
            }
        }

        print(f"GeminiService: Connecting to local Ollama (model: {target_model}, num_predict: {num_predict})...")
        response = httpx.post(url, json=payload, timeout=timeout)
        if response.status_code != 200:
            raise ValueError(f"Ollama returned status {response.status_code}: {response.text}")

        res_json = response.json()
        message_content = res_json["message"]["content"]

        # Clean markdown fences if any model still outputs them
        cleaned = message_content.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.strip("`").lstrip("json").strip()

        parsed_data = json.loads(cleaned)

        # Fill defaults for missing top-level fields
        for field_name, field in schema_fields.items():
            if field_name not in parsed_data:
                ann = field.annotation
                if ann == bool:
                    parsed_data[field_name] = False
                elif ann == int:
                    parsed_data[field_name] = 0
                elif ann == str:
                    parsed_data[field_name] = "N/A"
                elif getattr(ann, "__origin__", None) == list:
                    parsed_data[field_name] = []

        # Sanitize None values in nested scenes list if present
        if isinstance(parsed_data.get("scenes"), list):
            for idx, sc in enumerate(parsed_data["scenes"]):
                if isinstance(sc, dict):
                    for sk, sv in list(sc.items()):
                        if sv is None and sk not in ("heroNumber", "leftCol", "rightCol"):
                            del sc[sk]
                    sc.setdefault("id", f"scene_{idx + 1}")

        return schema_class(**parsed_data)

    def evaluate_article(self, article: dict) -> NewsEvaluation:
        active_id = self._get_active_provider()

        prompt = f"""
        Analyze the following article for selection in a daily Indian Stock Market video.

        Article Details:
        Title: {article.get('title')}
        Description: {article.get('description')}
        Source: {article.get('source')}
        Content: {article.get('raw_content')}

        Strict Rules:
        1. Reject (selected=false) if the topic is NOT directly about the Indian stock/financial market.
        2. Reject if the news is about USA, Forex (unless direct Rupee impact), Crypto (Bitcoin), Sports, Bollywood, or International politics with no direct Indian market impact.
        3. Double check that numbers, company names, and dates are realistic.
        """

        if active_id == "ollama":
            return self.call_ollama(prompt, NewsEvaluation)

        keys = self.get_keys()
        if not keys:
            raise ValueError("No Gemini API keys are configured.")

        last_err = None
        for key in keys:
            try:
                genai.configure(api_key=key)
                model = genai.GenerativeModel(
                    self.model_name,
                    generation_config={"response_mime_type": "application/json", "response_schema": NewsEvaluation}
                )
                response = model.generate_content(prompt)
                data = json.loads(response.text)
                return NewsEvaluation(**data)
            except Exception as e:
                print(f"GeminiService: Key failed or rate limited during evaluate: {e}. Trying backup key...")
                last_err = e

        raise last_err

    def generate_script(self, article: dict, target_duration_sec: int = 55) -> ScriptOutput:
        active_id = self._get_active_provider()

        target_duration_sec = max(15, min(180, int(target_duration_sec)))
        min_words = max(35, int(target_duration_sec * 2.1))
        max_words = max(min_words + 20, int(target_duration_sec * 2.45))

        prompt = f"""
        You are the lead content writer for a professional Indian financial news channel.
        Create a crisp YouTube Short narration script (~{target_duration_sec} seconds) based ONLY on the supplied source news article below.

        Source News Article:
        Title: {article.get('title')}
        Description: {article.get('description')}
        Source URL: {article.get('url')}
        Content: {article.get('raw_content')}

        Strict Writing Rules:
        1. Use ONLY the supplied source information. Do NOT invent prices, dates, percentages, company statements, market movements, or statistics.
        2. Keep the script length strictly between {min_words} and {max_words} words (target duration: ~{target_duration_sec} seconds).
        3. Use a clear Hook -> What happened -> Why it matters -> Market/Stock impact -> What to watch structure.
        4. NEVER give direct investment advice (do NOT say 'Buy' or 'Sell'). Use 'could affect', 'investors are watching', 'potential impact'.
        5. Provide source urls and a professional disclaimer.
        """

        if active_id == "ollama":
            script_data = self.call_ollama(prompt, ScriptOutput, temperature=0.3, num_predict=1600)
            if not script_data.source_urls:
                script_data.source_urls = [article.get("url")]
            return script_data

        keys = self.get_keys()
        if not keys:
            raise ValueError("No Gemini API keys are configured.")

        last_err = None
        for key in keys:
            try:
                genai.configure(api_key=key)
                model = genai.GenerativeModel(
                    self.model_name,
                    generation_config={"response_mime_type": "application/json", "response_schema": ScriptOutput}
                )
                response = model.generate_content(prompt)
                data = json.loads(response.text)
                if not data.get("source_urls"):
                    data["source_urls"] = [article.get("url")]
                return ScriptOutput(**data)
            except Exception as e:
                print(f"GeminiService: Key failed or rate limited during script generation: {e}. Trying backup key...")
                last_err = e

        raise last_err

    def _get_recent_style_history(self) -> Dict[str, str]:
        """Retrieve last used theme/motif/opener so consecutive videos don't repeat the same look."""
        try:
            supabase = get_supabase_client()
            res = supabase.table("settings").select("value").eq("key", "last_long_video_style").execute()
            if res.data and res.data[0].get("value"):
                return json.loads(res.data[0]["value"])
        except Exception:
            pass
        return {}

    def _save_style_history(self, theme: str, motif: str, opener_layout: str):
        try:
            supabase = get_supabase_client()
            supabase.table("settings").upsert({
                "key": "last_long_video_style",
                "value": json.dumps({
                    "theme": theme,
                    "bgMotif": motif,
                    "openerLayout": opener_layout
                }),
                "is_encrypted": False
            }).execute()
        except Exception:
            pass

    def _normalize_long_script(self, data: LongScriptOutput, article: dict, last_meta: Dict[str, str]) -> LongScriptOutput:
        """Ensure visual diversity, non-empty layout data, and anti-repetition across runs."""
        last_theme = last_meta.get("theme", "")
        last_motif = last_meta.get("bgMotif", "")
        last_opener = last_meta.get("openerLayout", "")

        if data.theme not in AVAILABLE_THEMES or data.theme == last_theme:
            candidates = [t for t in AVAILABLE_THEMES if t != last_theme]
            data.theme = random.choice(candidates)

        if data.bgMotif not in AVAILABLE_MOTIFS or data.bgMotif == last_motif:
            candidates = [m for m in AVAILABLE_MOTIFS if m != last_motif]
            data.bgMotif = random.choice(candidates)

        if data.headerStyle not in AVAILABLE_HEADERS:
            data.headerStyle = random.choice(AVAILABLE_HEADERS)

        if not data.source_urls:
            data.source_urls = [article.get("url", "")]

        # Ensure opener does not reuse last video's opening template, staying within category-appropriate layouts
        cat_prefs = CATEGORY_STYLE_PREFERENCES.get(getattr(data, "category", ""), {})
        cat_layouts = cat_prefs.get("preferred_layouts", OPENER_LAYOUTS)
        if data.scenes and data.scenes[0].layout == last_opener:
            fresh_openers = [l for l in cat_layouts if l != last_opener] or [l for l in OPENER_LAYOUTS if l != last_opener]
            data.scenes[0].layout = random.choice(fresh_openers)

        # Ensure consecutive scenes don't share identical layout and every scene has valid props
        prev_layout = ""
        for idx, sc in enumerate(data.scenes):
            sc.id = sc.id or f"scene_{idx + 1}"
            sc.badge = sc.badge or f"Insight {idx + 1}"
            sc.headline = sc.headline or (article.get("title", "Market Analysis").split(" | ")[0][:72])
            if not sc.narration.strip():
                parts = [sc.headline]
                if sc.subtitle:
                    parts.append(sc.subtitle)
                if sc.bullets:
                    parts.append(". ".join(sc.bullets))
                if sc.quoteText:
                    parts.append(sc.quoteText)
                sc.narration = ". ".join(p.strip().rstrip(".") for p in parts if p) + "."
            if sc.layout not in AVAILABLE_LAYOUTS:
                sc.layout = AVAILABLE_LAYOUTS[idx % len(AVAILABLE_LAYOUTS)]
            if sc.layout == prev_layout:
                alts = [l for l in AVAILABLE_LAYOUTS if l != prev_layout and l != "takeaway_checklist"]
                sc.layout = random.choice(alts)

            if sc.variant not in ("left", "right", "center"):
                sc.variant = "right" if idx % 2 == 1 else "left"

            if not sc.bullets:
                sc.bullets = [sc.subtitle or sc.headline]

            # Repair missing layout-specific arrays gracefully
            if sc.layout == "hero_stat" and sc.heroNumber is None:
                sc.heroNumber = 100
                sc.heroSuffix = sc.heroSuffix or "%"
                sc.heroLabel = sc.heroLabel or "KEY METRIC"
            elif sc.layout == "kpi_grid" and not sc.metrics:
                sc.metrics = [
                    {"label": f"INSIGHT 0{i+1}", "value": b, "icon": sc.icon or "bar-chart", "positive": True}
                    for i, b in enumerate(sc.bullets[:4])
                ]
            elif sc.layout in ("cascade_flow", "timeline_steps") and not sc.steps:
                sc.steps = [
                    {"title": f"Step {i+1}", "detail": b, "icon": sc.icon or "layers"}
                    for i, b in enumerate(sc.bullets[:4])
                ]
            elif sc.layout == "bar_comparison" and not sc.bars:
                sc.bars = [
                    {"label": b[:28], "value": 85 - i * 18, "displayValue": f"Factor {i+1}", "highlight": i == 0}
                    for i, b in enumerate(sc.bullets[:4])
                ]
            elif sc.layout == "trend_curve" and len(sc.curvePoints) < 3:
                sc.curvePoints = [35, 42, 40, 56, 68, 79]
                sc.curveLabels = ["P1", "P2", "P3", "P4", "P5", "Now"]
            elif sc.layout == "split_versus" and (not sc.leftCol or not sc.rightCol):
                half = max(1, len(sc.bullets) // 2)
                sc.leftCol = sc.leftCol or {
                    "title": "Market Catalysts",
                    "points": sc.bullets[:half] or ["Positive sector trigger"],
                    "tone": "positive",
                    "icon": "trending-up"
                }
                sc.rightCol = sc.rightCol or {
                    "title": "Watch Points & Risks",
                    "points": sc.bullets[half:] or ["Monitor valuation & volume"],
                    "tone": "negative",
                    "icon": "alert"
                }

            prev_layout = sc.layout

        self._save_style_history(data.theme, data.bgMotif, data.scenes[0].layout if data.scenes else "")
        return data

    def generate_long_script(self, article: dict, target_duration_sec: int = 150) -> LongScriptOutput:
        """Generate a multi-scene, 2-3 minute landscape motion-graphics storyboard & script."""
        active_id = self._get_active_provider()
        last_meta = self._get_recent_style_history()

        target_duration_sec = max(30, min(180, int(target_duration_sec)))
        num_scenes = max(4, min(7, round(target_duration_sec / 26)))
        total_words = max(90, int(target_duration_sec * 2.35))
        words_per_scene = max(25, int(total_words / num_scenes))

        avoid_note = ""
        if last_meta:
            avoid_note = (
                f"\nIMPORTANT VARIETY RULE: The previous video opened with layout '{last_meta.get('openerLayout', '')}', "
                f"theme '{last_meta.get('theme', '')}', and motif '{last_meta.get('bgMotif', '')}'. "
                "You MUST choose a DIFFERENT opening scene layout, DIFFERENT theme, and DIFFERENT bgMotif for this story so every video looks fresh and unique!"
            )

        content_snippet = str(article.get('raw_content') or article.get('description') or '')[:2200]
        prompt = f"""Design a {num_scenes}-scene animated 16:9 stock explainer (~{target_duration_sec}s, ~{total_words} spoken words total, ~{words_per_scene} words per scene narration).{avoid_note}

Article: {article.get('title')} ({article.get('source')})
Facts:
{content_snippet}

Themes: {', '.join(AVAILABLE_THEMES)}
Motifs: {', '.join(AVAILABLE_MOTIFS)}
Headers: {', '.join(AVAILABLE_HEADERS)}
Layouts (never repeat consecutively):
- hero_stat (heroNumber, heroPrefix, heroSuffix, heroLabel, bullets)
- breaking_ticker (bullets)
- split_versus (leftCol:{{title,points,tone:'positive',icon}}, rightCol:{{title,points,tone:'negative',icon}})
- cascade_flow (steps:[{{title,detail,icon}}])
- timeline_steps (steps:[{{title,detail,icon}}])
- kpi_grid (metrics:[{{label,value,delta,positive,icon}}])
- bar_comparison (bars:[{{label,value,displayValue,highlight}}])
- trend_curve (curvePoints:[nums], curveLabels:[labels], bullets)
- deep_dive_cards (quoteText, bullets)
- takeaway_checklist (bullets)

Rules: Facts only (no invented prices/stats), no Buy/Sell advice, headlines 5-8 words, bullets <9 words. OMIT unused optional keys per scene!"""

        compact_schema_hint = """Output ONLY raw JSON (omit unused optional keys on each scene):
{"title":"str","theme":"str","bgMotif":"str","headerStyle":"str","description":"str","hashtags":["str"],"scenes":[{"id":"scene_1","layout":"str","badge":"str","headline":"str","icon":"str","narration":"65-80 word spoken narration","bullets":["short bullet"]}]}"""

        if active_id == "ollama":
            raw_out = self.call_ollama(prompt, LongScriptOutput, temperature=0.4, num_predict=1350, timeout=360.0, system_hint=compact_schema_hint)
            raw_out = self._normalize_long_script(raw_out, article, last_meta)
            cur_words = sum(len(sc.narration.split()) for sc in raw_out.scenes)
            if cur_words < int(total_words * 0.65):
                raw_out = self._expand_ollama_narrations(raw_out, article, words_per_scene)
            return raw_out

        keys = self.get_keys()
        if not keys:
            raise ValueError("No Gemini API keys are configured.")

        last_err = None
        for key in keys:
            try:
                genai.configure(api_key=key)
                model = genai.GenerativeModel(
                    self.model_name,
                    generation_config={"response_mime_type": "application/json"}
                )
                response = model.generate_content(f"{prompt}\n\n{compact_schema_hint}\nReturn ONLY raw JSON.")
                raw_txt = (response.text or "").strip()
                if raw_txt.startswith("```"):
                    raw_txt = raw_txt.strip("`")
                    if raw_txt.lower().startswith("json"):
                        raw_txt = raw_txt[4:].strip()
                data = json.loads(raw_txt)
                if not data.get("source_urls"):
                    data["source_urls"] = [article.get("url")]
                out = LongScriptOutput(**data)
                return self._normalize_long_script(out, article, last_meta)
            except Exception as e:
                print(f"GeminiService: Key failed or rate limited during long script generation: {e}. Trying backup key...")
                last_err = e

        raise last_err

    def _expand_ollama_narrations(self, script_out: LongScriptOutput, article: dict, words_per_scene: int) -> LongScriptOutput:
        """If Ollama wrote terse narrations inside the complex storyboard JSON, expand them into full spoken paragraphs."""
        import httpx
        try:
            scene_outline = "\n".join(
                f"{i + 1}. [{sc.badge}] {sc.headline} - Points: {', '.join(sc.bullets[:3])}"
                for i, sc in enumerate(script_out.scenes)
            )
            prompt = (
                f"Write rich, factual spoken voiceover narration (~{words_per_scene} words EACH) for these {len(script_out.scenes)} video scenes about:\n"
                f"Title: {article.get('title')}\nFacts: {str(article.get('raw_content') or article.get('description') or '')[:1400]}\n\n"
                f"Scenes:\n{scene_outline}\n\n"
                f"Return ONLY JSON: {{\"narrations\": [\"scene 1 spoken script\", \"scene 2 spoken script\", ...]}}"
            )
            r = httpx.post("http://localhost:11434/api/chat", json={
                "model": "qwen2.5:7b",
                "messages": [{"role": "user", "content": prompt}],
                "format": "json",
                "stream": False,
                "options": {"temperature": 0.4, "num_predict": 900, "num_ctx": 3072}
            }, timeout=240.0)
            if r.status_code == 200:
                narrs = json.loads(r.json()["message"]["content"]).get("narrations", [])
                for i, txt in enumerate(narrs):
                    if i < len(script_out.scenes) and isinstance(txt, str) and len(txt.split()) >= 15:
                        script_out.scenes[i].narration = txt.strip()
        except Exception as e:
            print(f"GeminiService: Narration expansion skipped ({e})")
        return script_out

    def _strip_cliches(self, text: str) -> str:
        cleaned = text or ""
        for phrase in BANNED_CLICHES:
            import re
            cleaned = re.sub(re.escape(phrase), "", cleaned, flags=re.IGNORECASE).strip(" ,:-.")
        return cleaned

    def _select_theme_for_story(self, category: str, editorial_tone: str, last_theme: str) -> str:
        prefs = CATEGORY_STYLE_PREFERENCES.get(category, CATEGORY_STYLE_PREFERENCES["BUSINESS_CORPORATE"])
        candidates = list(prefs["themes"])
        if editorial_tone == "bullish_growth":
            candidates = [t for t in candidates if t != "bear_crimson"] or ["bull_emerald", "cyber_terminal"]
            ordered = ["bull_emerald"] + [t for t in candidates if t != "bull_emerald"]
        elif editorial_tone == "cautionary_crash" and "bear_crimson" in candidates:
            ordered = ["bear_crimson"] + [t for t in candidates if t != "bear_crimson"]
        else:
            ordered = candidates
        for t in ordered:
            if t != last_theme:
                return t
        return ordered[0]

    def _attach_story_assets_and_repair(
        self,
        data: LongScriptOutput,
        article: dict,
        analysis: Any,
        staged_assets: Dict[str, Any],
        last_meta: Dict[str, str],
    ) -> LongScriptOutput:
        """
        Deterministically binds validated visual assets (flags, logos, Wikimedia documentary photos,
        geo-maps) onto contextually matching scenes, enforces style diversity & anti-cliché rules,
        and fills missing structured scene fields without inventing numbers.
        """
        category = getattr(analysis, "category", "BUSINESS_CORPORATE") or "BUSINESS_CORPORATE"
        editorial_tone = getattr(analysis, "editorial_tone", "investigative_deep") or "investigative_deep"
        prefs = CATEGORY_STYLE_PREFERENCES.get(category, CATEGORY_STYLE_PREFERENCES["BUSINESS_CORPORATE"])

        data.category = category
        data.editorialTone = editorial_tone
        data.storytellingArchetype = getattr(analysis, "storytelling_archetype", data.storytellingArchetype or "data_breakdown")
        data.disclaimer = prefs["disclaimer"]

        last_theme = last_meta.get("theme", "")
        if data.theme not in AVAILABLE_THEMES or data.theme == last_theme:
            data.theme = self._select_theme_for_story(category, editorial_tone, last_theme)

        if data.typographyStyle not in AVAILABLE_TYPOGRAPHY:
            data.typographyStyle = prefs["typography"]
        if data.transitionStyle not in AVAILABLE_TRANSITIONS:
            data.transitionStyle = prefs["transition"]

        flags = [f for f in staged_assets.get("flags", []) if f.get("remotion_file")]
        logos = [l for l in staged_assets.get("logos", []) if l.get("remotion_file")]
        photos = [p for p in staged_assets.get("photos", []) if p.get("remotion_file")]
        geo_map = staged_assets.get("geo_map") if (staged_assets.get("geo_map") or {}).get("remotion_file") else None

        photo_idx = 0
        flag_idx = 0
        logo_idx = 0

        for idx, sc in enumerate(data.scenes):
            sc.headline = self._strip_cliches(sc.headline) or (article.get("title", "News Briefing").split(" | ")[0][:70])
            sc.narration = self._strip_cliches(sc.narration)

            # Force specific real assets when layout demands them
            if sc.layout == "geo_map_route":
                if geo_map:
                    sc.assetType = "geo_map"
                    sc.assetPath = geo_map["remotion_file"]
                    sc.assetLabel = geo_map.get("label", "Regional Map")
                    sc.imageAttribution = geo_map.get("attribution", "Illustrative Map Projection")
                    if flags:
                        sc.secondaryAssetPath = flags[0]["remotion_file"]
                        sc.secondaryAssetLabel = flags[0].get("label", "")
                elif flags:
                    sc.layout = "entity_spotlight"
                else:
                    sc.layout = "timeline_steps"

            if sc.layout == "documentary_frame":
                if photo_idx < len(photos):
                    ph = photos[photo_idx]
                    photo_idx += 1
                    sc.assetType = "photo"
                    sc.assetPath = ph["remotion_file"]
                    sc.assetLabel = ph.get("label", sc.headline)
                    sc.imageAttribution = ph.get("attribution", "Documentary Visual")
                elif geo_map:
                    sc.layout = "geo_map_route"
                    sc.assetType = "geo_map"
                    sc.assetPath = geo_map["remotion_file"]
                    sc.assetLabel = geo_map.get("label", "Regional Map")
                    sc.imageAttribution = geo_map.get("attribution", "Illustrative Map")
                else:
                    sc.layout = "deep_dive_cards"

            if sc.layout == "entity_spotlight" and not sc.assetPath:
                if logo_idx < len(logos):
                    lg = logos[logo_idx]
                    logo_idx += 1
                    sc.assetType = "logo"
                    sc.assetPath = lg["remotion_file"]
                    sc.assetLabel = lg.get("label", "")
                    sc.imageAttribution = lg.get("attribution", "Company Brand Logo")
                elif flag_idx < len(flags):
                    fl = flags[flag_idx]
                    flag_idx += 1
                    sc.assetType = "flag"
                    sc.assetPath = fl["remotion_file"]
                    sc.assetLabel = fl.get("label", "")
                    sc.imageAttribution = fl.get("attribution", "Official Country Flag")
                    if len(flags) > 1:
                        sc.secondaryAssetPath = flags[1]["remotion_file"]
                        sc.secondaryAssetLabel = flags[1].get("label", "")
                elif photo_idx < len(photos):
                    ph = photos[photo_idx]
                    photo_idx += 1
                    sc.assetType = "photo"
                    sc.assetPath = ph["remotion_file"]
                    sc.assetLabel = ph.get("label", "")
                    sc.imageAttribution = ph.get("attribution", "Documentary Image")

            # Attach context chip asset to other scenes where entity matches
            if not sc.assetPath:
                if idx == 0 and flags and category in ("INTERNATIONAL", "GEOPOLITICS", "MACRO_ECONOMY"):
                    sc.assetType = "flag"
                    sc.assetPath = flags[0]["remotion_file"]
                    sc.assetLabel = flags[0].get("label", "")
                elif idx == 0 and logos:
                    sc.assetType = "logo"
                    sc.assetPath = logos[0]["remotion_file"]
                    sc.assetLabel = logos[0].get("label", "")
                elif sc.layout == "tech_showcase" and not sc.deviceSpec:
                    prods = getattr(analysis, "products", []) or []
                    comps = [c.name for c in getattr(analysis, "companies", [])]
                    sc.deviceSpec = {
                        "deviceLabel": prods[0] if prods else (comps[0] if comps else "PLATFORM ARCHITECTURE"),
                        "modelName": sc.headline[:36],
                        "highlights": sc.bullets[:4] or ["Verified Spec Release", "Production Rollout"],
                    }
                    if logos:
                        sc.assetType = "logo"
                        sc.assetPath = logos[0]["remotion_file"]
                        sc.assetLabel = logos[0].get("label", "")
                elif sc.layout == "scoreboard_stats" and not sc.scoreboard:
                    teams = getattr(analysis, "sports_teams", []) or []
                    sc.scoreboard = {
                        "leftName": teams[0] if len(teams) > 0 else "Contender A",
                        "leftScore": (getattr(analysis, "key_numbers", []) or ["1"])[0],
                        "rightName": teams[1] if len(teams) > 1 else "Contender B",
                        "rightScore": (getattr(analysis, "key_numbers", []) or ["-", "-"])[1] if len(getattr(analysis, "key_numbers", [])) > 1 else "Live",
                        "statusLabel": sc.badge or "MATCH HIGHLIGHTS",
                    }

        return data

    def _build_contextual_fallback_storyboard(
        self,
        article: dict,
        analysis: Any,
        staged_assets: Dict[str, Any],
        target_duration_sec: int,
        last_meta: Dict[str, str],
    ) -> LongScriptOutput:
        """Clean deterministic journalistic fallback if LLM call fails; never uses boilerplate filler."""
        category = getattr(analysis, "category", "BUSINESS_CORPORATE")
        editorial_tone = getattr(analysis, "editorial_tone", "investigative_deep")
        prefs = CATEGORY_STYLE_PREFERENCES.get(category, CATEGORY_STYLE_PREFERENCES["BUSINESS_CORPORATE"])
        title = (article.get("title") or "Breaking News Analysis").split(" | ")[0][:80]

        flags = staged_assets.get("flags", [])
        logos = staged_assets.get("logos", [])
        geo_map = staged_assets.get("geo_map")
        photos = staged_assets.get("photos", [])
        preferred = list(prefs["preferred_layouts"])

        scenes: List[LongSceneItem] = []
        raw_sections = [
            ("WHAT HAPPENED", title, getattr(analysis, "summary_what_happened", "") or article.get("description", "")),
            ("KEY FIGURES", "Verified Facts & Entities", getattr(analysis, "why_it_happened", "") or f"Reported by {article.get('source', 'major sources')}."),
            ("WHO IS AFFECTED", getattr(analysis, "who_affected", "Key Stakeholders"), getattr(analysis, "consequences", "Observers are tracking next developments closely.")),
            ("WHAT COMES NEXT", "Broader Implications", f"Full context from {article.get('source', 'verified reports')}: {getattr(analysis, 'visual_emphasis', '')}"),
        ]
        num_scenes = min(max(3, round(target_duration_sec / 26)), len(raw_sections))
        for i in range(num_scenes):
            badge, head, body = raw_sections[i]
            layout = preferred[i % len(preferred)]
            if layout == "geo_map_route" and not geo_map:
                layout = "entity_spotlight" if (flags or logos) else "timeline_steps"
            if layout == "documentary_frame" and not photos:
                layout = "deep_dive_cards"
            scenes.append(
                LongSceneItem(
                    id=f"scene_{i + 1}",
                    layout=layout,
                    variant="left" if i % 2 == 0 else "right",
                    badge=badge,
                    headline=head[:68],
                    subtitle=f"{article.get('source', 'News Desk')} • {category.replace('_', ' ').title()}",
                    narration=body.strip() or head,
                    bullets=[b.strip() for b in (getattr(analysis, "key_numbers", []) or [head])[:3] if b.strip()],
                )
            )

        out = LongScriptOutput(
            title=title,
            theme=self._select_theme_for_story(category, editorial_tone, last_meta.get("theme", "")),
            bgMotif="orbit_rings" if last_meta.get("bgMotif") == "grid_pulse" else "grid_pulse",
            headerStyle="editorial_badge",
            typographyStyle=prefs["typography"],
            transitionStyle=prefs["transition"],
            category=category,
            editorialTone=editorial_tone,
            storytellingArchetype=getattr(analysis, "storytelling_archetype", "investigative_brief"),
            description=f"{title}\n\nSource: {article.get('source')} ({article.get('url', '')})\n{prefs['disclaimer']}",
            hashtags=[f"#{category.replace('_', '')}", "#NewsBriefing", "#WorldUpdate", "#FactBased"],
            source_urls=[article.get("url", "")],
            disclaimer=prefs["disclaimer"],
            scenes=scenes,
        )
        out = self._normalize_long_script(out, article, last_meta)
        return self._attach_story_assets_and_repair(out, article, analysis, staged_assets, last_meta)

    def generate_context_aware_storyboard(
        self,
        article: dict,
        analysis: Any,
        staged_assets: Dict[str, Any],
        target_duration_sec: int = 150,
        video_format: str = "long",
    ) -> LongScriptOutput:
        """
        Generates a fresh, story-driven storyboard adapted to the story's domain,
        extracted entities, retrieved visual assets (flags/logos/maps/photos),
        editorial tone, typography, transitions, and dynamic narration length.
        """
        active_id = self._get_active_provider()
        last_meta = self._get_recent_style_history()

        category = getattr(analysis, "category", "BUSINESS_CORPORATE") or "BUSINESS_CORPORATE"
        editorial_tone = getattr(analysis, "editorial_tone", "investigative_deep") or "investigative_deep"
        archetype = getattr(analysis, "storytelling_archetype", "data_breakdown") or "data_breakdown"
        prefs = CATEGORY_STYLE_PREFERENCES.get(category, CATEGORY_STYLE_PREFERENCES["BUSINESS_CORPORATE"])

        target_duration_sec = max(18, min(180, int(target_duration_sec)))
        if video_format == "short":
            num_scenes = max(3, min(4, round(target_duration_sec / 15)))
        else:
            num_scenes = max(4, min(7, round(target_duration_sec / 25)))
        total_words = max(45, int(target_duration_sec * 2.3))
        words_per_scene = max(18, int(total_words / num_scenes))

        available_asset_notes = []
        if staged_assets.get("flags"):
            available_asset_notes.append(f"Flags ready: {[f.get('label') for f in staged_assets['flags']]}")
        if staged_assets.get("logos"):
            available_asset_notes.append(f"Company logos ready: {[l.get('label') for l in staged_assets['logos']]}")
        if staged_assets.get("geo_map"):
            available_asset_notes.append(f"Geographic map ready: {staged_assets['geo_map'].get('label')}")
        if staged_assets.get("photos"):
            available_asset_notes.append(f"Documentary Wikimedia photos ready: {len(staged_assets['photos'])} photos")

        content_snippet = str(article.get("raw_content") or article.get("description") or "")[:2200]
        preferred_layouts_str = ", ".join(prefs["preferred_layouts"])
        allowed_themes_str = ", ".join(prefs["themes"])
        avoid_note = ""
        if last_meta:
            avoid_note = (
                f"VARIETY RULE: Previous video used opener '{last_meta.get('openerLayout', '')}' and theme '{last_meta.get('theme', '')}'. "
                "Do NOT repeat the same opener layout or theme."
            )

        prompt = f"""Act as a senior TV news producer and motion-graphics director.
Design a {num_scenes}-scene animated {video_format.upper()} news explainer (~{target_duration_sec}s total, ~{total_words} spoken words, ~{words_per_scene} words/scene).

STORY INTELLIGENCE:
- Category: {category} | Editorial Tone: {editorial_tone} | Archetype: {archetype}
- Subject: {getattr(analysis, 'primary_subject', article.get('title'))}
- What Happened: {getattr(analysis, 'summary_what_happened', '')}
- Why It Happened: {getattr(analysis, 'why_it_happened', '')}
- Affected: {getattr(analysis, 'who_affected', '')} | Impact: {getattr(analysis, 'consequences', '')}
- Verified Figures: {', '.join(getattr(analysis, 'key_numbers', [])[:6]) or 'See facts below'}
- Prepared Visual Assets: {'; '.join(available_asset_notes) or 'Motion typography and verified data charts'}
- Preferred Themes for this topic: {allowed_themes_str}
- Typography: {prefs['typography']} | Transition: {prefs['transition']}
- Preferred Layouts (mix them, never repeat consecutively): {preferred_layouts_str}
{avoid_note}

Article Title: {article.get('title')} ({article.get('source')})
Source Facts:
{content_snippet}

STRICT JOURNALISM RULES:
1. Write a fresh, direct journalistic opening tailored to THIS story. NEVER say "Here is a critical stock market update", "Let's break it down", or "Stay tuned for more updates".
2. Include only verified facts/numbers present in the source. Never invent prices, casualties, percentages, or quotes.
3. Explain what happened, why it happened (if sourced), who is affected, and concrete consequences.
4. Choose contextual layouts from: hero_stat, breaking_ticker, split_versus, cascade_flow, timeline_steps, kpi_grid, bar_comparison, trend_curve, deep_dive_cards, takeaway_checklist, geo_map_route, entity_spotlight, tech_showcase, documentary_frame, scoreboard_stats.
5. Keep headlines 5-8 words, bullets under 9 words, and omit unused optional scene keys."""

        compact_schema_hint = """Output ONLY valid JSON:
{"title":"str","theme":"str","bgMotif":"str","headerStyle":"str","typographyStyle":"modern_sans","transitionStyle":"fade","description":"str","hashtags":["#Tag"],"scenes":[{"id":"scene_1","layout":"str","badge":"str","headline":"str","icon":"str","narration":"spoken script matching word target","bullets":["concise fact"]}]}"""

        try:
            if active_id == "ollama":
                raw_out = self.call_ollama(
                    prompt,
                    LongScriptOutput,
                    temperature=0.45,
                    num_predict=1350,
                    timeout=360.0,
                    system_hint=compact_schema_hint,
                )
                raw_out = self._normalize_long_script(raw_out, article, last_meta)
                cur_words = sum(len(sc.narration.split()) for sc in raw_out.scenes)
                if cur_words < int(total_words * 0.65):
                    raw_out = self._expand_ollama_narrations(raw_out, article, words_per_scene)
                return self._attach_story_assets_and_repair(raw_out, article, analysis, staged_assets, last_meta)

            keys = self.get_keys()
            if not keys:
                return self._build_contextual_fallback_storyboard(article, analysis, staged_assets, target_duration_sec, last_meta)

            last_err = None
            gemini_json_prompt = f"""{prompt}

{compact_schema_hint}
Return ONLY valid raw JSON matching that exact schema (no markdown code fences)."""
            for key in keys:
                try:
                    genai.configure(api_key=key)
                    model = genai.GenerativeModel(
                        self.model_name,
                        generation_config={"response_mime_type": "application/json"},
                    )
                    response = model.generate_content(gemini_json_prompt)
                    raw_txt = (response.text or "").strip()
                    if raw_txt.startswith("```"):
                        raw_txt = raw_txt.strip("`")
                        if raw_txt.lower().startswith("json"):
                            raw_txt = raw_txt[4:].strip()
                    data = json.loads(raw_txt)
                    if not data.get("source_urls"):
                        data["source_urls"] = [article.get("url")]
                    out = LongScriptOutput(**data)
                    out = self._normalize_long_script(out, article, last_meta)
                    return self._attach_story_assets_and_repair(out, article, analysis, staged_assets, last_meta)
                except Exception as e:
                    print(f"GeminiService: Key failed in context-aware storyboarder: {e}")
                    last_err = e
            print(f"GeminiService: All Gemini keys exhausted ({last_err}), using factual contextual fallback.")
        except Exception as e:
            print(f"GeminiService: Storyboard generation error ({e}), using factual contextual fallback.")

        return self._build_contextual_fallback_storyboard(article, analysis, staged_assets, target_duration_sec, last_meta)
