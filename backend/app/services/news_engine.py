import re
from datetime import datetime, timezone
from typing import List, Dict, Any
from backend.app.providers.rss import RSSProvider
from backend.app.providers.newsapi import NewsAPIProvider
from backend.app.providers.gnews import GNewsProvider
from backend.app.providers.finnhub import FinnhubProvider
from backend.app.core.config import settings

class NewsEngine:
    def __init__(self):
        self.rss = RSSProvider()
        self.newsapi = NewsAPIProvider()
        self.gnews = GNewsProvider()
        self.finnhub = FinnhubProvider()

        # Prohibited terms (Blacklist)
        self.blacklist = [
            "bitcoin", "cryptocurrency", "crypto", "ethereum", "dogecoin",
            "nasdaq", "s&p 500", "dow jones", "wall street", "nyse",
            "forex", "bollywood", "cricket", "hollywood", "celebrity", "sports",
            "athletics", "football", "tennis", "olympics", "boxing"
        ]

        # Indian financial market terms (Whitelist validation)
        self.indian_terms = [
            "nifty", "sensex", "bse", "nse", "sebi", "rbi", "india", "rupee", 
            "crore", "lakh", "ipo", "sme ipo", "adani", "reliance", "tata", 
            "infosys", "tcs", "hdfc", "wipro", "maruti", "icici", "sbi", "lic",
            "bharti airtel", "itc", "larsenn", "l&t", "kotak", "mahindra", "hindustan unilever",
            "bajaj", "sun pharma", "ntpc", "power grid", "coal india", "ongc"
        ]

    def jaccard_similarity(self, s1: str, s2: str) -> float:
        words1 = set(re.findall(r'\w+', s1.lower()))
        words2 = set(re.findall(r'\w+', s2.lower()))
        if not words1 or not words2:
            return 0.0
        return len(words1.intersection(words2)) / len(words1.union(words2))

    def clean_text(self, text: str) -> str:
        if not text:
            return ""
        return re.sub(r'\s+', ' ', text).strip()

    def filter_and_score(
        self,
        article: Dict[str, Any],
        is_test: bool = False,
        scope: str = "all_categories",
    ) -> int:
        title = (article.get("title") or "").lower()
        desc = (article.get("description") or "").lower()
        combined = f"{title} {desc}"

        if len(title) < 12:
            return 0

        # Junk / clickbait / horoscope filter applicable to all scopes
        spam_terms = ["horoscope", "astrology", "quiz", "crossword", "wordle", "celebrity gossip"]
        for term in spam_terms:
            if term in combined:
                return 0

        if scope in ("indian_stocks", "finance_news"):
            # 1. Blacklist Check
            for term in self.blacklist:
                if re.search(r'\b' + re.escape(term) + r'\b', combined):
                    return 0

            # 2. Indian Market Relevance
            relevance_score = 0
            has_indian_context = False
            primary_terms = ["nifty", "sensex", "bse", "nse", "sebi", "rbi", "rupee"]
            for term in primary_terms:
                if re.search(r'\b' + re.escape(term) + r'\b', combined):
                    relevance_score += 15
                    has_indian_context = True

            for term in self.indian_terms:
                if term not in primary_terms:
                    if re.search(r'\b' + re.escape(term) + r'\b', combined):
                        relevance_score += 10
                        has_indian_context = True
                        break

            if not has_indian_context and article.get("provider") not in ["rss", "gnews"]:
                return 0
            relevance_score = min(relevance_score, 30)
        elif scope == "tech_news":
            # Reject stock-trading / brokerage / share-price articles so pure stock tips never win Tech News
            stock_tip_terms = [
                "buy, sell or hold", "share price", "target price", "nifty", "sensex",
                "bse", "nse", "multibagger", "brokerage", "dividend", "stock recommendation",
                "stock market crash", "mutual fund", "psu stock"
            ]
            if any(st in title for st in stock_tip_terms):
                return 0

            # Reject consumer shopping lists / gift guides / accessory reviews so industry news ranks on top
            consumer_fluff = [
                "gift guide", "on-sale", "on sale", "best deals", "black friday", "cyber monday",
                "promo code", "coupon", "buyers guide", "tested several cases", "favorite gifts",
                "affiliate", "discount code", "under $", "holiday gifts"
            ]
            if any(fluff in combined for fluff in consumer_fluff):
                return 0

            # Strictly evaluate Technology / AI / Chips / Cloud / Software / Cyber / Startups
            tech_terms = [
                "ai", "artificial intelligence", "llm", "model", "gpu", "chip", "semiconductor",
                "nvidia", "amd", "intel", "apple", "google", "microsoft", "meta", "openai",
                "anthropic", "amazon", "aws", "azure", "cloud", "software", "open source",
                "linux", "python", "rust", "kubernetes", "cybersecurity", "vulnerability",
                "breach", "robotics", "quantum", "startup", "funding", "api", "browser",
                "android", "ios", "developer", "data center", "datacenter", "benchmark",
                "antitrust", "acquisition", "regulation", "server", "chipmaker"
            ]
            # Evaluate on title + concise summary snippet so long HTML RSS footers don't bloat scores
            concise_text = f"{title} {desc[:320]}"
            tech_hits = sum(1 for kw in tech_terms if re.search(r'\b' + re.escape(kw) + r'\b', concise_text))
            if article.get("sector") != "TECHNOLOGY" and tech_hits < 2:
                return 0
            if tech_hits == 0:
                return 55
            relevance_score = min(14 + tech_hits * 7, 36)
        else:
            # Multi-Domain Context Scoring (Stock Market, Tech, Geopolitics, International, Crypto, Sports, Business, Macro)
            domain_buckets = [
                ["nifty", "sensex", "nasdaq", "s&p", "stock", "shares", "ipo", "earnings", "profit", "revenue", "dividend", "market"],
                ["india", "usa", "china", "russia", "ukraine", "europe", "israel", "iran", "summit", "treaty", "trade", "tariff", "sanction", "diplomat", "border", "military"],
                ["ai", "nvidia", "apple", "google", "microsoft", "openai", "chip", "semiconductor", "launch", "software", "robot", "model", "quantum", "cyber"],
                ["bitcoin", "ethereum", "crypto", "blockchain", "solana", "etf", "token", "stablecoin"],
                ["cricket", "ipl", "fifa", "world cup", "championship", "olympics", "nba", "f1", "premier league", "tournament", "final", "medal"],
                ["inflation", "gdp", "central bank", "fed", "rbi", "interest rate", "oil", "gold", "tariff", "recession"],
            ]
            matched_domains = 0
            keyword_hits = 0
            for bucket in domain_buckets:
                bucket_hit = False
                for kw in bucket:
                    if re.search(r'\b' + re.escape(kw) + r'\b', combined):
                        keyword_hits += 1
                        bucket_hit = True
                if bucket_hit:
                    matched_domains += 1
            if matched_domains == 0 and not article.get("sector"):
                return 45
            relevance_score = min(15 + keyword_hits * 5 + matched_domains * 5, 32)

        # 3. Importance & Factual Density (numbers, percentages, concrete events)
        importance_score = 0
        important_keywords = [
            "ipo", "earnings", "profit", "merger", "acquisition", "dividend",
            "crash", "rally", "policy", "rate", "revenue", "loss", "deal",
            "launch", "unveil", "agreement", "summit", "sanctions", "record", "breakthrough",
            "championship", "final", "billion", "million", "crore", "percent", "%"
        ]
        for term in important_keywords:
            if term in combined:
                importance_score += 7
        if re.search(r'\d+(?:\.\d+)?%|\$|₹|\d+(?:\.\d+)?x\b|\d+\s*(?:billion|million|crore|lakh|gb|tb)', combined):
            importance_score += 10
        importance_score = min(importance_score, 24)

        # 4. Freshness Scoring
        freshness_score = 8
        if is_test:
            freshness_score = 15
        else:
            try:
                pub_dt = datetime.fromisoformat(article["published_at"].replace("Z", "+00:00"))
                now_dt = datetime.now(timezone.utc)
                age_hours = (now_dt - pub_dt).total_seconds() / 3600.0
                if age_hours <= 12:
                    freshness_score = 15
                elif age_hours <= 24:
                    freshness_score = 12
                elif age_hours <= 48:
                    freshness_score = 7
                else:
                    freshness_score = 2
            except Exception:
                pass

        # 5. Source Credibility
        credibility_score = 12
        src_lower = (article.get("source") or "").lower()
        if any(s in src_lower for s in ["reuters", "bbc", "bloomberg", "economic times", "moneycontrol", "livemint", "techcrunch", "verge", "coindesk", "al jazeera", "espn"]):
            credibility_score = 17
        elif article.get("provider") == "rss":
            credibility_score = 15

        # 6. Impact Score
        impact_score = 0
        impact_keywords = [
            "soars", "soared", "surges", "surged", "plummets", "crashes", "plunges", "record",
            "jumps", "slumps", "tumbles", "historic", "unveils", "unveiled", "launches", "launched",
            "signs", "signed", "bans", "approves", "wins", "defeats", "clinches", "rallied",
            "strikes", "crisis", "warning", "surge", "multibagger", "drops", "dropped"
        ]
        for term in impact_keywords:
            if re.search(r'\b' + re.escape(term) + r'\b', combined):
                impact_score += 14
                break

        total_score = relevance_score + importance_score + freshness_score + credibility_score + impact_score
        return min(total_score, 100)

    async def get_daily_news(self, is_test: bool = False, scope: str = "all_categories") -> List[Dict[str, Any]]:
        print(f"News Engine: Fetching raw news articles (scope={scope})...")
        raw_list = []

        rss_articles = await self.rss.fetch_articles(scope=scope)
        raw_list.extend(rss_articles)

        if settings.NEWS_API_KEY:
            newsapi_articles = await self.newsapi.fetch_articles(scope=scope)
            raw_list.extend(newsapi_articles)

        if settings.GNEWS_API_KEY:
            gnews_articles = await self.gnews.fetch_articles(scope=scope)
            raw_list.extend(gnews_articles)

        if settings.FINNHUB_API_KEY:
            finnhub_articles = await self.finnhub.fetch_articles()
            raw_list.extend(finnhub_articles)

        print(f"News Engine: Fetched {len(raw_list)} raw articles.")

        unique_articles = []
        for raw_art in raw_list:
            raw_art["title"] = self.clean_text(raw_art.get("title", ""))
            raw_art["description"] = self.clean_text(raw_art.get("description", ""))

            score = self.filter_and_score(raw_art, is_test=is_test, scope=scope)
            raw_art["relevance_score"] = score

            if score < 70:
                continue

            is_duplicate = False
            for existing in unique_articles:
                if raw_art["url"] == existing["url"] or self.jaccard_similarity(raw_art["title"], existing["title"]) > 0.5:
                    is_duplicate = True
                    raw_art["duplicate_of"] = existing.get("id")
                    break

            if not is_duplicate:
                unique_articles.append(raw_art)

        unique_articles.sort(key=lambda x: x["relevance_score"], reverse=True)
        print(f"News Engine: Found {len(unique_articles)} unique articles above score limit 70.")
        return unique_articles

    async def enrich_article_content(self, article: Dict[str, Any], related_articles: List[Dict[str, Any]] = None) -> str:
        """Fetch full article body text for detailed 2-3 minute explainers without fabricating facts."""
        import html as html_lib
        import httpx

        base_text = self.clean_text(f"{article.get('title', '')}. {article.get('description', '')}")
        url = (article.get("url") or "").strip()
        extracted_text = ""

        if url.startswith("http"):
            try:
                headers = {
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
                }
                async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
                    resp = await client.get(url, headers=headers)
                    if resp.status_code == 200 and resp.text:
                        paras = re.findall(r"<p[^>]*>(.*?)</p>", resp.text, re.IGNORECASE | re.DOTALL)
                        clean_paras = []
                        for p in paras:
                            txt = re.sub(r"<[^>]+>", " ", p)
                            txt = html_lib.unescape(self.clean_text(txt))
                            if len(txt) >= 45 and not any(skip in txt.lower() for skip in [
                                "cookie", "subscribe", "newsletter", "all rights reserved",
                                "sign in", "copyright", "privacy policy", "read also"
                            ]):
                                clean_paras.append(txt)
                        if clean_paras:
                            extracted_text = "\n".join(clean_paras)[:4500]
            except Exception as e:
                print(f"News Engine: Could not fetch full body from {url}: {e}")

        sections = []
        if extracted_text and len(extracted_text) > len(base_text):
            sections.append(f"Primary Article Full Text:\n{extracted_text}")
        else:
            sections.append(f"Primary Article Summary:\n{base_text}")

        if related_articles and len(extracted_text) < 900:
            broader = []
            for rel in related_articles[:4]:
                if rel.get("url") != url and rel.get("title"):
                    broader.append(f"- {rel['title']}: {rel.get('description', '')}")
            if broader:
                sections.append("Broader Same-Day Market Context:\n" + "\n".join(broader))

        enriched = "\n\n".join(sections)
        article["raw_content"] = enriched
        return enriched
