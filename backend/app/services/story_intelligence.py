"""
Context-Aware Story Intelligence Engine.
Performs:
1. News classification (STOCK_MARKET, INTERNATIONAL, TECHNOLOGY, GEOPOLITICS, BUSINESS_CORPORATE, CRYPTO, SPORTS, MACRO_ECONOMY)
2. Entity extraction (companies + domains/tickers, countries + ISO2 codes, cities, people, cryptocurrencies, sports teams, products)
3. Verified factual extraction (financial figures, percentages, dates)
4. Impact assessment & storytelling archetype selection
"""
import re
import json
from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field

# Curated dictionary for instant, accurate country ISO2 & geo-coordinates
COUNTRY_CATALOG: Dict[str, Dict[str, Any]] = {
    "india": {"name": "India", "iso2": "in", "lat": 20.59, "lon": 78.96},
    "indian": {"name": "India", "iso2": "in", "lat": 20.59, "lon": 78.96},
    "usa": {"name": "United States", "iso2": "us", "lat": 37.09, "lon": -95.71},
    "u.s.": {"name": "United States", "iso2": "us", "lat": 37.09, "lon": -95.71},
    "united states": {"name": "United States", "iso2": "us", "lat": 37.09, "lon": -95.71},
    "america": {"name": "United States", "iso2": "us", "lat": 37.09, "lon": -95.71},
    "china": {"name": "China", "iso2": "cn", "lat": 35.86, "lon": 104.19},
    "chinese": {"name": "China", "iso2": "cn", "lat": 35.86, "lon": 104.19},
    "russia": {"name": "Russia", "iso2": "ru", "lat": 61.52, "lon": 105.31},
    "russian": {"name": "Russia", "iso2": "ru", "lat": 61.52, "lon": 105.31},
    "ukraine": {"name": "Ukraine", "iso2": "ua", "lat": 48.37, "lon": 31.16},
    "uk": {"name": "United Kingdom", "iso2": "gb", "lat": 55.37, "lon": -3.43},
    "britain": {"name": "United Kingdom", "iso2": "gb", "lat": 55.37, "lon": -3.43},
    "united kingdom": {"name": "United Kingdom", "iso2": "gb", "lat": 55.37, "lon": -3.43},
    "japan": {"name": "Japan", "iso2": "jp", "lat": 36.20, "lon": 138.25},
    "germany": {"name": "Germany", "iso2": "de", "lat": 51.16, "lon": 10.45},
    "france": {"name": "France", "iso2": "fr", "lat": 46.22, "lon": 2.21},
    "israel": {"name": "Israel", "iso2": "il", "lat": 31.04, "lon": 34.85},
    "iran": {"name": "Iran", "iso2": "ir", "lat": 32.42, "lon": 53.68},
    "saudi arabia": {"name": "Saudi Arabia", "iso2": "sa", "lat": 23.88, "lon": 45.07},
    "uae": {"name": "UAE", "iso2": "ae", "lat": 23.42, "lon": 53.84},
    "dubai": {"name": "UAE", "iso2": "ae", "lat": 25.20, "lon": 55.27},
    "taiwan": {"name": "Taiwan", "iso2": "tw", "lat": 23.69, "lon": 120.96},
    "south korea": {"name": "South Korea", "iso2": "kr", "lat": 35.90, "lon": 127.76},
    "australia": {"name": "Australia", "iso2": "au", "lat": -25.27, "lon": 133.77},
    "canada": {"name": "Canada", "iso2": "ca", "lat": 56.13, "lon": -106.34},
    "brazil": {"name": "Brazil", "iso2": "br", "lat": -14.23, "lon": -51.92},
    "singapore": {"name": "Singapore", "iso2": "sg", "lat": 1.35, "lon": 103.81},
    "pakistan": {"name": "Pakistan", "iso2": "pk", "lat": 30.37, "lon": 69.34},
    "european union": {"name": "European Union", "iso2": "eu", "lat": 50.11, "lon": 8.68},
    "eu": {"name": "European Union", "iso2": "eu", "lat": 50.11, "lon": 8.68},
    "mexico": {"name": "Mexico", "iso2": "mx", "lat": 23.63, "lon": -102.55},
    "indonesia": {"name": "Indonesia", "iso2": "id", "lat": -0.78, "lon": 113.92},
    "vietnam": {"name": "Vietnam", "iso2": "vn", "lat": 14.05, "lon": 108.27},
}

# Curated company catalog for instant domain/logo & ticker accuracy
COMPANY_CATALOG: Dict[str, Dict[str, str]] = {
    "nvidia": {"name": "NVIDIA", "domain": "nvidia.com", "ticker": "NVDA"},
    "apple": {"name": "Apple", "domain": "apple.com", "ticker": "AAPL"},
    "microsoft": {"name": "Microsoft", "domain": "microsoft.com", "ticker": "MSFT"},
    "google": {"name": "Google", "domain": "google.com", "ticker": "GOOGL"},
    "alphabet": {"name": "Alphabet", "domain": "abc.xyz", "ticker": "GOOGL"},
    "meta": {"name": "Meta", "domain": "meta.com", "ticker": "META"},
    "amazon": {"name": "Amazon", "domain": "amazon.com", "ticker": "AMZN"},
    "tesla": {"name": "Tesla", "domain": "tesla.com", "ticker": "TSLA"},
    "openai": {"name": "OpenAI", "domain": "openai.com", "ticker": ""},
    "reliance": {"name": "Reliance Industries", "domain": "ril.com", "ticker": "RELIANCE"},
    "tata motors": {"name": "Tata Motors", "domain": "tatamotors.com", "ticker": "TATAMOTORS"},
    "tcs": {"name": "TCS", "domain": "tcs.com", "ticker": "TCS"},
    "tata consultancy": {"name": "TCS", "domain": "tcs.com", "ticker": "TCS"},
    "infosys": {"name": "Infosys", "domain": "infosys.com", "ticker": "INFY"},
    "hdfc": {"name": "HDFC Bank", "domain": "hdfcbank.com", "ticker": "HDFCBANK"},
    "icici": {"name": "ICICI Bank", "domain": "icicibank.com", "ticker": "ICICIBANK"},
    "sbi": {"name": "State Bank of India", "domain": "sbi.co.in", "ticker": "SBIN"},
    "wipro": {"name": "Wipro", "domain": "wipro.com", "ticker": "WIPRO"},
    "adani": {"name": "Adani Group", "domain": "adani.com", "ticker": "ADANIENT"},
    "bharti airtel": {"name": "Bharti Airtel", "domain": "airtel.in", "ticker": "BHARTIARTL"},
    "airtel": {"name": "Bharti Airtel", "domain": "airtel.in", "ticker": "BHARTIARTL"},
    "itc": {"name": "ITC Limited", "domain": "itcportal.com", "ticker": "ITC"},
    "mahindra": {"name": "Mahindra", "domain": "mahindra.com", "ticker": "M&M"},
    "bajaj": {"name": "Bajaj Finance", "domain": "bajajfinserv.in", "ticker": "BAJFINANCE"},
    "zomato": {"name": "Zomato", "domain": "zomato.com", "ticker": "ZOMATO"},
    "paytm": {"name": "Paytm", "domain": "paytm.com", "ticker": "PAYTM"},
    "maruti": {"name": "Maruti Suzuki", "domain": "marutisuzuki.com", "ticker": "MARUTI"},
    "l&t": {"name": "Larsen & Toubro", "domain": "larsentoubro.com", "ticker": "LT"},
    "sun pharma": {"name": "Sun Pharma", "domain": "sunpharma.com", "ticker": "SUNPHARMA"},
    "samsung": {"name": "Samsung", "domain": "samsung.com", "ticker": "005930.KS"},
    "intel": {"name": "Intel", "domain": "intel.com", "ticker": "INTC"},
    "amd": {"name": "AMD", "domain": "amd.com", "ticker": "AMD"},
    "tsmc": {"name": "TSMC", "domain": "tsmc.com", "ticker": "TSM"},
    "boeing": {"name": "Boeing", "domain": "boeing.com", "ticker": "BA"},
    "spacex": {"name": "SpaceX", "domain": "spacex.com", "ticker": ""},
    "rbi": {"name": "Reserve Bank of India", "domain": "rbi.org.in", "ticker": "RBI"},
    "sebi": {"name": "SEBI", "domain": "sebi.gov.in", "ticker": "SEBI"},
}

CRYPTO_CATALOG: Dict[str, Dict[str, str]] = {
    "bitcoin": {"name": "Bitcoin", "symbol": "BTC", "domain": "bitcoin.org"},
    "btc": {"name": "Bitcoin", "symbol": "BTC", "domain": "bitcoin.org"},
    "ethereum": {"name": "Ethereum", "symbol": "ETH", "domain": "ethereum.org"},
    "eth": {"name": "Ethereum", "symbol": "ETH", "domain": "ethereum.org"},
    "solana": {"name": "Solana", "symbol": "SOL", "domain": "solana.com"},
    "ripple": {"name": "XRP", "symbol": "XRP", "domain": "ripple.com"},
    "xrp": {"name": "XRP", "symbol": "XRP", "domain": "ripple.com"},
    "dogecoin": {"name": "Dogecoin", "symbol": "DOGE", "domain": "dogecoin.com"},
    "binance": {"name": "BNB", "symbol": "BNB", "domain": "binance.com"},
    "cardano": {"name": "Cardano", "symbol": "ADA", "domain": "cardano.org"},
}


class ExtractedCountry(BaseModel):
    name: str
    iso2: str = ""
    lat: Optional[float] = None
    lon: Optional[float] = None


class ExtractedCompany(BaseModel):
    name: str
    domain: str = ""
    ticker: str = ""


class StoryAnalysis(BaseModel):
    category: str = Field(
        default="STOCK_MARKET",
        description="One of: STOCK_MARKET, INTERNATIONAL, TECHNOLOGY, GEOPOLITICS, BUSINESS_CORPORATE, CRYPTO, SPORTS, MACRO_ECONOMY",
    )
    editorial_tone: str = Field(
        default="analytical",
        description="One of: bullish_growth, cautionary_crash, urgent_breaking, diplomatic_map, tech_showcase, investigative_deep, sports_dynamic, crypto_volatile",
    )
    storytelling_archetype: str = Field(
        default="numbers_first",
        description="One of: numbers_first, chronological_cause, global_ripple, rivalry_duel, tech_breakdown, consequence_cascade",
    )
    primary_subject: str = Field(default="Market Update", description="Main subject of the story (2-5 words)")
    summary_what_happened: str = Field(default="", description="Concise factual summary of what happened")
    why_it_happened: str = Field(default="", description="Root cause supported by source text")
    who_affected: str = Field(default="", description="Companies, sectors, countries, or people impacted")
    consequences: str = Field(default="", description="Real-world implications and what to watch next")
    countries: List[ExtractedCountry] = Field(default_factory=list)
    companies: List[ExtractedCompany] = Field(default_factory=list)
    cities: List[str] = Field(default_factory=list)
    people: List[str] = Field(default_factory=list)
    cryptocurrencies: List[str] = Field(default_factory=list)
    sports_teams: List[str] = Field(default_factory=list)
    products: List[str] = Field(default_factory=list)
    key_numbers: List[str] = Field(default_factory=list, description="Verified numbers, prices, and percentages from source")
    dates_mentioned: List[str] = Field(default_factory=list)
    visual_emphasis: List[str] = Field(default_factory=list, description="2-4 facts that deserve animated visual emphasis")
    image_search_queries: List[str] = Field(default_factory=list, description="2-3 factual Wikimedia/Pexels image search queries directly relevant to the story")


class _LLMStoryHints(BaseModel):
    category: str = Field(default="STOCK_MARKET", description="STOCK_MARKET, INTERNATIONAL, TECHNOLOGY, GEOPOLITICS, BUSINESS_CORPORATE, CRYPTO, SPORTS, MACRO_ECONOMY")
    editorial_tone: str = Field(default="investigative_deep", description="bullish_growth, cautionary_crash, urgent_breaking, diplomatic_map, tech_showcase, investigative_deep, sports_dynamic, crypto_volatile")
    storytelling_archetype: str = Field(default="numbers_first", description="numbers_first, chronological_cause, global_ripple, rivalry_duel, tech_breakdown, consequence_cascade")
    primary_subject: str = Field(default="", description="2-5 word primary subject")
    summary_what_happened: str = Field(default="", description="1 sentence factual summary")
    why_it_happened: str = Field(default="", description="Root cause from article")
    who_affected: str = Field(default="", description="Affected groups/sectors/nations")
    consequences: str = Field(default="", description="Actual consequences")
    people: List[str] = Field(default_factory=list, description="Named people/leaders in article")
    cities: List[str] = Field(default_factory=list, description="Named cities in article")
    products: List[str] = Field(default_factory=list, description="Named tech products/models")
    sports_teams: List[str] = Field(default_factory=list, description="Named sports teams/tournaments")
    visual_emphasis: List[str] = Field(default_factory=list, description="2-3 key facts to highlight visually")
    image_search_queries: List[str] = Field(default_factory=list, description="2 factual visual search queries for documentary photos")


class StoryIntelligence:
    """Builds deep contextual intelligence from an article before storyboard/asset generation."""

    def analyze(self, article: Dict[str, Any], gemini_service: Any = None) -> StoryAnalysis:
        title = article.get("title", "")
        desc = article.get("description", "")
        raw = article.get("raw_content", "")
        combined = f"{title}\n{desc}\n{raw}"
        lower = combined.lower()

        # 1. Deterministic entity extraction (fast, 100% factual)
        countries: List[ExtractedCountry] = []
        seen_iso = set()
        for kw, info in COUNTRY_CATALOG.items():
            if re.search(r"\b" + re.escape(kw) + r"\b", lower):
                if info["iso2"] not in seen_iso:
                    seen_iso.add(info["iso2"])
                    countries.append(ExtractedCountry(**info))

        companies: List[ExtractedCompany] = []
        seen_comp = set()
        for kw, info in COMPANY_CATALOG.items():
            if re.search(r"\b" + re.escape(kw) + r"\b", lower):
                if info["name"] not in seen_comp:
                    seen_comp.add(info["name"])
                    companies.append(ExtractedCompany(**info))

        if article.get("company") and article["company"] not in ("N/A", "Market", ""):
            c_name = article["company"]
            if c_name not in seen_comp:
                c_low = c_name.lower()
                meta = COMPANY_CATALOG.get(c_low, {"name": c_name, "domain": "", "ticker": ""})
                companies.insert(0, ExtractedCompany(**meta))

        cryptos: List[str] = []
        for kw, info in CRYPTO_CATALOG.items():
            if re.search(r"\b" + re.escape(kw) + r"\b", lower):
                if info["name"] not in cryptos:
                    cryptos.append(info["name"])

        # Extract verified numbers, percentages & currency figures
        num_matches = re.findall(
            r"(?:₹|Rs\.?|INR|\$|€|£)?\s*[\d,]+(?:\.\d+)?\s*(?:%|percent|crore|cr|lakh|billion|million|trillion|bn|mn|points|pts|bps)?",
            combined,
            re.IGNORECASE,
        )
        key_numbers = []
        for m in num_matches:
            cleaned = re.sub(r"\s+", " ", m).strip()
            if any(ch.isdigit() for ch in cleaned) and (
                len(cleaned) >= 2 and any(tok in cleaned.lower() for tok in ["%", "₹", "rs", "$", "cr", "lakh", "billion", "million", "points", "bps", "percent"])
            ):
                if cleaned not in key_numbers:
                    key_numbers.append(cleaned)
        key_numbers = key_numbers[:8]

        # Extract dates/quarters
        dates = list(dict.fromkeys(re.findall(
            r"\b(?:Q[1-4]\s*FY\d{2,4}|FY\d{2,4}|Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?(?:\s+\d{1,2}(?:,\s*\d{4})?)?|\d{4})\b",
            combined,
        )))[:5]

        # Heuristic category, tone & storytelling archetype
        category = self._classify_category(lower, cryptos, countries, companies)
        editorial_tone = self._infer_tone(lower, category)
        archetype = self._infer_archetype(category, editorial_tone, countries, companies)

        analysis = StoryAnalysis(
            category=category,
            editorial_tone=editorial_tone,
            storytelling_archetype=archetype,
            primary_subject=(companies[0].name if companies else (cryptos[0] if cryptos else (countries[0].name if countries else title.split(" | ")[0][:40]))),
            summary_what_happened=desc[:260] or title,
            countries=countries[:5],
            companies=companies[:5],
            cryptocurrencies=cryptos[:4],
            key_numbers=key_numbers,
            dates_mentioned=dates,
            visual_emphasis=key_numbers[:3] or [title[:70]],
            image_search_queries=self._build_default_queries(category, companies, countries, cryptos, title),
        )

        # 2. Enrich with LLM contextual understanding (fast compact schema)
        if gemini_service is not None:
            try:
                active_id = gemini_service._get_active_provider()
                llm_prompt = (
                    "Extract contextual intelligence from this news article for video production.\n"
                    f"Title: {title}\n"
                    f"Facts: {combined[:1800]}\n\n"
                    "Classify accurately into category (STOCK_MARKET, INTERNATIONAL, TECHNOLOGY, GEOPOLITICS, BUSINESS_CORPORATE, CRYPTO, SPORTS, MACRO_ECONOMY), "
                    "editorial_tone, storytelling_archetype, root cause (why_it_happened), affected parties (who_affected), consequences, named people/leaders, cities, products, sports_teams, and 2-3 factual image_search_queries."
                )
                if active_id == "ollama":
                    hint_schema = '{"category":"str","editorial_tone":"str","storytelling_archetype":"str","primary_subject":"str","summary_what_happened":"str","why_it_happened":"str","who_affected":"str","consequences":"str","people":["str"],"cities":["str"],"products":["str"],"sports_teams":["str"],"visual_emphasis":["str"],"image_search_queries":["str"]}'
                    llm_res = gemini_service.call_ollama(
                        llm_prompt, _LLMStoryHints, temperature=0.2, num_predict=480, timeout=140.0, system_hint=hint_schema
                    )
                else:
                    keys = gemini_service.get_keys()
                    llm_res = None
                    if keys:
                        import google.generativeai as genai
                        gemini_hint_prompt = (
                            f"{llm_prompt}\n\n"
                            'Return ONLY valid JSON: {"category":"STOCK_MARKET|INTERNATIONAL|TECHNOLOGY|GEOPOLITICS|BUSINESS_CORPORATE|CRYPTO|SPORTS|MACRO_ECONOMY",'
                            '"editorial_tone":"bullish_growth|cautionary_crash|urgent_breaking|diplomatic_map|tech_showcase|investigative_deep|sports_dynamic|crypto_volatile",'
                            '"storytelling_archetype":"str","primary_subject":"str","summary_what_happened":"str","why_it_happened":"str","who_affected":"str","consequences":"str",'
                            '"people":["str"],"cities":["str"],"products":["str"],"sports_teams":["str"],"visual_emphasis":["str"],"image_search_queries":["str"]}'
                        )
                        for k in keys:
                            try:
                                genai.configure(api_key=k)
                                m = genai.GenerativeModel(
                                    gemini_service.model_name,
                                    generation_config={"response_mime_type": "application/json"},
                                )
                                resp = m.generate_content(gemini_hint_prompt, request_options={"timeout": 40})
                                raw_txt = (resp.text or "").strip()
                                if raw_txt.startswith("```"):
                                    raw_txt = raw_txt.strip("`")
                                    if raw_txt.lower().startswith("json"):
                                        raw_txt = raw_txt[4:].strip()
                                llm_res = _LLMStoryHints(**json.loads(raw_txt))
                                break
                            except Exception:
                                continue

                if llm_res:
                    valid_cats = {"STOCK_MARKET", "INTERNATIONAL", "TECHNOLOGY", "GEOPOLITICS", "BUSINESS_CORPORATE", "CRYPTO", "SPORTS", "MACRO_ECONOMY"}
                    if llm_res.category in valid_cats:
                        analysis.category = llm_res.category
                    if llm_res.editorial_tone:
                        analysis.editorial_tone = llm_res.editorial_tone
                    if llm_res.storytelling_archetype:
                        analysis.storytelling_archetype = llm_res.storytelling_archetype
                    if llm_res.primary_subject and llm_res.primary_subject != "N/A":
                        analysis.primary_subject = llm_res.primary_subject
                    if llm_res.summary_what_happened and llm_res.summary_what_happened != "N/A":
                        analysis.summary_what_happened = llm_res.summary_what_happened
                    if llm_res.why_it_happened and llm_res.why_it_happened != "N/A":
                        analysis.why_it_happened = llm_res.why_it_happened
                    if llm_res.who_affected and llm_res.who_affected != "N/A":
                        analysis.who_affected = llm_res.who_affected
                    if llm_res.consequences and llm_res.consequences != "N/A":
                        analysis.consequences = llm_res.consequences
                    analysis.people = [p for p in llm_res.people if p and p != "N/A"][:4]
                    analysis.cities = [c for c in llm_res.cities if c and c != "N/A"][:4]
                    analysis.products = [p for p in llm_res.products if p and p != "N/A"][:4]
                    analysis.sports_teams = [s for s in llm_res.sports_teams if s and s != "N/A"][:4]
                    if llm_res.visual_emphasis:
                        analysis.visual_emphasis = [v for v in llm_res.visual_emphasis if v and v != "N/A"][:4]
                    if llm_res.image_search_queries:
                        analysis.image_search_queries = [q for q in llm_res.image_search_queries if q and q != "N/A"][:3]
            except Exception as e:
                print(f"StoryIntelligence: LLM enrichment fallback ({e})")

        return analysis

    def _classify_category(self, lower: str, cryptos: List[str], countries: List[ExtractedCountry], companies: List[ExtractedCompany]) -> str:
        if cryptos or any(k in lower for k in ["blockchain", "defi", "token", "crypto", "web3", "stablecoin"]):
            return "CRYPTO"
        if any(k in lower for k in ["missile", "ceasefire", "military", "sanctions", "border", "troops", "airstrike", "conflict", "nato", "war "]):
            return "GEOPOLITICS"
        if any(k in lower for k in ["world cup", "ipl", "cricket", "football", "tournament", "championship", "olympic", "fifa", "nba", "premier league", "scored", "match"]):
            return "SPORTS"
        if any(k in lower for k in ["trade pact", "trade deal", "tariff", "summit", "bilateral", "diplomatic", "treaty"]) or (len(countries) >= 2 and any(k in lower for k in ["pact", "agreement", "ministers", "trade", "supply chain", "border"])):
            return "INTERNATIONAL"
        if any(k in lower for k in ["semiconductor", "gpu", "ai model", "iphone", "software", "chip", "launch", "robotics", "cloud outage", "cyberattack", "quantum"]):
            return "TECHNOLOGY"
        if len(countries) >= 2:
            return "INTERNATIONAL"
        if any(k in lower for k in ["nifty", "sensex", "bse", "nse", "stock", "shares", "ipo", "dividend", "q1", "q2", "q3", "q4", "multibagger"]):
            return "STOCK_MARKET"
        if any(k in lower for k in ["rbi", "fed ", "inflation", "gdp", "interest rate", "central bank", "fiscal"]):
            return "MACRO_ECONOMY"
        if companies:
            return "BUSINESS_CORPORATE"
        return "STOCK_MARKET"

    def _infer_tone(self, lower: str, category: str) -> str:
        if any(k in lower for k in ["crash", "plummets", "plunges", "slumps", "slips", "tumbles", "drops", "sell-off", "crisis", "outage", "breach", "default"]):
            return "cautionary_crash"
        if category == "GEOPOLITICS":
            return "urgent_breaking"
        if category == "INTERNATIONAL":
            return "diplomatic_map"
        if category == "TECHNOLOGY":
            return "tech_showcase"
        if category == "CRYPTO":
            return "crypto_volatile"
        if category == "SPORTS":
            return "sports_dynamic"
        if any(k in lower for k in ["surges", "profit", "record high", "jumps", "rallies", "beats", "expansion"]):
            return "bullish_growth"
        return "investigative_deep"

    def _infer_archetype(self, category: str, tone: str, countries: List[ExtractedCountry], companies: List[ExtractedCompany]) -> str:
        if category in ("INTERNATIONAL", "GEOPOLITICS") or len(countries) >= 2:
            return "global_ripple"
        if category == "TECHNOLOGY":
            return "tech_breakdown"
        if tone == "cautionary_crash":
            return "chronological_cause"
        if category == "SPORTS" or len(companies) >= 2:
            return "rivalry_duel"
        if category in ("STOCK_MARKET", "CRYPTO"):
            return "numbers_first"
        return "consequence_cascade"

    def _build_default_queries(
        self,
        category: str,
        companies: List[ExtractedCompany],
        countries: List[ExtractedCountry],
        cryptos: List[str],
        title: str,
    ) -> List[str]:
        queries = []
        if companies:
            queries.append(f"{companies[0].name} headquarters technology")
        if countries and category in ("INTERNATIONAL", "GEOPOLITICS"):
            queries.append(f"{countries[0].name} government capitol building")
        if cryptos:
            queries.append(f"{cryptos[0]} cryptocurrency coin")
        if not queries:
            clean = re.sub(r"[^a-zA-Z0-9\s]", "", title).strip()
            queries.append(" ".join(clean.split()[:4]) or "financial district")
        return queries[:3]
