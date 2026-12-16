import os
import glob
import time
import traceback
import threading
from datetime import datetime, date, timezone
from typing import Dict, Any, Optional
from backend.app.core.config import settings
from backend.app.core.supabase_client import get_supabase_client
from backend.app.services.news_engine import NewsEngine
from backend.app.services.gemini_service import GeminiService
from backend.app.services.media_service import MediaService
from backend.app.services.youtube_service import YouTubeService

class JobManager:
    def __init__(self):
        self.news_engine = NewsEngine()
        self.gemini = GeminiService()
        self.media = MediaService()
        self.youtube = YouTubeService()
        self.cancelled_jobs = set()
        self.active_jobs = set()
        self._jobs_lock = threading.Lock()

    def log_stage(self, supabase: Any, job_id: str, stage: str, status: str, message: str, duration: float = 0.0, error: Optional[str] = None):
        # Writes verbose logs to job_logs table
        try:
            supabase.table("job_logs").insert({
                "job_id": job_id,
                "stage": stage,
                "status": status,
                "message": message,
                "duration": duration,
                "error": error
            }).execute()
        except Exception as e:
            print(f"JobManager: Failed to write job log: {e}")

    def update_job_progress(self, supabase: Any, job_id: str, status: str, progress: int, current_stage: str, error_message: Optional[str] = None):
        # Updates progress parameters in video_jobs table
        update_data = {
            "status": status,
            "progress": progress,
            "current_stage": current_stage
        }
        if status == "COMPLETED":
            update_data["completed_at"] = datetime.now(timezone.utc).isoformat()
        if error_message:
            update_data["error_message"] = error_message

        try:
            supabase.table("video_jobs").update(update_data).eq("id", job_id).execute()
        except Exception as e:
            print(f"JobManager: Failed to update job status: {e}")

    def acquire_job_lock(self, supabase: Any, today_date: str, is_test: bool = False) -> str:
        # Tries to insert a job for today. Enforces date-level unique lock ONLY for production runs.
        try:
            if is_test:
                # In test mode, bypass unique locks and insert a test job
                res = supabase.table("video_jobs").insert({
                    "job_date": today_date,
                    "status": "RUNNING",
                    "progress": 0,
                    "current_stage": "initialized",
                    "is_test": True
                }).execute()
                if res.data:
                    return res.data[0]["id"]
                raise ValueError("Failed to create test job row.")

            # Check if there is already a production job
            res = supabase.table("video_jobs").select("*").eq("job_date", today_date).eq("is_test", False).execute()
            if res.data:
                existing_job = res.data[0]
                job_id = existing_job["id"]

                if job_id in self.active_jobs:
                    print(f"JobManager: Production job {job_id} is already running. Returning active job.")
                    return job_id
                
                # Reset existing job to RUNNING (allows unlimited retries) and clear old stage logs
                print(f"JobManager: Re-running production job {job_id} for date {today_date}...")
                try:
                    supabase.table("job_logs").delete().eq("job_id", job_id).execute()
                except Exception as log_del_err:
                    print(f"JobManager: Failed to clear old logs on re-run: {log_del_err}")
                supabase.table("video_jobs").update({
                    "status": "RUNNING",
                    "progress": 0,
                    "current_stage": "initialized",
                    "error_message": None,
                    "started_at": datetime.now(timezone.utc).isoformat(),
                    "completed_at": None
                }).eq("id", job_id).execute()
                
                return job_id

            # Insert new production job row
            res = supabase.table("video_jobs").insert({
                "job_date": today_date,
                "status": "RUNNING",
                "progress": 0,
                "current_stage": "initialized",
                "is_test": False
            }).execute()
            
            if res.data:
                return res.data[0]["id"]
            raise ValueError("Failed to create production job row.")
            
        except Exception as e:
            # Re-raise if it's our own error, else check for unique constraint violation
            if "already exists" in str(e):
                raise e
            # Check if unique constraint error
            if "duplicate key" in str(e) or "23505" in str(e):
                # Try to load and reset again to handle race conditions
                res = supabase.table("video_jobs").select("*").eq("job_date", today_date).eq("is_test", False).execute()
                if res.data:
                    job_id = res.data[0]["id"]
                    try:
                        supabase.table("job_logs").delete().eq("job_id", job_id).execute()
                    except Exception:
                        pass
                    supabase.table("video_jobs").update({
                        "status": "RUNNING",
                        "progress": 0,
                        "current_stage": "initialized",
                        "error_message": None,
                        "started_at": datetime.now(timezone.utc).isoformat(),
                        "completed_at": None
                    }).eq("id", job_id).execute()
                    return job_id
            raise e

    def run_daily_pipeline(self, job_id: str, is_test: bool = False):
        # Worker function executing the entire News -> Script -> Render -> Upload pipeline
        supabase = get_supabase_client()
        start_time = time.time()
        
        try:
            print(f"JobManager: Starting pipeline execution for Job {job_id} (Test Mode: {is_test})...")

            # Load pipeline runtime settings
            cfg_map = {}
            try:
                cfg_res = supabase.table("settings").select("key, value").execute()
                for row in (cfg_res.data or []):
                    cfg_map[row["key"]] = row["value"]
            except Exception:
                pass

            video_format = str(cfg_map.get("video_format", "short")).lower().strip()
            if video_format not in ("short", "long"):
                video_format = "short"

            try:
                short_max_dur = max(15, min(180, int(cfg_map.get("short_max_duration", 60))))
            except Exception:
                short_max_dur = 60
            try:
                long_max_dur = max(30, min(180, int(cfg_map.get("long_max_duration", 150))))
            except Exception:
                long_max_dur = 150

            target_max_dur = long_max_dur if video_format == "long" else short_max_dur
            voice_name = cfg_map.get("default_tts_voice", "en-IN-Wavenet-C")
            print(f"JobManager: Mode={video_format.upper()} | MaxDuration={target_max_dur}s | Voice={voice_name}")
            
            def check_cancellation():
                if job_id in self.cancelled_jobs:
                    raise ValueError("Job cancelled by user")

            check_cancellation()
            
            # --- STAGE 1: FETCHING NEWS ---
            self.update_job_progress(supabase, job_id, "FETCHING_NEWS", 5, "Fetching raw news from all providers")
            self.log_stage(supabase, job_id, "FETCHING_NEWS", "INFO", "Started news ingestion from all providers.")
            s1_start = time.time()
            
            # Run news engine
            loop = threading.Event()
            # Run async news fetching
            import asyncio
            try:
                loop = asyncio.new_event_loop()
                asyncio.set_event_loop(loop)
                articles = loop.run_until_complete(self.news_engine.get_daily_news(is_test=is_test))
            finally:
                loop.close()
                
            s1_dur = time.time() - s1_start
            
            # Fallback for Test Mode on weekends / holiday market closures
            if not articles and is_test:
                print("JobManager: Test Mode found 0 articles. Injecting a mock Indian Stock Market news story for end-to-end testing.")
                articles = [{
                    "title": "Tata Motors Profit Surges 15% as Q1 Net Profit Reaches Rs 3,200 Crore",
                    "description": "Tata Motors reported strong quarterly earnings with its consolidated net profit jumping 15 percent to Rs 3,200 crore for the first quarter, driven by margin improvements in its JLR segment and strong passenger car sales in India. Operational revenue grew by 9.4 percent to Rs 1,02,236 crore. Brokerages maintain a buy rating.",
                    "url": "https://www.moneycontrol.com/news/business/markets/tata-motors-q1-net-profit-jumps-15-percent-1234567.html",
                    "source": "Moneycontrol",
                    "provider": "rss",
                    "published_at": datetime.now(timezone.utc).isoformat(),
                    "company": "Tata Motors",
                    "sector": "Automobile",
                    "country": "India",
                    "relevance_score": 95,
                    "status": "raw"
                }]

            # Write fetched articles to database
            for art in articles:
                try:
                    supabase.table("news_articles").upsert({
                        "title": art["title"],
                        "description": art["description"],
                        "url": art["url"],
                        "source": art["source"],
                        "provider": art["provider"],
                        "published_at": art["published_at"],
                        "company": art["company"],
                        "sector": art["sector"],
                        "country": art["country"],
                        "relevance_score": art["relevance_score"],
                        "status": "raw"
                    }, on_conflict="url").execute()
                except Exception as db_err:
                    print(f"JobManager: Failed to save raw article to DB: {db_err}")

            self.log_stage(supabase, job_id, "FETCHING_NEWS", "SUCCESS", f"Ingested {len(articles)} candidate articles above score 70.", duration=s1_dur)

            if not articles:
                self.update_job_progress(supabase, job_id, "SKIPPED", 100, "Skipped - No qualified news")
                self.log_stage(supabase, job_id, "COMPLETED", "WARNING", "No qualified Indian news articles found (NO_QUALIFIED_NEWS). Job skipped.")
                return

            check_cancellation()
            # --- STAGE 2: ANALYZING & SELECTING WINNER ---
            self.update_job_progress(supabase, job_id, "ANALYZING", 20, "Analyzing and selecting best story")
            self.log_stage(supabase, job_id, "ANALYZING", "INFO", "Starting Gemini evaluations on top articles.")
            s2_start = time.time()
            
            winner_article = None
            winner_evaluation = None
            
            for candidate in articles[:5]:
                try:
                    db_art = supabase.table("news_articles").select("id").eq("url", candidate["url"]).execute()
                    candidate_id = db_art.data[0]["id"] if db_art.data else None
                    candidate["id"] = candidate_id
                    
                    eval_result = self.gemini.evaluate_article(candidate)
                    print(f"Gemini Eval Title: {candidate['title'][:40]} | Selected: {eval_result.selected} | Score: {eval_result.score}")
                    
                    if eval_result.selected and eval_result.category == "INDIAN_STOCK_MARKET" and not eval_result.needs_verification:
                        if winner_article is None or eval_result.score > winner_evaluation.score:
                            winner_article = candidate
                            winner_evaluation = eval_result
                except Exception as eval_err:
                    print(f"JobManager: Failed to evaluate candidate: {eval_err}")

            s2_dur = time.time() - s2_start

            # Fallback if Gemini failed or rate-limited
            if not winner_article and articles:
                print("JobManager: Gemini evaluation failed or rate-limited. Falling back to heuristic selection...")
                winner_article = articles[0]
                from backend.app.services.gemini_service import NewsEvaluation
                winner_evaluation = NewsEvaluation(
                    selected=True,
                    score=winner_article.get("relevance_score", 85),
                    category="INDIAN_STOCK_MARKET",
                    reason="Heuristic fallback selection due to Gemini rate limits.",
                    market_impact="HIGH",
                    company=winner_article.get("company") or "Market",
                    sector=winner_article.get("sector") or "General",
                    needs_verification=False
                )
                db_art = supabase.table("news_articles").select("id").eq("url", winner_article["url"]).execute()
                winner_article["id"] = db_art.data[0]["id"] if db_art.data else None

            if not winner_article:
                self.update_job_progress(supabase, job_id, "SKIPPED", 100, "Skipped - No article selected by AI")
                self.log_stage(supabase, job_id, "COMPLETED", "WARNING", "Gemini did not select any article as qualified. Job skipped.", duration=s2_dur)
                return

            # Update winner article status in DB
            if winner_article.get("id"):
                supabase.table("news_articles").update({"status": "selected"}).eq("id", winner_article["id"]).execute()
            
            # Insert into daily_selections (clearing previous selection for today first)
            if winner_article.get("id"):
                if not is_test:
                    today_date = date.today().isoformat()
                    try:
                        supabase.table("daily_selections").delete().eq("date", today_date).eq("is_test", False).execute()
                    except Exception as del_err:
                        print(f"JobManager: Failed to delete previous daily selection: {del_err}")
                
                supabase.table("daily_selections").insert({
                    "news_article_id": winner_article["id"],
                    "score": winner_evaluation.score,
                    "selection_reason": winner_evaluation.reason,
                    "is_test": is_test
                }).execute()

            self.log_stage(
                supabase, job_id, "ANALYZING", "SUCCESS", 
                f"Selected winner article: '{winner_article['title'][:60]}...' | Company: {winner_evaluation.company} | Sector: {winner_evaluation.sector}", 
                duration=s2_dur
            )

            # Enrich winner article body for detailed 2-3 minute landscape videos
            if video_format == "long" or target_max_dur > 75:
                loop_enrich = asyncio.new_event_loop()
                asyncio.set_event_loop(loop_enrich)
                try:
                    loop_enrich.run_until_complete(
                        self.news_engine.enrich_article_content(winner_article, related_articles=articles)
                    )
                except Exception as enr_err:
                    print(f"JobManager: Article enrichment warning: {enr_err}")
                finally:
                    loop_enrich.close()

            check_cancellation()
            # --- STAGE 3: SCRIPT GENERATING ---
            self.update_job_progress(supabase, job_id, "SCRIPTING", 35, f"Generating {video_format} narration script (~{target_max_dur}s)")
            s3_start = time.time()

            long_script_data = None
            if video_format == "long":
                try:
                    long_script_data = self.gemini.generate_long_script(winner_article, target_duration_sec=target_max_dur)
                except Exception as long_err:
                    print(f"JobManager: Long script AI failed ({long_err}). Building multi-scene fallback...")
                    from backend.app.services.gemini_service import LongScriptOutput, LongSceneItem
                    clean_title = winner_article["title"].split(" | ")[0][:75]
                    desc = winner_article.get("description") or "Latest Indian stock market development."
                    long_script_data = LongScriptOutput(
                        title=f"{clean_title} | Market Deep Dive",
                        theme="cyber_terminal",
                        bgMotif="grid_pulse",
                        headerStyle="editorial_badge",
                        description=f"Market Deep Dive: {winner_article['title']}\n\nDisclaimer: For informational purposes only.",
                        hashtags=["IndianStockMarket", "Nifty50", "Sensex", "FinanceAnalysis"],
                        source_urls=[winner_article["url"]],
                        scenes=[
                            LongSceneItem(
                                id="scene_1", layout="breaking_ticker", badge="Market Alert",
                                headline=clean_title, subtitle="Full Market Breakdown", icon="alert",
                                narration=f"Big update from the Indian markets today. {clean_title}. {desc}",
                                bullets=[clean_title[:48], f"Sector: {winner_evaluation.sector}", "Institutional watch active"],
                            ),
                            LongSceneItem(
                                id="scene_2", layout="cascade_flow", badge="Impact Chain",
                                headline="How This Impacts The Sector", icon="layers",
                                narration="Investors and analysts are carefully tracking how this announcement ripples across sector peers, trading volumes, and near-term quarterly earnings expectations.",
                                steps=[
                                    {"title": "Primary Trigger", "detail": clean_title[:60], "icon": "zap"},
                                    {"title": "Sector Ripple", "detail": f"Peers in {winner_evaluation.sector} in focus", "icon": "layers"},
                                    {"title": "Investor Watch", "detail": "Monitor price volume & guidance", "icon": "trending-up"},
                                ],
                            ),
                            LongSceneItem(
                                id="scene_3", layout="split_versus", badge="Outlook",
                                headline="Opportunities vs Key Risks", icon="target",
                                narration="On the opportunity side, strong fundamentals could support sentiment. On the risk side, broader market volatility and valuations remain key factors to monitor closely.",
                                leftCol={"title": "Key Catalysts", "points": ["Earnings momentum", "Sector tailwinds"], "tone": "positive", "icon": "trending-up"},
                                rightCol={"title": "Watch Points", "points": ["Market volatility", "Margin pressure"], "tone": "negative", "icon": "alert"},
                            ),
                            LongSceneItem(
                                id="scene_4", layout="takeaway_checklist", badge="Takeaways",
                                headline="What Investors Are Watching Next", icon="check",
                                narration="Keep an eye on official exchange filings and upcoming volume trends. Please like, share, and subscribe for daily data-backed Indian stock market insights.",
                                bullets=["Track official NSE/BSE filings", "Watch institutional volumes", "Stay disciplined with risk"],
                            ),
                        ],
                    )
                    long_script_data = self.gemini._normalize_long_script(long_script_data, winner_article, {})

                combined_narration = "\n\n".join(sc.narration for sc in long_script_data.scenes)
                from backend.app.services.gemini_service import ScriptOutput
                script_data = ScriptOutput(
                    title=long_script_data.title,
                    hook=long_script_data.scenes[0].headline if long_script_data.scenes else long_script_data.title,
                    script=combined_narration,
                    description=long_script_data.description,
                    hashtags=long_script_data.hashtags,
                    source_urls=long_script_data.source_urls,
                    disclaimer=long_script_data.disclaimer,
                )
            else:
                try:
                    script_data = self.gemini.generate_script(winner_article, target_duration_sec=target_max_dur)
                except Exception as script_err:
                    print(f"JobManager: Failed to generate script via Gemini: {script_err}. Using template fallback.")
                    from backend.app.services.gemini_service import ScriptOutput
                    title = winner_article["title"]
                    clean_title = title.split(" | ")[0]
                    if len(clean_title) > 65:
                        clean_title = clean_title[:62] + "..."
                    
                    desc_text = winner_article.get("description") or "Latest stock news update."
                    if len(desc_text) > 120:
                        desc_text = desc_text[:117] + "..."
                        
                    script_data = ScriptOutput(
                        title=f"{clean_title} | Indian Stock Market Today",
                        hook=f"Major update from the Indian stock market today: {clean_title}!",
                        script=(
                            f"Here is a critical stock market update. {clean_title}. "
                            f"{desc_text} "
                            "Investors are closely watching the market reaction tomorrow morning as trading begins. "
                            "For more daily updates, like, share, and subscribe to our channel."
                        ),
                        description=f"Market Update: {winner_article['title']}\n\nDisclaimer: This content is for informational purposes only and is not financial advice.",
                        hashtags=["StockMarket", "India", "FinanceNews", "NSE"],
                        source_urls=[winner_article["url"]],
                        disclaimer="This content is for informational purposes only and is not financial advice."
                    )
                
                # Force the last line to be the common CTA line for Shorts
                cta_end = " Please like, share, and subscribe!"
                if not script_data.script.strip().endswith(("subscribe!", "subscribe.")):
                    script_data.script = script_data.script.strip()
                    if script_data.script.endswith((".", "!", "?")):
                        script_data.script += cta_end
                    else:
                        script_data.script += "." + cta_end
            
            if winner_article.get("id"):
                supabase.table("scripts").insert({
                    "news_article_id": winner_article["id"],
                    "script": script_data.script,
                    "title": script_data.title,
                    "description": script_data.description,
                    "hashtags": script_data.hashtags,
                    "model": self.gemini.model_name
                }).execute()
            
            s3_dur = time.time() - s3_start
            style_note = f" | Theme: {long_script_data.theme}" if long_script_data else ""
            self.log_stage(supabase, job_id, "SCRIPTING", "SUCCESS", f"Generated {video_format} script. Title: '{script_data.title}'{style_note}", duration=s3_dur)

            check_cancellation()
            # --- STAGES 4, 5, 6: AUDIO, VISUALS & RENDERING ---
            def on_media_stage(stage: str, status: str, message: str, duration: float = 0.0):
                progress_weights = {
                    "GENERATING_AUDIO": 45,
                    "GENERATING_VISUALS": 60,
                    "RENDERING": 75
                }
                if status == "INFO":
                    self.update_job_progress(supabase, job_id, stage, progress_weights.get(stage, 50), message)
                self.log_stage(supabase, job_id, stage, status, message, duration=duration)

            loop2 = asyncio.new_event_loop()
            asyncio.set_event_loop(loop2)
            try:
                if video_format == "long" and long_script_data is not None:
                    long_dict = long_script_data.model_dump() if hasattr(long_script_data, "model_dump") else long_script_data.dict()
                    long_dict["company"] = winner_evaluation.company
                    long_dict["sector"] = winner_evaluation.sector
                    rendered_video_path = loop2.run_until_complete(
                        self.media.generate_long_video(
                            winner_article, long_dict, job_id,
                            voice_name=voice_name, stage_callback=on_media_stage
                        )
                    )
                else:
                    script_dict = {
                        "script": script_data.script,
                        "title": script_data.title,
                        "company": winner_evaluation.company,
                        "sector": winner_evaluation.sector
                    }
                    rendered_video_path = loop2.run_until_complete(
                        self.media.generate_video(
                            winner_article, script_dict, job_id,
                            stage_callback=on_media_stage, voice_name=voice_name
                        )
                    )
            finally:
                loop2.close()

            check_cancellation()
            # --- STAGE 7: QUALITY CHECK / VALIDATING ---
            self.update_job_progress(supabase, job_id, "VALIDATING", 80, "Running video quality validation")
            s5_start = time.time()
            
            if not os.path.exists(rendered_video_path):
                raise FileNotFoundError("Rendered video file is missing.")
                
            v_size = os.path.getsize(rendered_video_path)
            if v_size < 256 * 1024:
                raise ValueError("Rendered video file size is too small.")
                
            v_duration = self.media.ffmpeg.get_audio_duration(rendered_video_path)
            min_allowed = 10.0
            max_allowed = min(220.0, float(target_max_dur) + 40.0)
            if not (min_allowed <= v_duration <= max_allowed):
                raise ValueError(f"Video duration ({v_duration:.1f}s) is outside the configured {min_allowed:.0f}-{max_allowed:.0f}s boundary.")
                
            s5_dur = time.time() - s5_start
            res_label = "1920x1080 Landscape" if video_format == "long" else "1080x1920 Short"
            self.log_stage(supabase, job_id, "VALIDATING", "SUCCESS", f"{res_label} passed checks. Duration: {v_duration:.2f}s | Size: {v_size/1024/1024:.2f}MB", duration=s5_dur)

            check_cancellation()
            # --- STAGE 8: UPLOADING ---
            configured_privacy = str(cfg_map.get("youtube_privacy", "public")).lower()
            privacy = "unlisted" if is_test else (configured_privacy if configured_privacy in ("public", "private", "unlisted") else "public")
            title_prefix = "[TEST] " if is_test else ""
            status_str = "test" if is_test else "uploaded"
            
            auto_upload_enabled = str(cfg_map.get("auto_upload", "true")).lower() != "false"
            has_yt_creds = bool(self.youtube.client_id and self.youtube.client_secret and self.youtube.refresh_token)

            if auto_upload_enabled and has_yt_creds:
                self.update_job_progress(supabase, job_id, "UPLOADING", 90, f"Uploading {video_format.capitalize()} video to YouTube ({privacy.capitalize()})")
                s6_start = time.time()
                
                upload_res = self.youtube.upload_short(
                    video_path=rendered_video_path,
                    title=f"{title_prefix}{script_data.title}",
                    description=f"{script_data.description}\n\nSources:\n- {winner_article.get('source')}\n\nDisclaimer: {script_data.disclaimer}",
                    tags=script_data.hashtags,
                    privacy_status=privacy
                )
                
                supabase.table("videos").insert({
                    "job_id": job_id,
                    "title": f"{title_prefix}{script_data.title}",
                    "description": script_data.description,
                    "youtube_video_id": upload_res["video_id"],
                    "youtube_url": upload_res["youtube_url"],
                    "duration": int(v_duration),
                    "source_urls": [winner_article["url"]],
                    "status": status_str
                }).execute()

                s6_dur = time.time() - s6_start
                self.log_stage(supabase, job_id, "UPLOADING", "SUCCESS", f"Uploaded successfully to YouTube ({privacy}): {upload_res['youtube_url']}", duration=s6_dur)

                # Clean up rendered video post-upload
                if os.path.exists(rendered_video_path):
                    try:
                        os.remove(rendered_video_path)
                        print("JobManager: Temporary rendered video deleted successfully.")
                    except Exception as del_err:
                        print(f"JobManager: Failed to delete final video file: {del_err}")
            else:
                reason = "Auto-upload disabled in settings" if not auto_upload_enabled else "YouTube OAuth credentials not configured"
                print(f"JobManager: Skipping YouTube upload ({reason}). Video preserved at {rendered_video_path}.")
                self.log_stage(supabase, job_id, "UPLOADING", "SKIPPED", f"YouTube upload skipped ({reason}). Video saved locally.", duration=0.1)

                supabase.table("videos").insert({
                    "job_id": job_id,
                    "title": f"{title_prefix}{script_data.title}",
                    "description": script_data.description,
                    "youtube_video_id": f"local_{job_id[:8]}",
                    "youtube_url": f"/api/jobs/{job_id}/video",
                    "duration": int(v_duration),
                    "source_urls": [winner_article["url"]],
                    "status": "test" if is_test else "local"
                }).execute()

            # Complete Job
            total_dur = time.time() - start_time
            self.update_job_progress(supabase, job_id, "COMPLETED", 100, f"Completed successfully ({'Test Mode' if is_test else 'Production Mode'})")
            self.log_stage(supabase, job_id, "COMPLETED", "SUCCESS", f"Pipeline completed in {total_dur:.2f}s. Video published as {privacy}!", duration=total_dur)

        except Exception as e:
            trace = traceback.format_exc()
            print(f"JobManager: Critical Pipeline Failure:\n{trace}")
            
            total_dur = time.time() - start_time
            
            # Determine if this was a cancellation or a real failure
            is_cancelled = job_id in self.cancelled_jobs or "cancelled by user" in str(e).lower()
            final_status = "CANCELLED" if is_cancelled else "FAILED"
            
            self.update_job_progress(supabase, job_id, final_status, 100, final_status, error_message=str(e))
            self.log_stage(supabase, job_id, "COMPLETED", final_status, f"Pipeline {final_status.lower()}: {e}", duration=total_dur, error=trace if not is_cancelled else None)
            
            # Cleanup temp files on failure/cancellation
            self.cleanup_temp_files(job_id)

        finally:
            with self._jobs_lock:
                self.active_jobs.discard(job_id)

    def start_pipeline_job(self, is_test: bool = False) -> str:
        # Starts the job in a background thread (guarded against duplicate double-click runs)
        with self._jobs_lock:
            supabase = get_supabase_client()
            today_str = date.today().isoformat()
            
            # 1. Acquire lock
            job_id = self.acquire_job_lock(supabase, today_str, is_test)
            
            if job_id in self.active_jobs:
                print(f"JobManager: Job {job_id} is already running. Ignoring duplicate trigger.")
                return job_id

            self.active_jobs.add(job_id)
            
            # 2. Run background thread
            thread = threading.Thread(target=self._run_pipeline_wrapper, args=(job_id, is_test))
            thread.daemon = True
            thread.start()
            
            return job_id

    def _run_pipeline_wrapper(self, job_id: str, is_test: bool = False):
        try:
            self.run_daily_pipeline(job_id, is_test)
        finally:
            with self._jobs_lock:
                self.active_jobs.discard(job_id)

    def cancel_job(self, job_id: str):
        self.cancelled_jobs.add(job_id)
        print(f"JobManager: Job {job_id} added to cancellation list.")
        
        # Kill any running ffmpeg processes spawned by the backend
        try:
            import sys
            import subprocess
            if sys.platform == "win32":
                subprocess.run(["taskkill", "/F", "/IM", "ffmpeg.exe"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                subprocess.run(["taskkill", "/F", "/IM", "ffprobe.exe"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                subprocess.run(["taskkill", "/F", "/IM", "chrome-headless-shell.exe"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            else:
                subprocess.run(["pkill", "-f", "ffmpeg"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                subprocess.run(["pkill", "-f", "ffprobe"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                subprocess.run(["pkill", "-f", "chrome-headless-shell"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            print("JobManager: Terminated active FFmpeg/FFprobe processes.")
        except Exception as kill_err:
            print(f"JobManager: Failed to terminate ffmpeg processes: {kill_err}")

    def cleanup_temp_files(self, job_id: str):
        """Remove temporary files associated with a job (safe for failed/cancelled jobs)."""
        base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
        temp_dir = os.path.join(base_dir, "media", "temp")
        audio_dir = os.path.join(base_dir, "media", "audio")
        chart_dir = os.path.join(base_dir, "media", "charts")
        
        patterns = [
            os.path.join(temp_dir, f"*{job_id}*"),
            os.path.join(audio_dir, f"*{job_id}*"),
            os.path.join(chart_dir, f"*{job_id}*"),
        ]
        
        cleaned = 0
        for pattern in patterns:
            for f in glob.glob(pattern):
                try:
                    os.remove(f)
                    cleaned += 1
                except Exception:
                    pass
        
        if cleaned > 0:
            print(f"JobManager: Cleaned up {cleaned} temporary files for job {job_id}.")
