import os
import time
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload
from google.oauth2.credentials import Credentials
from typing import Dict, Any, List
from backend.app.core.config import settings

class YouTubeService:
    def __init__(self):
        self.client_id = settings.YOUTUBE_CLIENT_ID
        self.client_secret = settings.YOUTUBE_CLIENT_SECRET
        self.refresh_token = settings.YOUTUBE_REFRESH_TOKEN
        self._oauth_cooldown_until = 0.0
        self._oauth_warned = False

    def _is_oauth_in_cooldown(self) -> bool:
        if getattr(settings, "YOUTUBE_API_KEY", ""):
            return False
        return time.time() < self._oauth_cooldown_until

    def _handle_api_error(self, context: str, err: Exception):
        err_str = str(err)
        if "invalid_grant" in err_str or "expired or revoked" in err_str.lower():
            self._oauth_cooldown_until = time.time() + 300.0  # 5-minute cooldown
            if not self._oauth_warned:
                self._oauth_warned = True
                print("YouTube Service: OAuth Refresh Token expired/revoked! Run 'python scripts/get_youtube_token.py' to renew (and publish your OAuth app to Production in Google Cloud Console so it stops expiring every 7 days). Using public scraping fallback for analytics.")
        else:
            print(f"YouTube Service: {context} failed: {err}")

    def _get_credentials(self) -> Credentials:
        if not self.refresh_token or not self.client_id or not self.client_secret:
            raise ValueError("YouTube OAuth Client ID, Secret, and Refresh Token must be configured.")
        
        return Credentials(
            token=None, # Will refresh dynamically on request
            refresh_token=self.refresh_token,
            token_uri="https://oauth2.googleapis.com/token",
            client_id=self.client_id,
            client_secret=self.client_secret
        )

    def _get_api_client(self):
        if getattr(settings, "YOUTUBE_API_KEY", ""):
            return build("youtube", "v3", developerKey=settings.YOUTUBE_API_KEY)
        creds = self._get_credentials()
        return build("youtube", "v3", credentials=creds)

    def upload_short(self, video_path: str, title: str, description: str, tags: List[str], privacy_status: str = "public") -> Dict[str, Any]:
        print(f"YouTube Service: Starting video upload for {video_path}...")
        if not os.path.exists(video_path):
            raise FileNotFoundError(f"Video file not found at {video_path}")
            
        creds = self._get_credentials()
        youtube = build("youtube", "v3", credentials=creds)

        body = {
            "snippet": {
                "title": title[:100], # Max 100 characters
                "description": description,
                "tags": tags,
                "categoryId": "25" # News & Politics category
            },
            "status": {
                "privacyStatus": privacy_status,
                "selfDeclaredMadeForKids": False
            }
        }

        # MediaFileUpload chunksize=-1 means simple upload (perfect for small Shorts videos < 100MB)
        media = MediaFileUpload(video_path, mimetype="video/mp4", chunksize=-1, resumable=True)

        try:
            request = youtube.videos().insert(
                part="snippet,status",
                body=body,
                media_body=media
            )
            
            response = None
            while response is None:
                status, response = request.next_chunk()
                if status:
                    print(f"YouTube Service: Uploading... {int(status.progress() * 100)}% complete.")
                    
            video_id = response.get("id")
            youtube_url = f"https://youtu.be/{video_id}"
            print(f"YouTube Service: Upload success! Video ID: {video_id} | URL: {youtube_url}")
            
            return {
                "success": True,
                "video_id": video_id,
                "youtube_url": youtube_url
            }
        except Exception as e:
            print(f"YouTube Service: Video upload failed: {e}")
            raise e

    def set_thumbnail(self, video_id: str, thumbnail_path: str) -> bool:
        """Upload custom YouTube thumbnail (gracefully ignored if channel lacks custom thumbnail permission)."""
        if not video_id or not thumbnail_path or not os.path.exists(thumbnail_path):
            return False
        try:
            creds = self._get_credentials()
            youtube = build("youtube", "v3", credentials=creds)
            media = MediaFileUpload(thumbnail_path, mimetype="image/jpeg")
            youtube.thumbnails().set(videoId=video_id, media_body=media).execute()
            print(f"YouTube Service: Custom thumbnail attached for {video_id}")
            return True
        except Exception as e:
            print(f"YouTube Service: Custom thumbnail skipped ({e})")
            return False

    def fetch_channel_metrics(self) -> Dict[str, Any]:
        # Try official YouTube API first (skip if OAuth token is in cooldown)
        if not self._is_oauth_in_cooldown():
            try:
                youtube = self._get_api_client()
                if getattr(settings, "YOUTUBE_API_KEY", ""):
                    res = youtube.channels().list(forHandle="@himanshuChamatkar", part="statistics").execute()
                else:
                    res = youtube.channels().list(mine=True, part="statistics").execute()
                    
                if res.get("items"):
                    stats = res["items"][0]["statistics"]
                    sub_count = int(stats.get("subscriberCount", 0))
                    total_views = int(stats.get("viewCount", 0))
                    vid_count = int(stats.get("videoCount", 0))
                    print(f"YouTube Service: Fetched channel stats via API (Subs: {sub_count}, Views: {total_views}, Videos: {vid_count})")
                    return {
                        "subscriber_count": sub_count,
                        "total_views": total_views,
                        "total_videos": vid_count,
                        "total_likes": 0,
                        "total_comments": 0,
                        "success": True
                    }
            except Exception as e:
                self._handle_api_error("Fetching channel metrics via API", e)

        # Fallback: Scrape public handle page
        try:
            import httpx
            import re
            url = "https://www.youtube.com/@himanshuChamatkar"
            headers = {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
            }
            r = httpx.get(url, headers=headers, timeout=3.0)
            if r.status_code != 200:
                return self._get_mock_metrics()
                
            sub_match = re.search(r'"subscriberCountText":\s*\{[^}]*"(?:simpleText|label)":\s*"([^"]+)"', r.text)
            sub_text = sub_match.group(1) if sub_match else ""
            if not sub_text:
                sub_matches = re.findall(r'"([0-9.,]+M?K? subscribers?)"', r.text)
                sub_text = sub_matches[0] if sub_matches else "0"
                
            video_match = re.search(r'"videoCountText":\s*\{[^}]*"(?:simpleText|label)":\s*"([^"]+)"', r.text)
            video_text = video_match.group(1) if video_match else ""
            if not video_text:
                video_matches = re.findall(r'"([0-9.,]+ videos?)"', r.text)
                video_text = video_matches[0] if video_matches else "0"

            sub_count = 0
            sub_clean = sub_text.lower().replace("subscribers", "").replace("subscriber", "").strip()
            if "m" in sub_clean:
                sub_count = int(float(sub_clean.replace("m", "")) * 1000000)
            elif "k" in sub_clean:
                sub_count = int(float(sub_clean.replace("k", "")) * 1000)
            else:
                try:
                    sub_count = int(sub_clean.replace(",", ""))
                except ValueError:
                    sub_count = 0
                    
            vid_count = 0
            vid_clean = video_text.lower().replace("videos", "").replace("video", "").strip()
            try:
                vid_count = int(vid_clean.replace(",", ""))
            except ValueError:
                vid_count = 0
                
            return {
                "subscriber_count": sub_count,
                "total_views": 0, # Will be summed from database
                "total_videos": vid_count,
                "total_likes": 0,
                "total_comments": 0,
                "success": True
            }
        except Exception as e:
            print(f"YouTube Service: Scraping channel metrics failed: {e}")
            return self._get_mock_metrics()

    def fetch_video_metrics(self, youtube_video_id: str) -> Dict[str, Any]:
        # Fetches views, likes, comments for a specific video by scraping the public watch page
        try:
            import httpx
            import re
            url = f"https://www.youtube.com/watch?v={youtube_video_id}"
            headers = {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                "Accept-Language": "en-US,en;q=0.9"
            }
            r = httpx.get(url, headers=headers, timeout=3.0)
            if r.status_code != 200:
                return {"views": 0, "likes": 0, "comments": 0, "success": False}
                
            # Parse views
            view_match = re.search(r'"viewCount":\s*"([0-9]+)"', r.text)
            views = int(view_match.group(1)) if view_match else 0
            
            # Parse likes
            like_match = re.search(r'"likeCountText":\s*\{[^}]*"simpleText":\s*"([^"]+)"', r.text)
            like_text = like_match.group(1) if like_match else ""
            if not like_text:
                like_matches = re.findall(r'"([0-9,]+ likes?)"', r.text)
                like_text = like_matches[0] if like_matches else "0"
                
            likes = 0
            like_clean = like_text.lower().replace("likes", "").replace("like", "").replace(",", "").strip()
            try:
                if "k" in like_clean:
                    likes = int(float(like_clean.replace("k", "")) * 1000)
                elif "m" in like_clean:
                    likes = int(float(like_clean.replace("m", "")) * 1000000)
                else:
                    likes = int(like_clean)
            except ValueError:
                likes = 0
                
            return {
                "views": views,
                "likes": likes,
                "comments": 0,
                "success": True
            }
        except Exception as e:
            print(f"YouTube Service: Scraping video metrics failed for {youtube_video_id}: {e}")
            return {"views": 0, "likes": 0, "comments": 0, "success": False}

    def fetch_multiple_videos_metrics(self, video_ids: List[str]) -> Dict[str, Dict[str, int]]:
        res_dict = {}
        if not video_ids:
            return res_dict
            
        # Try official YouTube API list first (skip if OAuth token is in cooldown)
        if not self._is_oauth_in_cooldown():
            try:
                youtube = self._get_api_client()
                
                chunks = [video_ids[i:i + 50] for i in range(0, len(video_ids), 50)]
                for chunk in chunks:
                    id_str = ",".join(chunk)
                    res = youtube.videos().list(id=id_str, part="statistics").execute()
                    for item in res.get("items", []):
                        vid_id = item["id"]
                        stats = item.get("statistics", {})
                        res_dict[vid_id] = {
                            "views": int(stats.get("viewCount", 0)),
                            "likes": int(stats.get("likeCount", 0)),
                            "comments": int(stats.get("commentCount", 0))
                        }
                print(f"YouTube Service: Fetched {len(res_dict)} video metrics via API")
                return res_dict
            except Exception as e:
                self._handle_api_error("Fetching video metrics via API", e)

        # Fallback to watch page scraping
        for vid_id in video_ids:
            metrics = self.fetch_video_metrics(vid_id)
            if metrics.get("success", False):
                res_dict[vid_id] = {
                    "views": metrics["views"],
                    "likes": metrics["likes"],
                    "comments": metrics["comments"]
                }
        return res_dict

    def _get_mock_metrics(self) -> Dict[str, Any]:
        return {
            "subscriber_count": 0,
            "total_views": 0,
            "total_likes": 0,
            "total_comments": 0,
            "total_videos": 0,
            "success": False
        }

    def fetch_channel_videos(self) -> List[Dict[str, Any]]:
        if self._is_oauth_in_cooldown():
            return []
        video_list = []
        try:
            youtube = self._get_api_client()
            
            # 1. Get channel uploads playlist ID
            if getattr(settings, "YOUTUBE_API_KEY", ""):
                res = youtube.channels().list(forHandle="@himanshuChamatkar", part="contentDetails").execute()
            else:
                res = youtube.channels().list(mine=True, part="contentDetails").execute()
                
            if not res.get("items"):
                return []
                
            uploads_playlist_id = res["items"][0]["contentDetails"]["relatedPlaylists"]["uploads"]
            
            # 2. Get playlist items (up to 50 latest videos)
            playlist_res = youtube.playlistItems().list(
                playlistId=uploads_playlist_id,
                part="snippet",
                maxResults=50
            ).execute()
            
            items = playlist_res.get("items", [])
            if not items:
                return []
                
            video_ids = [item["snippet"]["resourceId"]["videoId"] for item in items]
            
            # 3. Get detailed status, statistics, duration, and video aspect ratio
            id_str = ",".join(video_ids)
            videos_res = youtube.videos().list(
                id=id_str,
                part="snippet,statistics,status,contentDetails,fileDetails"
            ).execute()
            
            import re as _re
            def _parse_iso_dur(iso_str: str) -> int:
                m = _re.match(r"PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?", iso_str or "")
                if not m:
                    return 45
                h = int(m.group(1) or 0)
                mins = int(m.group(2) or 0)
                s = int(m.group(3) or 0)
                return h * 3600 + mins * 60 + s

            for item in videos_res.get("items", []):
                vid_id = item["id"]
                snippet = item.get("snippet", {})
                stats = item.get("statistics", {})
                status = item.get("status", {})
                content_details = item.get("contentDetails", {})
                file_details = item.get("fileDetails", {})
                streams = file_details.get("videoStreams") or []
                dur_sec = _parse_iso_dur(content_details.get("duration", ""))
                title_str = snippet.get("title", "YouTube Video")

                # Classify True Landscape (16:9) vs Vertical Short (9:16)
                if streams and streams[0].get("widthPixels") and streams[0].get("heightPixels"):
                    w = int(streams[0]["widthPixels"])
                    h = int(streams[0]["heightPixels"])
                    is_short = (h >= w)
                else:
                    is_short = (dur_sec <= 60) and ("Market Deep Dive" not in title_str)
                
                privacy = status.get("privacyStatus", "public") # public, private, unlisted
                is_test = privacy in ["private", "unlisted"]
                
                video_list.append({
                    "id": vid_id,
                    "title": title_str,
                    "published_at": snippet.get("publishedAt", ""),
                    "views": int(stats.get("viewCount", 0)),
                    "likes": int(stats.get("likeCount", 0)),
                    "comments": int(stats.get("commentCount", 0)),
                    "status": "test" if is_test else "uploaded",
                    "is_test": is_test,
                    "is_short": is_short,
                    "youtube_url": f"https://youtu.be/{vid_id}",
                    "duration": dur_sec,
                    "job_id": ""
                })
            
            # Sort by publish time descending
            video_list.sort(key=lambda x: x["published_at"], reverse=True)
            return video_list
            
        except Exception as e:
            self._handle_api_error("Fetching channel videos via API", e)
            return []
