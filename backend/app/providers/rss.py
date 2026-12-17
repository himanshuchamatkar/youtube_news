import xml.etree.ElementTree as ET
import httpx
from datetime import datetime
import email.utils
from typing import List, Dict, Any

class RSSProvider:
    def __init__(self):
        # Indian financial market feeds
        self.indian_feeds = {
            "Moneycontrol Markets": ("https://www.moneycontrol.com/rss/marketoutlook.xml", "STOCK_MARKET", "IN"),
            "Moneycontrol Business": ("https://www.moneycontrol.com/rss/business.xml", "BUSINESS_CORPORATE", "IN"),
            "Economic Times Stocks": ("https://economictimes.indiatimes.com/markets/stocks/rssfeeds/2146842.cms", "STOCK_MARKET", "IN"),
            "Livemint Markets": ("https://www.livemint.com/rss/markets", "STOCK_MARKET", "IN"),
        }
        # Verified open Tech Industry RSS feeds (no API key required)
        self.tech_feeds = {
            "TechCrunch": ("https://techcrunch.com/feed/", "TECHNOLOGY", "GLOBAL"),
            "The Verge": ("https://www.theverge.com/rss/index.xml", "TECHNOLOGY", "GLOBAL"),
            "Ars Technica": ("https://feeds.arstechnica.com/arstechnica/technology-lab", "TECHNOLOGY", "GLOBAL"),
            "MIT Technology Review": ("https://www.technologyreview.com/feed/", "TECHNOLOGY", "GLOBAL"),
            "Wired": ("https://www.wired.com/feed/rss", "TECHNOLOGY", "GLOBAL"),
            "Hacker News": ("https://hnrss.org/frontpage", "TECHNOLOGY", "GLOBAL"),
            "InfoQ": ("https://feed.infoq.com/", "TECHNOLOGY", "GLOBAL"),
            "IEEE Spectrum": ("https://spectrum.ieee.org/feeds/feed.rss", "TECHNOLOGY", "GLOBAL"),
        }
        # Multi-domain global & national reputable feeds
        self.global_feeds = {
            "BBC World News": ("https://feeds.bbci.co.uk/news/world/rss.xml", "INTERNATIONAL", "GLOBAL"),
            "BBC Business": ("https://feeds.bbci.co.uk/news/business/rss.xml", "BUSINESS_CORPORATE", "GLOBAL"),
            "CoinDesk Crypto": ("https://www.coindesk.com/arc/outboundfeeds/rss/", "CRYPTO", "GLOBAL"),
            "BBC Sport": ("https://feeds.bbci.co.uk/sport/rss.xml", "SPORTS", "GLOBAL"),
            "Al Jazeera World": ("https://www.aljazeera.com/xml/rss/all.xml", "GEOPOLITICS", "GLOBAL"),
        }
        self.feeds = {k: v[0] for k, v in self.indian_feeds.items()}

    async def fetch_articles(self, scope: str = "all_categories") -> List[Dict[str, Any]]:
        articles = []
        if scope == "tech_news":
            active_feeds = dict(self.tech_feeds)
        elif scope in ("indian_stocks", "finance_news"):
            active_feeds = dict(self.indian_feeds)
            if scope == "finance_news":
                active_feeds["BBC Business"] = self.global_feeds["BBC Business"]
        else:
            active_feeds = {}
            active_feeds.update(self.indian_feeds)
            active_feeds.update(self.tech_feeds)
            active_feeds.update(self.global_feeds)

        headers = {
            "User-Agent": "Mozilla/5.0 (compatible; NewsIntelligenceBot/2.0)"
        }
        async with httpx.AsyncClient(timeout=10.0, follow_redirects=True, headers=headers) as client:
            for feed_name, (url, domain_hint, country_code) in active_feeds.items():
                try:
                    response = await client.get(url)
                    if response.status_code != 200:
                        print(f"RSS Feed {feed_name} returned status {response.status_code}")
                        continue

                    root = ET.fromstring(response.content)
                    # Support standard RSS (<channel>/<item>) and Atom (<entry>)
                    channel = root.find("channel")
                    if channel is not None:
                        items = channel.findall("item")[:15]
                    else:
                        ns = {"atom": "http://www.w3.org/2005/Atom"}
                        items = root.findall("atom:entry", ns)[:15] or root.findall("entry")[:15]

                    for item in items:
                        title_el = item.find("title")
                        if title_el is None:
                            title_el = item.find("{http://www.w3.org/2005/Atom}title")
                        desc_el = item.find("description")
                        if desc_el is None:
                            desc_el = item.find("{http://www.w3.org/2005/Atom}summary") or item.find("{http://www.w3.org/2005/Atom}content")
                        link_el = item.find("link")
                        if link_el is None:
                            link_el = item.find("{http://www.w3.org/2005/Atom}link")
                        pub_el = item.find("pubDate")
                        if pub_el is None:
                            pub_el = item.find("{http://www.w3.org/2005/Atom}updated") or item.find("{http://www.w3.org/2005/Atom}published")

                        title = title_el.text.strip() if title_el is not None and title_el.text else ""
                        desc = desc_el.text.strip() if desc_el is not None and desc_el.text else ""
                        link = ""
                        if link_el is not None:
                            link = (link_el.text or link_el.attrib.get("href", "") or "").strip()

                        if not title or not link:
                            continue

                        if desc:
                            import re
                            desc = re.sub(r'<[^>]*>', ' ', desc)
                            desc = re.sub(r'\s+', ' ', desc).strip()

                        published_at = None
                        if pub_el is not None and pub_el.text:
                            raw_dt = pub_el.text.strip()
                            try:
                                dt = email.utils.parsedate_to_datetime(raw_dt)
                                published_at = dt.isoformat()
                            except Exception:
                                try:
                                    published_at = datetime.fromisoformat(raw_dt.replace("Z", "+00:00")).isoformat()
                                except Exception:
                                    published_at = datetime.utcnow().isoformat()
                        else:
                            published_at = datetime.utcnow().isoformat()

                        articles.append({
                            "title": title,
                            "description": desc,
                            "url": link,
                            "source": feed_name,
                            "provider": "rss",
                            "published_at": published_at,
                            "company": "",
                            "sector": domain_hint,
                            "country": country_code,
                            "raw_content": f"{title}\n{desc}"
                        })
                except Exception as e:
                    print(f"Error fetching RSS feed {feed_name}: {e}")
        return articles
