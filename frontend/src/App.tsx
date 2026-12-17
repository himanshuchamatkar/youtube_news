import React, { useState, useEffect, useRef } from 'react';
import { 
  TrendingUp, Tv, FileText, Settings, Activity, Play, 
  RefreshCw, User, Lock, LogOut, AlertCircle, 
  ExternalLink, Clock, Video, Award, Users,
  Database, Sparkles, Trash2, Filter, Zap
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer
} from 'recharts';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('admin_token'));
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // App States
  const [systemStatus, setSystemStatus] = useState<any>({ status: 'Sleeping / Waking', database_connected: false });
  const [channelMetrics, setChannelMetrics] = useState<any>({ subscriber_count: 0, total_views: 0, total_videos: 0 });
  const [videoAnalytics, setVideoAnalytics] = useState<any[]>([]);
  const [newsHistory, setNewsHistory] = useState<any[]>([]);
  const [videoHistory, setVideoHistory] = useState<any[]>([]);
  const [jobsHistory, setJobsHistory] = useState<any[]>([]);
  const [selectedJob, setSelectedJob] = useState<any>(null);
  const [consoleTab, setConsoleTab] = useState<'workflow' | 'logs'>('workflow');
  const [isRefreshingAnalytics, setIsRefreshingAnalytics] = useState(false);
  const [analyticsFilter, setAnalyticsFilter] = useState<'public' | 'test' | 'all'>('public');
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);
  const [deletingVideoId, setDeletingVideoId] = useState<string | null>(null);
  const [bulkDeleteAction, setBulkDeleteAction] = useState<string | null>(null);
  const [bulkDeleteResult, setBulkDeleteResult] = useState<string | null>(null);

  const STAGES_SEQUENCE = [
    'FETCHING_NEWS', 
    'ANALYZING', 
    'SCRIPTING', 
    'GENERATING_AUDIO', 
    'GENERATING_VISUALS', 
    'RENDERING', 
    'VALIDATING', 
    'UPLOADING'
  ];

  const getStageInfo = (stageName: string) => {
    if (!selectedJob || !selectedJob.logs) return { status: 'PENDING', duration: 0, error: null };
    
    const stageIdx = STAGES_SEQUENCE.indexOf(stageName);
    const stageLogs = selectedJob.logs.filter((l: any) => l.stage === stageName);
    
    const successLog = stageLogs.find((l: any) => l.status === 'SUCCESS');
    const failedLog = stageLogs.find((l: any) => l.status === 'FAILED');
    const warningLog = stageLogs.find((l: any) => l.status === 'WARNING' || l.status === 'SKIPPED');
    const isJobFinished = ['COMPLETED', 'FAILED', 'CANCELLED', 'SKIPPED'].includes(selectedJob.status);

    if (successLog) {
      return { status: 'SUCCESS', duration: successLog.duration || 0, error: null };
    }
    if (failedLog) {
      return { status: 'FAILED', duration: failedLog.duration || 0, error: failedLog.error || failedLog.message };
    }
    if (warningLog) {
      return { status: 'SKIPPED', duration: warningLog.duration || 0, error: null };
    }

    // Check if any stage that comes after this one in the pipeline has already logged
    const laterStagesHaveLogs = selectedJob.logs.some((l: any) => {
      const idx = STAGES_SEQUENCE.indexOf(l.stage);
      return idx > stageIdx;
    });

    if (stageLogs.length > 0) {
      // If later stages ran or the entire job is COMPLETED, this stage succeeded
      if (laterStagesHaveLogs || selectedJob.status === 'COMPLETED') {
        return { status: 'SUCCESS', duration: 0, error: null };
      }
      
      // If the job failed or was cancelled, a stage cannot still be "RUNNING"
      if (isJobFinished) {
        if (selectedJob.status === 'FAILED') {
          return { status: 'FAILED', duration: 0, error: selectedJob.error_message || "Stage failed" };
        }
        return { status: 'SKIPPED', duration: 0, error: null };
      }

      // Active job currently running this stage
      return { status: 'RUNNING', duration: 0, error: null };
    }

    // No logs yet for this stage
    if (isJobFinished) {
      return { status: 'SKIPPED', duration: 0, error: null };
    }

    if (selectedJob.current_stage === stageName || selectedJob.status === stageName) {
      return { status: 'RUNNING', duration: 0, error: null };
    }

    return { status: 'PENDING', duration: 0, error: null };
  };

  const renderWorkflowNode = (node: {
    name: string;
    description: string;
    icon: React.ReactNode;
    status: string;
    duration?: number;
    error?: string | null;
  }) => {
    let statusClass = "border-zinc-800/40 text-zinc-500 bg-zinc-900/10";
    let iconBg = "bg-zinc-950 border-zinc-800/60 text-zinc-500";
    let badgeText = "Pending";
    let badgeClass = "text-zinc-500 bg-zinc-900/30 border-zinc-800/40";
    
    if (node.status === "SUCCESS") {
      statusClass = "border-finance-success/15 bg-finance-success/[0.02] shadow-sm shadow-finance-success/2";
      iconBg = "bg-zinc-950 border-finance-success/40 text-finance-success";
      badgeText = "Completed";
      badgeClass = "text-finance-success bg-finance-success/10 border-finance-success/25";
    } else if (node.status === "RUNNING") {
      statusClass = "border-yellow-500/40 bg-yellow-500/[0.03] shadow-sm shadow-yellow-500/5";
      iconBg = "bg-zinc-950 border-yellow-500 text-finance-accent ring-2 ring-yellow-500/20";
      badgeText = "Running";
      badgeClass = "text-finance-accent bg-yellow-500/15 border-yellow-500/30";
    } else if (node.status === "FAILED") {
      statusClass = "border-finance-danger/20 bg-finance-danger/[0.02] shadow-md shadow-finance-danger/5";
      iconBg = "bg-zinc-950 border-finance-danger/40 text-finance-danger";
      badgeText = "Failed";
      badgeClass = "text-finance-danger bg-finance-danger/10 border-finance-danger/25";
    } else if (node.status === "SKIPPED") {
      statusClass = "border-zinc-700/30 bg-zinc-900/10 opacity-70";
      iconBg = "bg-zinc-950 border-zinc-700/40 text-zinc-400";
      badgeText = "Skipped";
      badgeClass = "text-zinc-400 bg-zinc-800/20 border-zinc-700/25";
    }
    
    return (
      <div className="flex gap-4 items-start relative z-10 transition-colors duration-200">
        <div className={`w-9 h-9 rounded-full border-2 flex items-center justify-center shrink-0 shadow-lg transition-colors duration-200 ${iconBg}`}>
          {node.icon}
        </div>
        <div className={`flex-1 border rounded-xl p-3.5 flex justify-between items-center bg-zinc-950/40 backdrop-blur-sm transition-all duration-200 hover:border-zinc-700/30 ${statusClass}`}>
          <div>
            <h4 className="font-bold text-white text-xs leading-normal">{node.name}</h4>
            <p className="text-[10px] text-zinc-500 mt-0.5 leading-normal">{node.description}</p>
          </div>
          <div className="flex items-center gap-3">
            {node.duration && node.duration > 0 ? (
              <span className="text-[10px] text-zinc-400 font-mono">
                {node.duration.toFixed(1)}s
              </span>
            ) : null}
            <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border tracking-wide uppercase flex items-center gap-1.5 ${badgeClass}`}>
              {node.status === 'RUNNING' && (
                <span className="w-1.5 h-1.5 rounded-full bg-finance-accent animate-ping" />
              )}
              {badgeText}
            </span>
          </div>
        </div>
      </div>
    );
  };
  
  // Settings Form States
  const [isTestMode, setIsTestMode] = useState(false);
  const [newGeminiKey, setNewGeminiKey] = useState('');
  const [settingsUpdateMsg, setSettingsUpdateMsg] = useState<string | null>(null);
  const [settingsForm, setSettingsForm] = useState({
    daily_video_time: '11:00 AM',
    videos_per_day: 1,
    video_format: 'short' as 'short' | 'long',
    short_max_duration: 60,
    long_max_duration: 150,
    target_duration: '30-60 sec',
    language: 'English',
    youtube_privacy: 'public',
    news_scope: 'all_categories' as 'all_categories' | 'tech_news' | 'finance_news' | 'indian_stocks',
    minimum_news_score: 70,
    auto_upload: true,
    auto_voice: true,
    default_tts_voice: 'en-IN-Wavenet-C'
  });
  
  // Gemini Key Rotation Manager States
  const [geminiKeysList, setGeminiKeysList] = useState<any[]>([]);
  const [activeKeyId, setActiveKeyId] = useState<string>('default');
  const [keysTestingStatus, setKeysTestingStatus] = useState<Record<string, {status: string, msg: string}>>({});
  
  // News detail modal state
  const [selectedNews, setSelectedNews] = useState<any>(null);

  // Wake backend check interval / polling
  const [pollingJobId, setPollingJobId] = useState<string | null>(null);
  const [stoppingJobId, setStoppingJobId] = useState<string | null>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (token) {
      fetchSystemStatus();
      fetchChannelAnalytics();
      fetchNewsHistory();
      fetchVideoHistory();
      fetchJobsHistory();
      fetchAppSettings();
      fetchGeminiKeys();
    }
  }, [token]);

  // 3-second auto-refresh polling hook
  useEffect(() => {
    let interval: any = null;
    if (token) {
      interval = setInterval(() => {
        fetchSystemStatus();
        fetchChannelAnalytics(false);
        fetchNewsHistory();
        fetchVideoHistory();
        fetchJobsHistory();
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [token, analyticsFilter]);

  const chartContainerRef = useRef<HTMLDivElement>(null);

  const scrollChart = (direction: 'left' | 'right') => {
    if (chartContainerRef.current) {
      const scrollAmount = 300;
      chartContainerRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  // Refresh keys list on Settings tab activation
  useEffect(() => {
    if (activeTab === 'settings' && token) {
      fetchGeminiKeys();
    }
  }, [activeTab, token]);

  // Scroll to bottom of logs on updates (contained inside log viewer only)
  useEffect(() => {
    if (consoleTab === 'logs') {
      logEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedJob?.logs, consoleTab]);

  // Job Polling hook
  useEffect(() => {
    let interval: any = null;
    if (pollingJobId && token) {
      interval = setInterval(() => {
        fetch(`${API_BASE}/api/jobs/${pollingJobId}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
        .then(res => {
          if (!res.ok) return null;
          return res.json();
        })
        .then(data => {
          if (!data || !data.id) return;
          setSelectedJob((prev: any) => {
            const nextLogs = (data.logs && data.logs.length > 0)
              ? data.logs
              : (prev?.id === data.id ? (prev.logs || []) : []);
            return { ...data, logs: nextLogs };
          });
          // Update the job list status cleanly
          setJobsHistory(prev => prev.map(j => j.id === data.id ? { ...j, ...data, logs: (data.logs && data.logs.length > 0) ? data.logs : (j.logs || []) } : j));
          
          if (['COMPLETED', 'FAILED', 'SKIPPED', 'CANCELLED'].includes(data.status)) {
            setPollingJobId(null);
            fetchVideoHistory();
            fetchChannelAnalytics();
          }
        })
        .catch(err => {
          console.error("Error polling job (will retry):", err);
        });
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [pollingJobId, token]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (res.status === 200) {
        const data = await res.json();
        localStorage.setItem('admin_token', data.access_token);
        setToken(data.access_token);
      } else {
        const errData = await res.json();
        setLoginError(errData.detail || 'Login failed.');
      }
    } catch (err) {
      setLoginError('Failed to connect to backend.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    setToken(null);
  };

  const fetchSystemStatus = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/system/status`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.status === 200) {
        const data = await res.json();
        setSystemStatus({ status: 'Online', ...data });
      } else if (res.status === 401) {
        handleLogout();
      }
    } catch (err) {
      setSystemStatus({ status: 'Sleeping / Waking', database_connected: false });
    }
  };

  const wakeBackend = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/system/wake`, { method: 'POST' });
      const data = await res.json();
      if (data.status === 'online') {
        fetchSystemStatus();
      }
    } catch (err) {
      alert("Failed to wake backend service.");
    }
  };

  const fetchChannelAnalytics = async (refresh = false, filter?: string) => {
    try {
      if (refresh) setIsRefreshingAnalytics(true);
      const filterParam = filter || analyticsFilter;
      // Channel metrics cache check with filter
      const res = await fetch(`${API_BASE}/api/analytics/channel?refresh=${refresh}&filter=${filterParam}`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.subscriber_count !== undefined) {
          setChannelMetrics(data);
        }
      }

      // Video analytics list with filter
      const vRes = await fetch(`${API_BASE}/api/analytics/videos?filter=${filterParam}`);
      if (vRes.ok) {
        const vData = await vRes.json();
        if (Array.isArray(vData)) {
          setVideoAnalytics(vData);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      if (refresh) setIsRefreshingAnalytics(false);
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    if (!window.confirm('Are you sure you want to permanently delete this job and all associated records? This cannot be undone.')) return;
    setDeletingJobId(jobId);
    try {
      const res = await fetch(`${API_BASE}/api/jobs/${jobId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        fetchJobsHistory();
        fetchVideoHistory();
        if (selectedJob?.id === jobId) setSelectedJob(null);
      } else {
        alert(data.detail || 'Failed to delete job.');
      }
    } catch (err) {
      alert('Error deleting job.');
    } finally {
      setDeletingJobId(null);
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    if (!window.confirm('Are you sure you want to permanently delete this video record? This cannot be undone.')) return;
    setDeletingVideoId(videoId);
    try {
      const res = await fetch(`${API_BASE}/api/videos/${videoId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        fetchVideoHistory();
        fetchChannelAnalytics();
      } else {
        alert(data.detail || 'Failed to delete video.');
      }
    } catch (err) {
      alert('Error deleting video.');
    } finally {
      setDeletingVideoId(null);
    }
  };

  const handleBulkDelete = async (action: string) => {
    const labels: Record<string, string> = {
      failed: 'all FAILED jobs',
      cancelled: 'all CANCELLED jobs',
      test: 'all TEST jobs',
      old: 'all jobs older than 30 days',
      all_finished: 'ALL finished jobs'
    };
    if (!window.confirm(`Are you sure you want to permanently delete ${labels[action] || action}? This cannot be undone.`)) return;
    setBulkDeleteAction(action);
    setBulkDeleteResult(null);
    try {
      const res = await fetch(`${API_BASE}/api/jobs/bulk-delete?action=${action}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setBulkDeleteResult(`Deleted ${data.deleted_count} job(s).`);
        fetchJobsHistory();
        fetchVideoHistory();
        setSelectedJob(null);
      } else {
        setBulkDeleteResult(data.detail || 'Bulk delete failed.');
      }
    } catch (err) {
      setBulkDeleteResult('Error performing bulk delete.');
    } finally {
      setBulkDeleteAction(null);
      setTimeout(() => setBulkDeleteResult(null), 4000);
    }
  };

  const fetchNewsHistory = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/news`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setNewsHistory(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchVideoHistory = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/videos`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setVideoHistory(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const selectJobById = async (job: any) => {
    setSelectedJob((prev: any) => prev?.id === job.id && prev.logs ? { ...job, logs: prev.logs } : job);
    if (!['COMPLETED', 'FAILED', 'SKIPPED', 'CANCELLED'].includes(job.status)) {
      setPollingJobId(job.id);
    } else {
      setPollingJobId(null);
    }
    // Fetch full job details including logs so they never disappear
    try {
      const res = await fetch(`${API_BASE}/api/jobs/${job.id}`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const fullJob = await res.json();
        if (fullJob && fullJob.id) {
          setSelectedJob((prev: any) => ({
            ...fullJob,
            logs: (fullJob.logs && fullJob.logs.length > 0)
              ? fullJob.logs
              : (prev?.id === fullJob.id ? (prev.logs || []) : [])
          }));
        }
      }
    } catch (err) {
      console.error("Failed to fetch full job details:", err);
    }
  };

  const fetchJobsHistory = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/jobs`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data)) {
        setJobsHistory(data);
        // Find if there is any running job to resume polling
        const running = data.find(j => !['COMPLETED', 'FAILED', 'SKIPPED', 'CANCELLED'].includes(j.status));
        if (running) {
          setPollingJobId(running.id);
          // Only update selectedJob metadata; DO NOT wipe out existing logs!
          setSelectedJob((prev: any) => {
            if (prev?.id === running.id) {
              const mergedLogs = (running.logs && running.logs.length > 0) ? running.logs : (prev.logs || []);
              return { ...running, logs: mergedLogs, youtube_url: prev.youtube_url || running.youtube_url };
            }
            return prev || running;
          });
        } else {
          // Keep currently selected job synced with latest status while preserving its logs
          setSelectedJob((prev: any) => {
            if (!prev) return prev;
            const updated = data.find((j: any) => j.id === prev.id);
            if (!updated) return prev;
            const mergedLogs = (updated.logs && updated.logs.length > 0) ? updated.logs : (prev.logs || []);
            return { ...prev, ...updated, logs: mergedLogs };
          });
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAppSettings = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/settings`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      const vf = data.video_format === 'long' ? 'long' : 'short';
      const sDur = parseInt(data.short_max_duration || '60', 10);
      const lDur = parseInt(data.long_max_duration || '150', 10);
      setSettingsForm({
        daily_video_time: data.daily_video_time || '11:00 AM',
        videos_per_day: parseInt(data.videos_per_day || '1'),
        video_format: vf,
        short_max_duration: isNaN(sDur) ? 60 : sDur,
        long_max_duration: isNaN(lDur) ? 150 : lDur,
        target_duration: data.target_duration || (vf === 'long' ? `${Math.max(30, lDur - 30)}-${lDur} sec` : `${Math.max(15, sDur - 20)}-${sDur} sec`),
        language: data.language || 'English',
        youtube_privacy: data.youtube_privacy || 'public',
        news_scope: (['tech_news', 'finance_news', 'indian_stocks', 'all_categories'].includes(data.news_scope) ? data.news_scope : 'all_categories') as 'all_categories' | 'tech_news' | 'finance_news' | 'indian_stocks',
        minimum_news_score: parseInt(data.minimum_news_score || '70'),
        auto_upload: data.auto_upload === 'true',
        auto_voice: data.auto_voice === 'true',
        default_tts_voice: data.default_tts_voice || 'en-IN-Wavenet-C'
      });
    } catch (err) {
      console.error(err);
    }
  };

  const triggerLockRef = useRef(false);
  const triggerDailyPipeline = async () => {
    if (triggerLockRef.current) return;
    triggerLockRef.current = true;
    try {
      const res = await fetch(`${API_BASE}/api/jobs/daily-news?is_test=${isTestMode}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setSelectedJob((prev: any) =>
          prev?.id === data.job_id
            ? { ...prev, status: 'RUNNING', progress: 0, current_stage: 'initialized', logs: [], error_message: null }
            : prev
        );
        setPollingJobId(data.job_id);
        setActiveTab('jobs');
        fetchJobsHistory();
      } else {
        alert(data.detail || "Pipeline failed to trigger.");
      }
    } catch (err) {
      alert("Error starting pipeline job.");
    } finally {
      setTimeout(() => { triggerLockRef.current = false; }, 2000);
    }
  };

  const handleStopJob = async (jobId: string) => {
    if (!window.confirm("Are you sure you want to stop this job execution? This will immediately terminate all active processes (including FFmpeg).")) {
      return;
    }
    setStoppingJobId(jobId);
    try {
      const res = await fetch(`${API_BASE}/api/jobs/${jobId}/cancel`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setPollingJobId(null);
        // Refresh job details
        const refreshed = await fetch(`${API_BASE}/api/jobs/${jobId}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (refreshed.ok) {
          const updatedData = await refreshed.json();
          setSelectedJob(updatedData);
        }
        fetchJobsHistory();
      } else {
        alert(data.detail || "Failed to cancel job.");
      }
    } catch (err) {
      alert("Error stopping pipeline job.");
    } finally {
      setStoppingJobId(null);
    }
  };



  const saveGeminiKey = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/settings/gemini`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ api_key: newGeminiKey })
      });
      const data = await res.json();
      if (data.success) {
        alert("Gemini key replaced successfully!");
        setNewGeminiKey('');
        fetchAppSettings();
        fetchGeminiKeys(); // Refresh key manager list
      }
    } catch (err) {
      alert("Failed to save key.");
    }
  };

  const fetchGeminiKeys = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/settings/gemini-keys`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
      if (res.ok) {
        const data = await res.json();
        setGeminiKeysList(data.keys || []);
        setActiveKeyId(data.active_id || 'default');
      }
    } catch (err) {
      console.error("Failed to fetch keys", err);
    }
  };

  const testSpecificKey = async (keyId: string, keyValue: string) => {
    setKeysTestingStatus(prev => ({ ...prev, [keyId]: { status: 'testing', msg: 'Testing...' } }));
    try {
      const res = await fetch(`${API_BASE}/api/settings/gemini-keys/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ key_value: keyValue })
      });
      if (res.ok) {
        const data = await res.json();
        setKeysTestingStatus(prev => ({ 
          ...prev, 
          [keyId]: { 
            status: data.status, 
            msg: data.message 
          } 
        }));
      } else {
        setKeysTestingStatus(prev => ({ ...prev, [keyId]: { status: 'invalid', msg: 'Connection Failed' } }));
      }
    } catch (err) {
      setKeysTestingStatus(prev => ({ ...prev, [keyId]: { status: 'invalid', msg: 'Network Error' } }));
    }
  };

  const selectActiveKey = async (keyId: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/settings/gemini-keys/select`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ key_id: keyId })
      });
      if (res.ok) {
        setActiveKeyId(keyId);
        setSettingsUpdateMsg("Active Gemini key updated successfully.");
        setTimeout(() => setSettingsUpdateMsg(null), 3000);
      }
    } catch (err) {
      console.error("Failed to select key", err);
    }
  };

  const updateAppSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsUpdateMsg(null);
    try {
      const res = await fetch(`${API_BASE}/api/settings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(settingsForm)
      });
      const data = await res.json();
      if (data.success) {
        setSettingsUpdateMsg('Settings saved successfully!');
        fetchAppSettings();
      }
    } catch (err) {
      setSettingsUpdateMsg('Failed to update configurations.');
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md glass-panel p-8 rounded-2xl shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-finance-accent"></div>
          
          <div className="text-center mb-8">
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center justify-center gap-2">
              <TrendingUp className="text-finance-accent w-8 h-8" />
              Shorts Factory Admin
            </h1>
            <p className="text-sm text-finance-textMuted mt-1">Indian Stock Market Daily News AI Publisher</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div>
              <label className="block text-xs font-semibold text-finance-text uppercase tracking-wider mb-2">Username</label>
              <div className="relative">
                <User className="absolute left-3 top-3 w-5 h-5 text-finance-textMuted" />
                <input 
                  type="text" 
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-finance-dark/50 border border-yellow-500/20 focus:border-finance-accent/60 outline-none rounded-xl text-white placeholder-slate-600 transition-colors"
                  placeholder="admin"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-finance-text uppercase tracking-wider mb-2">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 w-5 h-5 text-finance-textMuted" />
                <input 
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-finance-dark/50 border border-yellow-500/20 focus:border-finance-accent/60 outline-none rounded-xl text-white placeholder-slate-600 transition-colors"
                  placeholder="••••••••••••"
                  required
                />
              </div>
            </div>

            {loginError && (
              <div className="bg-red-950/40 border border-red-500/30 text-red-400 text-xs px-4 py-3 rounded-lg flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {loginError}
              </div>
            )}

            <button 
              type="submit"
              className="w-full py-3 bg-finance-accent hover:bg-yellow-500 text-finance-dark font-bold rounded-xl transition-all duration-300 shadow-lg shadow-yellow-500/10 hover:shadow-yellow-500/25 active:scale-95"
            >
              Sign In to Console
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Sidebar navigation */}
      <aside className="w-full md:w-64 glass-panel flex flex-col justify-between p-4 border-r border-yellow-500/10 shrink-0">
        <div>
          <div className="flex items-center gap-2 mb-8 px-2 py-3 border-b border-yellow-500/10">
            <TrendingUp className="text-finance-accent w-7 h-7" />
            <div>
              <h2 className="font-bold text-white text-sm tracking-wide">AI NEWS STUDIO</h2>
              <span className="text-[10px] text-finance-success uppercase font-semibold">
                {settingsForm.news_scope === 'tech_news'
                  ? 'Tech Industry AI'
                  : settingsForm.news_scope === 'finance_news' || settingsForm.news_scope === 'indian_stocks'
                  ? 'Finance & Markets'
                  : 'Multi-Domain AI'}
              </span>
            </div>
          </div>

          <nav className="space-y-1.5">
            {[
              { id: 'dashboard', name: 'Dashboard', icon: Activity },
              { id: 'news', name: 'News History', icon: FileText },
              { id: 'videos', name: 'Video History', icon: Tv },
              { id: 'jobs', name: 'Jobs Console', icon: Clock },
              { id: 'settings', name: 'System Settings', icon: Settings },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
                  activeTab === tab.id 
                    ? 'bg-finance-accent text-finance-dark shadow-lg shadow-yellow-500/10' 
                    : 'text-finance-textMuted hover:bg-finance-card/45 hover:text-white'
                }`}
              >
                <tab.icon className="w-5 h-5 shrink-0" />
                {tab.name}
              </button>
            ))}
          </nav>
        </div>

        <div className="pt-4 border-t border-yellow-500/10">
          <div className="flex items-center gap-2 mb-4 px-2">
            <span className={`w-2 h-2 rounded-full ${systemStatus.status === 'Online' ? 'bg-finance-success animate-pulse' : 'bg-finance-danger'}`} />
            <span className="text-xs text-finance-textMuted font-semibold">
              Backend: {systemStatus.status}
            </span>
            {systemStatus.status !== 'Online' && (
              <button onClick={wakeBackend} className="text-[10px] bg-finance-accent/20 text-finance-accent hover:bg-finance-accent/30 px-2 py-0.5 rounded font-bold uppercase ml-auto transition-colors">
                Wake
              </button>
            )}
          </div>
          
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 text-red-400 hover:bg-red-950/20 hover:text-red-300 rounded-xl text-sm font-semibold transition-colors"
          >
            <LogOut className="w-5 h-5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main dashboard content panel */}
      <main className="flex-1 p-6 md:p-10 overflow-y-auto max-w-7xl mx-auto w-full">
        {activeTab === 'dashboard' && (
          <div className="space-y-8">
            <header className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-3xl font-extrabold tracking-tight text-white">Daily Overview</h1>
                  <button
                    onClick={() => fetchChannelAnalytics(true)}
                    disabled={isRefreshingAnalytics}
                    className="p-2 bg-finance-card border border-yellow-500/10 hover:border-yellow-500/30 text-finance-accent rounded-xl transition-all active:scale-95 shadow-sm"
                    title="Refresh Analytics"
                  >
                    <RefreshCw className={`w-4 h-4 ${isRefreshingAnalytics ? 'animate-spin' : ''}`} />
                  </button>
                  {/* Active Video Format Badge (links to Settings) */}
                  <button
                    onClick={() => setActiveTab('settings')}
                    title="Change video format or duration in System Settings"
                    className="px-3 py-1.5 rounded-xl bg-finance-card/80 border border-yellow-500/20 hover:border-finance-accent/50 text-xs font-bold text-white flex items-center gap-1.5 transition-all whitespace-nowrap"
                  >
                    <Video className="w-3.5 h-3.5 text-finance-accent shrink-0" />
                    {settingsForm.video_format === 'long'
                      ? `Landscape 16:9 • Max ${settingsForm.long_max_duration}s`
                      : `Short 9:16 • Max ${settingsForm.short_max_duration}s`}
                  </button>
                </div>
                <p className="text-sm text-finance-textMuted mt-1">Status cards, general analytics, and manual automation trigger.</p>
              </div>
              
              <div className="flex items-center gap-3 shrink-0">
                {/* Production / Test Mode Toggle Switch */}
                <div className="flex items-center bg-finance-card/80 p-1 rounded-xl border border-yellow-500/10 shrink-0">
                  <button 
                    onClick={() => setIsTestMode(false)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${!isTestMode ? 'bg-finance-accent text-finance-dark shadow-md' : 'text-finance-textMuted hover:text-white'}`}
                  >
                    Production Mode
                  </button>
                  <button 
                    onClick={() => setIsTestMode(true)}
                    className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${isTestMode ? 'bg-finance-accent text-finance-dark shadow-md' : 'text-finance-textMuted hover:text-white'}`}
                  >
                    Test Mode
                  </button>
                </div>

                <button
                  onClick={triggerDailyPipeline}
                  disabled={!!pollingJobId}
                  className={`flex items-center gap-2 px-5 py-2.5 font-bold text-sm rounded-xl shadow-lg transition-all duration-300 whitespace-nowrap shrink-0 ${
                    pollingJobId 
                      ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      : 'bg-finance-accent hover:bg-yellow-500 text-finance-dark shadow-yellow-500/10 hover:shadow-yellow-500/25 active:scale-95'
                  }`}
                >
                  <Play className="w-4 h-4 shrink-0" />
                  {pollingJobId ? 'Job Running...' : (isTestMode ? "Run Test Script" : "Run Today's Script")}
                </button>
              </div>
            </header>

            {/* Statistics Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
              {[
                { title: 'Subscribers', value: (channelMetrics?.subscriber_count ?? 0).toLocaleString(), icon: Users, color: 'text-blue-400 border-blue-500/20' },
                { title: 'Total Views', value: (channelMetrics?.total_views ?? 0).toLocaleString(), icon: Tv, color: 'text-finance-success border-green-500/20' },
                { title: 'Shorts Published', value: channelMetrics?.total_shorts ?? channelMetrics?.total_videos ?? 0, icon: Zap, color: 'text-purple-400 border-purple-500/20' },
                { title: 'Videos Published', value: channelMetrics?.total_long_videos ?? 0, icon: Video, color: 'text-cyan-400 border-cyan-500/20' },
                { title: 'Quality Threshold', value: `${settingsForm.minimum_news_score} / 100`, icon: Award, color: 'text-finance-accent border-yellow-500/20' },
              ].map((stat, idx) => (
                <div key={idx} className={`glass-panel p-5 rounded-2xl border ${stat.color} flex items-center justify-between`}>
                  <div>
                    <span className="text-[11px] font-bold text-finance-textMuted uppercase tracking-wider">{stat.title}</span>
                    <h3 className="text-2xl font-black text-white mt-1.5">{stat.value}</h3>
                  </div>
                  <stat.icon className={`w-9 h-9 ${stat.color.split(' ')[0]} opacity-80 shrink-0`} />
                </div>
              ))}
            </div>

            {/* Analytics Filter Toggle */}
            <div className="glass-panel p-4 rounded-2xl border border-yellow-500/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Filter className="text-finance-accent w-4 h-4" />
                <span className="text-xs font-bold text-white uppercase tracking-wider">Analytics View:</span>
              </div>
              <div className="flex items-center bg-finance-dark/60 p-1 rounded-xl border border-yellow-500/10">
                {(['public', 'test', 'all'] as const).map(f => (
                  <button
                    key={f}
                    onClick={() => { setAnalyticsFilter(f); fetchChannelAnalytics(false, f); }}
                    className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      analyticsFilter === f 
                        ? 'bg-finance-accent text-finance-dark shadow-md' 
                        : 'text-finance-textMuted hover:text-white'
                    }`}
                  >
                    {f.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

             {/* Video analytics chart */}
            {videoAnalytics.length > 0 && (
              <div className="glass-panel p-6 rounded-2xl border border-yellow-500/10">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    <TrendingUp className="text-finance-accent w-5 h-5" />
                    Views Trend - {analyticsFilter === 'public' ? 'Public' : analyticsFilter === 'test' ? 'Test' : 'All'} Videos
                  </h3>
                  {videoAnalytics.length > 1 && (
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => scrollChart('left')}
                        className="px-3 py-1.5 bg-finance-dark/80 border border-yellow-500/10 hover:border-yellow-500/30 text-finance-accent rounded-xl text-xs font-bold transition-all active:scale-95 shadow flex items-center gap-1"
                      >
                        ◀ Left
                      </button>
                      <button 
                        onClick={() => scrollChart('right')}
                        className="px-3 py-1.5 bg-finance-dark/80 border border-yellow-500/10 hover:border-yellow-500/30 text-finance-accent rounded-xl text-xs font-bold transition-all active:scale-95 shadow flex items-center gap-1"
                      >
                        Right ▶
                      </button>
                    </div>
                  )}
                </div>
                <div 
                  ref={chartContainerRef}
                  className="h-80 overflow-x-auto overflow-y-hidden scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent scroll-smooth"
                >
                  <div style={{ width: Math.max(videoAnalytics.length * 120, 800), height: '100%', minWidth: '100%' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={videoAnalytics.slice().reverse()}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(241, 196, 15, 0.05)" />
                        <XAxis dataKey="title" tickFormatter={(t: string) => t.split(' | ')[0].slice(0, 15) + '...'} stroke="#8892b0" fontSize={11} />
                        <YAxis stroke="#8892b0" fontSize={11} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', color: '#0f172a', borderRadius: '12px' }}
                          labelFormatter={(t: any) => String(t)}
                        />
                        <Bar dataKey="views" fill="#d97706" radius={[6, 6, 0, 0]} barSize={40} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}

            {/* Dashboard lists */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Recent videos list */}
              <div className="glass-panel p-6 rounded-2xl border border-yellow-500/10">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="font-bold text-white text-base">Latest Videos</h3>
                  <button onClick={() => setActiveTab('videos')} className="text-xs text-finance-accent hover:underline">View All</button>
                </div>
                <div className="space-y-4">
                  {videoHistory.slice(0, 4).map((vid) => (
                    <div key={vid.id} className="flex items-center justify-between p-3.5 bg-finance-dark/45 border border-yellow-500/5 hover:border-yellow-500/15 rounded-xl transition-all">
                      <div className="min-w-0 flex-1 pr-4">
                        <h4 className="font-bold text-sm text-white truncate">{vid.title}</h4>
                        <span className="text-[10px] text-finance-textMuted mt-1 block flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          {new Date(vid.published_at).toLocaleDateString()} &bull; {vid.duration}s
                        </span>
                      </div>
                      <a 
                        href={vid.youtube_url} 
                        target="_blank" 
                        rel="noreferrer"
                        className="p-2.5 bg-finance-accent/10 hover:bg-finance-accent text-finance-accent hover:text-finance-dark rounded-lg transition-all"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  ))}
                  {videoHistory.length === 0 && (
                    <div className="text-center py-8 text-finance-textMuted text-sm">No videos generated yet. Trigger script to start!</div>
                  )}
                </div>
              </div>

              {/* Top Qualifying News candidates list */}
              <div className="glass-panel p-6 rounded-2xl border border-yellow-500/10">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="font-bold text-white text-base">Top News Candidates</h3>
                  <button onClick={() => setActiveTab('news')} className="text-xs text-finance-accent hover:underline">View All</button>
                </div>
                <div className="space-y-4">
                  {newsHistory.slice(0, 4).map((news) => (
                    <div key={news.id} className="flex items-center justify-between p-3.5 bg-finance-dark/45 border border-yellow-500/5 rounded-xl">
                      <div className="min-w-0 flex-1 pr-4">
                        <h4 className="font-bold text-sm text-white truncate">{news.title}</h4>
                        <p className="text-[10px] text-finance-textMuted truncate mt-0.5">{news.source} &bull; {news.provider.toUpperCase()}</p>
                      </div>
                      <div className="shrink-0 flex items-center gap-2">
                        <span className={`text-[10px] font-bold px-2 py-1 rounded ${
                          news.relevance_score >= 70 ? 'bg-green-950/50 text-finance-success border border-green-500/20' : 'bg-red-950/50 text-finance-danger border border-red-500/20'
                        }`}>
                          Score: {news.relevance_score}
                        </span>
                      </div>
                    </div>
                  ))}
                  {newsHistory.length === 0 && (
                    <div className="text-center py-8 text-finance-textMuted text-sm">No raw news items available. Trigger pipeline to scan.</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'news' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-extrabold text-white">Scraped News History</h1>
              <p className="text-sm text-finance-textMuted mt-1">Raw feeds ingested, relevance check filters, and duplicate matching indices.</p>
            </div>

            <div className="glass-panel rounded-2xl border border-yellow-500/10 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-yellow-500/10 bg-finance-card/45 text-xs font-bold text-finance-text uppercase tracking-wider">
                      <th className="py-4 px-6">Headline</th>
                      <th className="py-4 px-6">Source</th>
                      <th className="py-4 px-6">Fetched Time</th>
                      <th className="py-4 px-6 text-center">Score</th>
                      <th className="py-4 px-6 text-center">Selection Status</th>
                      <th className="py-4 px-6 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-yellow-500/5 text-sm">
                    {newsHistory.map((item) => (
                      <tr key={item.id} className="hover:bg-finance-card/25 transition-colors">
                        <td className="py-4 px-6 max-w-sm">
                          <div className="font-bold text-white truncate">{item.title}</div>
                          {item.duplicate_of && (
                            <span className="text-[10px] bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded mt-1 inline-block">Duplicate story</span>
                          )}
                        </td>
                        <td className="py-4 px-6 text-finance-textMuted">
                          {item.source} <span className="text-[10px] bg-yellow-500/5 text-finance-accent border border-yellow-500/10 px-1.5 py-0.5 rounded ml-1 uppercase">{item.provider}</span>
                        </td>
                        <td className="py-4 px-6 text-finance-textMuted text-xs">
                          {new Date(item.fetched_at).toLocaleString()}
                        </td>
                        <td className="py-4 px-6 text-center">
                          <span className={`text-xs font-bold px-2.5 py-1 rounded ${
                            item.relevance_score >= 70 ? 'bg-green-950/40 text-finance-success border border-green-500/20' : 'bg-red-950/40 text-finance-danger border border-red-500/20'
                          }`}>
                            {item.relevance_score}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-center">
                          <span className={`text-xs font-semibold uppercase px-2 py-1 rounded ${
                            item.status === 'selected' ? 'bg-yellow-500/10 text-finance-accent border border-yellow-500/20' : 'text-finance-textMuted bg-zinc-950/30'
                          }`}>
                            {item.status}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-center">
                          <button 
                            onClick={() => setSelectedNews(item)}
                            className="text-xs text-finance-accent hover:underline font-bold"
                          >
                            Details
                          </button>
                        </td>
                      </tr>
                    ))}
                    {newsHistory.length === 0 && (
                      <tr>
                        <td colSpan={6} className="text-center py-12 text-finance-textMuted">No ingested news items in database history.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* News detail modal */}
            {selectedNews && (
              <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                <div className="w-full max-w-2xl glass-panel p-8 rounded-2xl shadow-2xl relative border border-yellow-500/20 max-h-[85vh] overflow-y-auto">
                  <button 
                    onClick={() => setSelectedNews(null)}
                    className="absolute top-4 right-4 text-finance-textMuted hover:text-white font-bold text-xl"
                  >
                    &times;
                  </button>
                  <h3 className="text-xl font-bold text-white pr-6">{selectedNews.title}</h3>
                  <div className="flex gap-4 text-xs text-finance-textMuted mt-2 border-b border-yellow-500/10 pb-4">
                    <span>Source: {selectedNews.source} ({selectedNews.provider.toUpperCase()})</span>
                    <span>Published: {new Date(selectedNews.published_at).toLocaleString()}</span>
                  </div>
                  <div className="space-y-4 mt-6">
                    <div>
                      <h4 className="text-xs font-bold text-finance-accent uppercase tracking-wider">Description</h4>
                      <p className="text-finance-text text-sm mt-1 leading-relaxed">{selectedNews.description || 'No description provided.'}</p>
                    </div>
                    {selectedNews.company && (
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <h4 className="text-xs font-bold text-finance-accent uppercase">Company</h4>
                          <p className="text-white text-sm mt-0.5">{selectedNews.company}</p>
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-finance-accent uppercase">Sector</h4>
                          <p className="text-white text-sm mt-0.5">{selectedNews.sector}</p>
                        </div>
                      </div>
                    )}
                    <div>
                      <h4 className="text-xs font-bold text-finance-accent uppercase tracking-wider">Original Source Link</h4>
                      <a 
                        href={selectedNews.url} 
                        target="_blank" 
                        rel="noreferrer"
                        className="text-blue-400 hover:underline text-xs flex items-center gap-1.5 mt-1"
                      >
                        {selectedNews.url}
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'videos' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-3xl font-extrabold text-white">Published Video History</h1>
              <p className="text-sm text-finance-textMuted mt-1">List of all daily news Shorts generated, durations, and YouTube publish logs.</p>
            </div>

            <div className="glass-panel rounded-2xl border border-yellow-500/10 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-yellow-500/10 bg-finance-card/45 text-xs font-bold text-finance-text uppercase tracking-wider">
                      <th className="py-4 px-6">Video Title</th>
                      <th className="py-4 px-6">Published Date</th>
                      <th className="py-4 px-6 text-center">Duration</th>
                      <th className="py-4 px-6">YouTube URL</th>
                      <th className="py-4 px-6 text-center">Type</th>
                      <th className="py-4 px-6 text-center">Status</th>
                      <th className="py-4 px-6 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-yellow-500/5 text-sm">
                    {videoHistory.map((video) => (
                      <tr key={video.id} className="hover:bg-finance-card/25 transition-colors">
                        <td className="py-4 px-6 font-bold text-white max-w-sm">
                          {video.title}
                        </td>
                        <td className="py-4 px-6 text-finance-textMuted text-xs">
                          {new Date(video.published_at).toLocaleString()}
                        </td>
                        <td className="py-4 px-6 text-center text-finance-text font-semibold">
                          {video.duration}s
                        </td>
                        <td className="py-4 px-6">
                          {video.youtube_url || video.status === 'test' ? (
                            <a 
                              href={video.status === 'test' ? `${API_BASE}/api/jobs/${video.job_id}/video` : video.youtube_url} 
                              target="_blank" 
                              rel="noreferrer"
                              className="text-blue-400 hover:underline flex items-center gap-1.5 text-xs font-semibold"
                            >
                              {video.status === 'test' ? 'Preview Test Video' : video.youtube_url}
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          ) : (
                            <span className="text-zinc-600 italic">No Link</span>
                          )}
                        </td>
                        <td className="py-4 px-6 text-center">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            video.is_test 
                              ? 'bg-yellow-950/40 text-finance-accent border border-yellow-500/20'
                              : 'bg-green-950/40 text-finance-success border border-green-500/20'
                          }`}>
                            {video.is_test ? 'TEST' : 'PUBLIC'}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-center">
                          <span className={`text-xs font-bold px-2 py-1 rounded ${
                            video.status === 'uploaded' ? 'bg-green-950/40 text-finance-success border border-green-500/20' : 
                            video.status === 'test' ? 'bg-yellow-950/40 text-finance-accent border border-yellow-500/20' : 
                            'bg-red-950/40 text-finance-danger border border-red-500/20'
                          }`}>
                            {video.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-center">
                          <button
                            onClick={() => handleDeleteVideo(video.id)}
                            disabled={deletingVideoId === video.id}
                            className="p-1.5 text-zinc-500 hover:text-red-400 hover:bg-red-950/20 rounded-lg transition-all"
                            title="Delete video record"
                          >
                            <Trash2 className={`w-4 h-4 ${deletingVideoId === video.id ? 'animate-spin' : ''}`} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {videoHistory.length === 0 && (
                      <tr>
                        <td colSpan={7} className="text-center py-12 text-finance-textMuted">No published videos found in history.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'analytics' && (
          <div className="space-y-8">
            <div>
              <h1 className="text-3xl font-extrabold text-white">Channel Analytics</h1>
              <p className="text-sm text-finance-textMuted mt-1">YouTube Stats cache, subscriber counts, total views, and video-by-video details.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {[
                { title: 'Subscribers', value: channelMetrics.subscriber_count.toLocaleString(), icon: Users },
                { title: 'Total Channel Views', value: channelMetrics.total_views.toLocaleString(), icon: Tv },
                { title: 'Shorts Count', value: channelMetrics.total_videos, icon: Video },
              ].map((stat, idx) => (
                <div key={idx} className="glass-panel p-6 rounded-2xl border border-yellow-500/10 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-finance-textMuted uppercase tracking-wider">{stat.title}</span>
                    <h3 className="text-2xl font-black text-white mt-1">{stat.value}</h3>
                  </div>
                  <stat.icon className="w-8 h-8 text-finance-accent opacity-80" />
                </div>
              ))}
            </div>

            {/* Video wise table */}
            <div className="glass-panel p-6 rounded-2xl border border-yellow-500/10">
              <h3 className="text-lg font-bold text-white mb-6">Video-wise Performance</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-yellow-500/10 bg-finance-card/45 text-xs font-bold uppercase text-finance-text tracking-wider">
                      <th className="py-4 px-6">Video Title</th>
                      <th className="py-4 px-6 text-center">Views</th>
                      <th className="py-4 px-6 text-center">Likes</th>
                      <th className="py-4 px-6 text-center">Comments</th>
                      <th className="py-4 px-6 text-center">Link</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-yellow-500/5">
                    {videoAnalytics.map((video) => (
                      <tr key={video.id} className="hover:bg-finance-card/25 transition-colors">
                        <td className="py-4 px-6 font-semibold text-white max-w-xs truncate">
                          {video.title}
                        </td>
                        <td className="py-4 px-6 text-center font-bold text-finance-success">
                          {video.views}
                        </td>
                        <td className="py-4 px-6 text-center font-bold text-blue-400">
                          {video.likes}
                        </td>
                        <td className="py-4 px-6 text-center font-bold text-purple-400">
                          {video.comments}
                        </td>
                        <td className="py-4 px-6 text-center">
                          <a 
                            href={video.youtube_url} 
                            target="_blank" 
                            rel="noreferrer"
                            className="text-finance-accent hover:underline flex items-center justify-center gap-1 text-xs"
                          >
                            YouTube <ExternalLink className="w-3 h-3" />
                          </a>
                        </td>
                      </tr>
                    ))}
                    {videoAnalytics.length === 0 && (
                      <tr>
                        <td colSpan={5} className="text-center py-8 text-finance-textMuted">No video analytics data cached. Make sure keys are configured and videos are uploaded.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'jobs' && (
          <div className="space-y-8">
            <div className="flex justify-between items-start">
              <div>
                <h1 className="text-3xl font-extrabold text-white">Jobs Console</h1>
                <p className="text-sm text-finance-textMuted mt-1">Monitor real-time logs, pipeline stages, and execution trace paths.</p>
              </div>
            </div>

            {/* Bulk Cleanup Bar */}
            <div className="glass-panel p-4 rounded-2xl border border-yellow-500/10 flex flex-wrap items-center gap-3">
              <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Trash2 className="w-3.5 h-3.5 text-finance-accent" />
                Bulk Cleanup:
              </span>
              {[
                { action: 'failed', label: 'Delete Failed', color: 'hover:bg-red-950/30 hover:text-red-400 hover:border-red-500/20' },
                { action: 'cancelled', label: 'Delete Cancelled', color: 'hover:bg-orange-950/30 hover:text-orange-400 hover:border-orange-500/20' },
                { action: 'test', label: 'Delete Test', color: 'hover:bg-yellow-950/30 hover:text-finance-accent hover:border-yellow-500/20' },
                { action: 'old', label: 'Delete Old (30d+)', color: 'hover:bg-zinc-800/40 hover:text-zinc-300 hover:border-zinc-600/20' },
              ].map(btn => (
                <button
                  key={btn.action}
                  onClick={() => handleBulkDelete(btn.action)}
                  disabled={bulkDeleteAction !== null}
                  className={`px-3 py-1.5 text-[10px] font-bold rounded-lg border border-zinc-800/40 text-zinc-400 bg-zinc-900/30 transition-all ${btn.color} ${bulkDeleteAction === btn.action ? 'animate-pulse' : ''}`}
                >
                  {bulkDeleteAction === btn.action ? 'Deleting...' : btn.label}
                </button>
              ))}
              {bulkDeleteResult && (
                <span className="text-xs text-finance-success font-semibold ml-auto">{bulkDeleteResult}</span>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
              {/* Job history panel */}
              <div className="lg:col-span-1 glass-panel p-6 rounded-2xl border border-yellow-500/10 space-y-4 max-h-[78vh] overflow-y-auto">
                <h3 className="font-bold text-white text-base border-b border-yellow-500/10 pb-3">Pipeline Jobs</h3>
                <div className="space-y-3">
                  {jobsHistory.map((job) => (
                    <div
                      key={job.id}
                      className={`relative p-3.5 rounded-xl border transition-all ${
                        selectedJob?.id === job.id 
                          ? 'bg-finance-accent/15 border-finance-accent' 
                          : 'bg-finance-dark/45 border-yellow-500/5 hover:border-yellow-500/15'
                      }`}
                    >
                      <div
                        onClick={() => selectJobById(job)}
                        className="cursor-pointer"
                      >
                        <div className="flex justify-between items-center gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-bold text-white text-xs tracking-wider uppercase truncate">Job: {job.job_date}</span>
                            {job.is_test && (
                              <span className="text-[8px] font-bold px-1.5 py-0.5 rounded bg-yellow-950/50 text-finance-accent border border-yellow-500/20 flex-shrink-0">TEST</span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded ${
                              job.status === 'COMPLETED' ? 'bg-finance-success/15 text-finance-success border border-finance-success/25' :
                              job.status === 'FAILED' ? 'bg-finance-danger/15 text-finance-danger border border-finance-danger/25' :
                              job.status === 'CANCELLED' ? 'bg-orange-500/15 text-orange-400 border border-orange-500/25' :
                              job.status === 'SKIPPED' ? 'bg-zinc-100 text-zinc-600 border border-zinc-200' : 'bg-finance-accent/15 text-finance-accent border border-finance-accent/25 animate-pulse'
                            }`}>
                              {job.status}
                            </span>
                            {/* Delete button - placed side-by-side with badge to avoid any overlap */}
                            {['COMPLETED', 'FAILED', 'CANCELLED', 'SKIPPED'].includes(job.status) && (
                              <button
                                onClick={(e) => { e.stopPropagation(); handleDeleteJob(job.id); }}
                                disabled={deletingJobId === job.id}
                                className="p-1 text-zinc-400 hover:text-red-400 hover:bg-red-950/30 rounded-md transition-all ml-0.5"
                                title="Delete this job"
                              >
                                <Trash2 className={`w-3.5 h-3.5 ${deletingJobId === job.id ? 'animate-spin' : ''}`} />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-[10px] text-finance-textMuted mt-1.5">Started: {new Date(job.started_at).toLocaleTimeString()}</p>
                      </div>
                    </div>
                  ))}
                  {jobsHistory.length === 0 && (
                    <div className="text-center py-12 text-finance-textMuted text-sm">No job records found.</div>
                  )}
                </div>
              </div>

              {/* Progress and Live logs panel */}
              <div className="lg:col-span-2 glass-panel p-6 rounded-2xl border border-yellow-500/10 flex flex-col">
                {selectedJob ? (
                  <div className="flex flex-col space-y-4">
                    <div>
                      <div className="flex justify-between items-start border-b border-yellow-500/10 pb-4 mb-4">
                        <div>
                          <h3 className="font-bold text-white text-base">Execution Details: {selectedJob.job_date}</h3>
                          <p className="text-xs text-finance-textMuted mt-0.5">Stage: <span className="text-white font-semibold">{selectedJob.current_stage}</span></p>
                        </div>
                        {!['COMPLETED', 'FAILED', 'CANCELLED', 'SKIPPED'].includes(selectedJob.status) ? (
                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1.5 text-xs text-finance-accent animate-pulse font-bold">
                              <RefreshCw className="w-4 h-4 animate-spin text-finance-accent" />
                              Processing
                            </div>
                            <button
                              onClick={() => handleStopJob(selectedJob.id)}
                              disabled={stoppingJobId === selectedJob.id}
                              className="px-3 py-1 bg-red-600 hover:bg-red-700 disabled:bg-red-800 text-white font-bold text-xs rounded-lg transition-all active:scale-95 shadow-md shadow-red-950/20"
                            >
                              {stoppingJobId === selectedJob.id ? 'Stopping...' : 'Stop Execution'}
                            </button>
                          </div>
                        ) : selectedJob.status === 'RUNNING' && (
                          <div className="flex items-center gap-1.5 text-xs text-finance-accent animate-pulse font-bold">
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            Live Processing
                          </div>
                        )}
                      </div>

                      {/* Progress bar */}
                      <div className="mb-6">
                        <div className="flex justify-between text-xs font-bold text-finance-textMuted mb-2">
                          <span>Pipeline Progress</span>
                          <span className="text-white">{selectedJob.progress}%</span>
                        </div>
                        <div className="w-full bg-finance-dark/70 rounded-full h-2 overflow-hidden border border-yellow-500/5">
                          <div 
                            className="bg-finance-accent h-full rounded-full transition-all duration-500"
                            style={{ width: `${selectedJob.progress}%` }}
                          />
                        </div>
                      </div>

                      {/* Toggle tabs */}
                      <div className="flex border-b border-zinc-800/60 mb-4">
                        <button
                          onClick={() => setConsoleTab('workflow')}
                          className={`px-4 py-2 text-xs font-bold transition-all border-b-2 -mb-[2px] ${
                            consoleTab === 'workflow'
                              ? 'text-finance-accent border-finance-accent'
                              : 'text-finance-textMuted border-transparent hover:text-white'
                          }`}
                        >
                          Visual Workflow
                        </button>
                        <button
                          onClick={() => setConsoleTab('logs')}
                          className={`px-4 py-2 text-xs font-bold transition-all border-b-2 -mb-[2px] ${
                            consoleTab === 'logs'
                              ? 'text-finance-accent border-finance-accent'
                              : 'text-finance-textMuted border-transparent hover:text-white'
                          }`}
                        >
                          Raw Diagnostic Logs
                        </button>
                      </div>

                      {consoleTab === 'workflow' ? (
                        <div className="flex flex-col">
                          <div className="space-y-4 relative pl-3 before:absolute before:left-[30px] before:top-2 before:bottom-2 before:w-[2px] before:bg-zinc-800/80 before:border-dashed before:border-zinc-700/60 overflow-y-auto max-h-[420px] pr-2 pb-2">
                            {/* Node 1: Trigger */}
                            {renderWorkflowNode({
                              name: "Pipeline Trigger",
                              description: selectedJob.is_test ? "Manual Test Triggered" : "Scheduled Daily Production",
                              icon: <Clock className="w-4 h-4" />,
                              status: "SUCCESS",
                              duration: 0.1
                            })}
                            {/* Node 2: News Scraper */}
                            {renderWorkflowNode({
                              name: "News Scraping",
                              description: "Ingesting RSS feeds & business news",
                              icon: <Database className="w-4 h-4" />,
                              ...getStageInfo("FETCHING_NEWS")
                            })}
                            {/* Node 3: AI Select */}
                            {renderWorkflowNode({
                              name: "AI Select (Gemini)",
                              description: "Evaluating relevance & selecting winner",
                              icon: <Sparkles className="w-4 h-4" />,
                              ...getStageInfo("ANALYZING")
                            })}
                            {/* Node 4: Script Design */}
                            {renderWorkflowNode({
                              name: "Script Design",
                              description: "Structuring hooks, details & tags",
                              icon: <FileText className="w-4 h-4" />,
                              ...getStageInfo("SCRIPTING")
                            })}
                            {/* Node 5: Audio Generation */}
                            {renderWorkflowNode({
                              name: "Audio Generation",
                              description: "TTS narration with word-level timestamps",
                              icon: <Activity className="w-4 h-4" />,
                              ...getStageInfo("GENERATING_AUDIO")
                            })}
                            {/* Node 6: Visual Generation */}
                            {renderWorkflowNode({
                              name: "Visual Generation",
                              description: "Creating financial charts & data cards",
                              icon: <Sparkles className="w-4 h-4" />,
                              ...getStageInfo("GENERATING_VISUALS")
                            })}
                            {/* Node 7: Video Rendering */}
                            {renderWorkflowNode({
                              name: "Video Compositing (FFmpeg)",
                              description: "Multi-card overlays & subtitle burning",
                              icon: <Video className="w-4 h-4" />,
                              ...getStageInfo("RENDERING")
                            })}
                            {/* Node 8: Quality Validation */}
                            {renderWorkflowNode({
                              name: "Quality Validation",
                              description: "Duration, size & format checks",
                              icon: <Award className="w-4 h-4" />,
                              ...getStageInfo("VALIDATING")
                            })}
                            {/* Node 9: YouTube Upload */}
                            {renderWorkflowNode({
                              name: "YouTube Publish",
                              description: selectedJob.is_test ? "Upload as Private/Unlisted" : "Upload as Public Video",
                              icon: <Tv className="w-4 h-4" />,
                              ...getStageInfo("UPLOADING")
                            })}
                          </div>

                          {/* Error Card for Workflow */}
                          {(() => {
                            const failedStage = ['FETCHING_NEWS', 'ANALYZING', 'SCRIPTING', 'GENERATING_AUDIO', 'GENERATING_VISUALS', 'RENDERING', 'VALIDATING', 'UPLOADING']
                              .map(stage => ({ stage, ...getStageInfo(stage) }))
                              .find(info => info.status === 'FAILED');
                            if (!failedStage) return null;
                            return (
                              <div className="mt-3 bg-red-950/15 border border-red-500/15 rounded-xl p-3.5 space-y-1.5 shrink-0 max-h-[140px] overflow-y-auto">
                                <div className="flex items-center gap-2 text-red-400 font-bold text-xs uppercase tracking-wider">
                                  <AlertCircle className="w-4.5 h-4.5 text-red-400" />
                                  Error: {failedStage.stage} Stage Failed
                                </div>
                                <pre className="text-red-300/80 font-mono text-[10px] whitespace-pre-wrap leading-relaxed max-w-full">
                                  {failedStage.error}
                                </pre>
                              </div>
                            );
                          })()}
                        </div>
                      ) : (
                        <div className="bg-black/80 rounded-xl p-4 font-mono text-xs overflow-y-auto h-[380px] border border-yellow-500/10 space-y-2.5">
                          {selectedJob.logs && selectedJob.logs.map((log: any, idx: number) => (
                            <div key={log.id || idx} className="border-b border-zinc-900 pb-2">
                              <span className="text-slate-500">[{new Date(log.timestamp).toLocaleTimeString()}]</span>{' '}
                              <span className={`font-bold ${
                                log.status === 'SUCCESS' ? 'text-finance-success' :
                                log.status === 'FAILED' ? 'text-finance-danger' :
                                log.status === 'WARNING' ? 'text-finance-accent' : 'text-sky-400'
                              }`}>
                                [{log.stage}]
                              </span>{' '}
                              <span className="text-slate-200">{log.message}</span>
                              {log.duration > 0 && (
                                <span className="text-slate-500 text-[10px] ml-2">({log.duration.toFixed(2)}s)</span>
                              )}
                              {log.error && (
                                <pre className="text-red-400 mt-2 bg-red-950/20 p-2 rounded overflow-x-auto text-[10px] leading-tight max-w-full">
                                  {log.error}
                                </pre>
                              )}
                            </div>
                          ))}
                          {(!selectedJob.logs || selectedJob.logs.length === 0) && (
                            <div className="text-slate-600 italic">No logs available for this job yet.</div>
                          )}
                          <div ref={logEndRef} />
                        </div>
                      )}
                    </div>

                    {selectedJob.status === 'COMPLETED' && (selectedJob.youtube_video_id || selectedJob.youtube_url) && (
                      <div className="mt-4 border-t border-yellow-500/10 pt-4 space-y-3">
                        <h4 className="text-xs font-bold text-finance-accent uppercase tracking-wider">
                          {selectedJob.is_test ? 'Test Video Preview (Unlisted/Private)' : 'Generated Video Player'}
                        </h4>
                        <div className="flex flex-col sm:flex-row gap-4 items-start">
                          {String(selectedJob.youtube_video_id || '').startsWith('local') || String(selectedJob.youtube_url || '').startsWith('/api/') ? (
                            <video
                              src={`${API_BASE}/api/jobs/${selectedJob.id}/video`}
                              controls
                              className="w-full max-w-md aspect-video bg-black rounded-xl border border-yellow-500/15 shadow-lg shadow-black/40"
                            />
                          ) : (
                            <iframe 
                              key={selectedJob.youtube_video_id}
                              src={`https://www.youtube.com/embed/${selectedJob.youtube_video_id}`}
                              className="w-full max-w-[280px] aspect-video bg-black rounded-xl border border-yellow-500/15 shadow-lg shadow-black/40"
                              allowFullScreen
                              title="YouTube Video Preview"
                            />
                          )}
                          <div className="space-y-3">
                            <p className="text-xs text-finance-textMuted max-w-xs leading-normal">
                              {selectedJob.is_test 
                                ? "This test video was successfully uploaded to YouTube as Unlisted/Private. You can preview it using this player or view it directly on YouTube."
                                : "This video has been successfully published to your public channel. You can view metrics and watch it on YouTube."
                              }
                            </p>
                            <a 
                              href={selectedJob.youtube_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-2 px-4 py-2 bg-finance-accent hover:bg-yellow-500 text-finance-dark font-bold text-xs rounded-xl shadow transition-all active:scale-95"
                            >
                              Watch on YouTube
                            </a>
                          </div>
                        </div>
                      </div>
                    )}

                    {selectedJob.error_message && (
                      <div className="bg-red-950/30 border border-red-500/20 p-4 rounded-xl mt-4 flex gap-2.5 text-xs text-red-300">
                        <AlertCircle className="w-5 h-5 shrink-0 text-red-400" />
                        <div>
                          <span className="font-bold">Execution Error:</span>
                          <p className="mt-0.5">{selectedJob.error_message}</p>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-finance-textMuted py-20 text-center">
                    <Activity className="w-12 h-12 text-slate-700 mb-4" />
                    <span className="font-bold text-sm">Select a job from the panel</span>
                    <p className="text-xs mt-1 max-w-xs">Select a daily job on the left panel to review its timeline logs and progress stages.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="space-y-8">
            <div>
              <h1 className="text-3xl font-extrabold text-white">System Settings</h1>
              <p className="text-sm text-finance-textMuted mt-1">Configure Gemini API parameters, adjust voices, and manage system limits.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Gemini configuration */}
              <div className="glass-panel p-6 rounded-2xl border border-yellow-500/10 space-y-6">
                <h3 className="font-bold text-white text-base border-b border-yellow-500/10 pb-3">AI Settings (Gemini)</h3>
                
                <div className="space-y-6">
                  {/* Replace Key Input */}
                  <div className="space-y-4 border-b border-zinc-900 pb-5">
                    <label className="block text-xs font-semibold text-finance-text uppercase tracking-wider">Configure Custom Key (DB)</label>
                    <div className="flex gap-3">
                      <input 
                        type="password" 
                        value={newGeminiKey}
                        onChange={(e) => setNewGeminiKey(e.target.value)}
                        className="flex-1 px-4 py-2 bg-finance-dark/50 border border-yellow-500/20 focus:border-finance-accent/60 outline-none rounded-xl text-white placeholder-slate-600 transition-colors text-sm"
                        placeholder="Paste new Gemini API Key here..."
                      />
                      <button
                        onClick={saveGeminiKey}
                        disabled={!newGeminiKey}
                        className="px-4 py-2 bg-finance-accent hover:bg-yellow-500 text-finance-dark disabled:opacity-50 text-xs font-bold rounded-xl transition-all shadow shadow-yellow-500/10 shrink-0"
                      >
                        Save Custom Key
                      </button>
                    </div>
                  </div>

                  {/* Gemini Key Status Manager */}
                  <div className="space-y-4">
                    <label className="block text-xs font-bold text-finance-accent uppercase tracking-wider">Gemini API Key Rotation Manager</label>
                    <p className="text-[10px] text-finance-textMuted leading-normal">Select which key to use as primary for executions. Remaining configured keys will act as automatic rotation backups.</p>
                    
                    <div className="space-y-3.5 mt-3">
                      {geminiKeysList.map((key) => {
                        const testStatus = keysTestingStatus[key.id] || { status: 'untested', msg: 'Untested' };
                        let statusColor = 'text-zinc-500 bg-zinc-900/35 border-zinc-800/40';
                        if (testStatus.status === 'active') {
                          statusColor = 'text-finance-success bg-green-950/20 border-green-500/25';
                        } else if (testStatus.status === 'testing') {
                          statusColor = 'text-finance-accent bg-yellow-500/10 border-yellow-500/20 animate-pulse';
                        } else if (testStatus.status === 'limit_reached') {
                          statusColor = 'text-orange-400 bg-orange-950/20 border-orange-500/20';
                        } else if (testStatus.status === 'invalid') {
                          statusColor = 'text-finance-danger bg-red-950/20 border-red-500/20';
                        }
                        
                        return (
                          <div 
                            key={key.id} 
                            className={`p-3.5 bg-finance-dark/40 border rounded-xl flex items-center justify-between transition-all ${
                              activeKeyId === key.id ? 'border-finance-accent/35 bg-finance-accent/[0.02]' : 'border-zinc-850 bg-finance-dark/25'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <input 
                                type="radio" 
                                name="active_key" 
                                id={`key_${key.id}`}
                                checked={activeKeyId === key.id}
                                onChange={() => selectActiveKey(key.id)}
                                className="accent-yellow-500 w-4 h-4 cursor-pointer shrink-0"
                              />
                              <div className="min-w-0">
                                <label htmlFor={`key_${key.id}`} className="font-bold text-white text-xs leading-none cursor-pointer block">{key.name}</label>
                                <span className="text-[10px] text-zinc-500 font-mono mt-1.5 block truncate">{key.masked}</span>
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-3 shrink-0">
                              <span className={`text-[9px] font-extrabold px-2 py-0.5 rounded border tracking-wide uppercase ${statusColor}`}>
                                {testStatus.msg}
                              </span>
                              {key.value && (
                                <button
                                  onClick={() => testSpecificKey(key.id, key.value)}
                                  disabled={testStatus.status === 'testing'}
                                  className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-finance-text text-[10px] font-bold rounded-lg transition-all"
                                >
                                  Test Connection
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {geminiKeysList.length === 0 && (
                        <div className="text-center py-6 text-zinc-500 text-xs italic">Loading Gemini key options...</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Other settings */}
              <div className="glass-panel p-6 rounded-2xl border border-yellow-500/10">
                <h3 className="font-bold text-white text-base border-b border-yellow-500/10 pb-3 mb-6">Pipeline Configurations</h3>
                
                <form onSubmit={updateAppSettings} className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold text-finance-text uppercase tracking-wider mb-2">Daily Video Time</label>
                      <input 
                        type="text" 
                        value={settingsForm.daily_video_time}
                        onChange={(e) => setSettingsForm(prev => ({ ...prev, daily_video_time: e.target.value }))}
                        className="w-full px-4 py-2 bg-finance-dark/50 border border-yellow-500/15 rounded-xl text-white outline-none focus:border-finance-accent/40 text-sm"
                        placeholder="11:00 AM"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-finance-text uppercase tracking-wider mb-2">Videos Per Day</label>
                      <input 
                        type="number" 
                        value={settingsForm.videos_per_day}
                        onChange={(e) => setSettingsForm(prev => ({ ...prev, videos_per_day: parseInt(e.target.value) || 1 }))}
                        className="w-full px-4 py-2 bg-finance-dark/50 border border-yellow-500/15 rounded-xl text-white outline-none focus:border-finance-accent/40 text-sm"
                        min="1"
                        max="1"
                        disabled
                      />
                    </div>
                  </div>

                  {/* Video Format & Size Selector */}
                  <div className="space-y-3 p-4 rounded-xl bg-finance-dark/45 border border-yellow-500/15">
                    <label className="block text-[10px] font-bold text-finance-accent uppercase tracking-wider">
                      Video Type & Aspect Ratio
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setSettingsForm(prev => ({
                          ...prev,
                          video_format: 'short',
                          target_duration: `${Math.max(15, prev.short_max_duration - 20)}-${prev.short_max_duration} sec`
                        }))}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          settingsForm.video_format === 'short'
                            ? 'bg-finance-accent/15 border-finance-accent text-white shadow-md'
                            : 'bg-finance-dark/50 border-zinc-800 text-finance-textMuted hover:border-zinc-700'
                        }`}
                      >
                        <div className="font-bold text-xs flex items-center justify-between">
                          <span>YouTube Short (Vertical)</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/30">9:16</span>
                        </div>
                        <p className="text-[10px] opacity-80 mt-1">1080 × 1920 vertical Shorts format</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSettingsForm(prev => ({
                          ...prev,
                          video_format: 'long',
                          target_duration: `${Math.max(30, prev.long_max_duration - 30)}-${prev.long_max_duration} sec`
                        }))}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          settingsForm.video_format === 'long'
                            ? 'bg-finance-accent/15 border-finance-accent text-white shadow-md'
                            : 'bg-finance-dark/50 border-zinc-800 text-finance-textMuted hover:border-zinc-700'
                        }`}
                      >
                        <div className="font-bold text-xs flex items-center justify-between">
                          <span>Long Video (Full Landscape)</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/30">16:9</span>
                        </div>
                        <p className="text-[10px] opacity-80 mt-1">1920 × 1080 animated motion-graphics</p>
                      </button>
                    </div>

                    {/* Dual Duration Limits (0 - 3 min / 180s) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      <div>
                        <div className="flex justify-between items-center mb-1.5">
                          <label className="text-[10px] font-bold text-finance-text uppercase tracking-wider">
                            Short Max Limit (0–3m)
                          </label>
                          <span className="text-[11px] font-mono font-bold text-finance-accent">
                            {settingsForm.short_max_duration}s ({(settingsForm.short_max_duration / 60).toFixed(1)}m)
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={15}
                            max={180}
                            step={5}
                            value={settingsForm.short_max_duration}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10) || 60;
                              setSettingsForm(prev => ({
                                ...prev,
                                short_max_duration: val,
                                ...(prev.video_format === 'short' ? { target_duration: `${Math.max(15, val - 20)}-${val} sec` } : {})
                              }));
                            }}
                            className="flex-1 accent-yellow-500 cursor-pointer"
                          />
                          <input
                            type="number"
                            min={15}
                            max={180}
                            value={settingsForm.short_max_duration}
                            onChange={(e) => {
                              const val = Math.max(15, Math.min(180, parseInt(e.target.value, 10) || 60));
                              setSettingsForm(prev => ({
                                ...prev,
                                short_max_duration: val,
                                ...(prev.video_format === 'short' ? { target_duration: `${Math.max(15, val - 20)}-${val} sec` } : {})
                              }));
                            }}
                            className="w-16 px-2 py-1 bg-finance-dark/70 border border-yellow-500/20 rounded-lg text-white text-xs font-mono text-center"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between items-center mb-1.5">
                          <label className="text-[10px] font-bold text-finance-text uppercase tracking-wider">
                            Long Max Limit (0–3m)
                          </label>
                          <span className="text-[11px] font-mono font-bold text-finance-accent">
                            {settingsForm.long_max_duration}s ({(settingsForm.long_max_duration / 60).toFixed(1)}m)
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={30}
                            max={180}
                            step={10}
                            value={settingsForm.long_max_duration}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10) || 150;
                              setSettingsForm(prev => ({
                                ...prev,
                                long_max_duration: val,
                                ...(prev.video_format === 'long' ? { target_duration: `${Math.max(30, val - 30)}-${val} sec` } : {})
                              }));
                            }}
                            className="flex-1 accent-yellow-500 cursor-pointer"
                          />
                          <input
                            type="number"
                            min={30}
                            max={180}
                            value={settingsForm.long_max_duration}
                            onChange={(e) => {
                              const val = Math.max(30, Math.min(180, parseInt(e.target.value, 10) || 150));
                              setSettingsForm(prev => ({
                                ...prev,
                                long_max_duration: val,
                                ...(prev.video_format === 'long' ? { target_duration: `${Math.max(30, val - 30)}-${val} sec` } : {})
                              }));
                            }}
                            className="w-16 px-2 py-1 bg-finance-dark/70 border border-yellow-500/20 rounded-lg text-white text-xs font-mono text-center"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold text-finance-text uppercase tracking-wider mb-2">Active Target Window</label>
                      <input 
                        type="text" 
                        value={settingsForm.target_duration}
                        onChange={(e) => setSettingsForm(prev => ({ ...prev, target_duration: e.target.value }))}
                        className="w-full px-4 py-2 bg-finance-dark/50 border border-yellow-500/15 rounded-xl text-white outline-none focus:border-finance-accent/40 text-sm"
                        placeholder="30-60 sec or 120-150 sec"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-finance-text uppercase tracking-wider mb-2">Default TTS Voice</label>
                      <select 
                        value={settingsForm.default_tts_voice}
                        onChange={(e) => setSettingsForm(prev => ({ ...prev, default_tts_voice: e.target.value }))}
                        className="w-full px-4 py-2 bg-finance-dark/50 border border-yellow-500/15 rounded-xl text-white outline-none focus:border-finance-accent/40 text-sm"
                      >
                        <option value="en-IN-Wavenet-C">en-IN-Wavenet-C (Female)</option>
                        <option value="en-IN-Wavenet-B">en-IN-Wavenet-B (Male)</option>
                        <option value="en-IN-Neural2-B">en-IN-Neural2-B (Male)</option>
                        <option value="en-US-Wavenet-D">en-US-Wavenet-D (US Accent)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold text-finance-text uppercase tracking-wider mb-2">Min News Score</label>
                      <input 
                        type="number" 
                        value={settingsForm.minimum_news_score}
                        onChange={(e) => setSettingsForm(prev => ({ ...prev, minimum_news_score: parseInt(e.target.value) || 70 }))}
                        className="w-full px-4 py-2 bg-finance-dark/50 border border-yellow-500/15 rounded-xl text-white outline-none focus:border-finance-accent/40 text-sm"
                        min="50"
                        max="90"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-finance-text uppercase tracking-wider mb-2">YouTube Privacy</label>
                      <select 
                        value={settingsForm.youtube_privacy}
                        onChange={(e) => setSettingsForm(prev => ({ ...prev, youtube_privacy: e.target.value }))}
                        className="w-full px-4 py-2 bg-finance-dark/50 border border-yellow-500/15 rounded-xl text-white outline-none focus:border-finance-accent/40 text-sm"
                      >
                        <option value="public">Public</option>
                        <option value="private">Private</option>
                        <option value="unlisted">Unlisted</option>
                      </select>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-finance-dark/50 border border-yellow-500/15 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-[10px] font-bold text-finance-text uppercase tracking-wider">
                        News Mode Toggle (Tech vs Finance)
                      </label>
                      <span className="text-[10px] font-semibold text-finance-accent uppercase">
                        {settingsForm.news_scope === 'tech_news'
                          ? 'Open Tech Sources Active'
                          : settingsForm.news_scope === 'finance_news' || settingsForm.news_scope === 'indian_stocks'
                          ? 'Finance Sources Active'
                          : 'All Sources Active'}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setSettingsForm(prev => ({ ...prev, news_scope: 'finance_news' }))}
                        className={`px-3 py-2.5 rounded-xl border text-left transition-all ${
                          settingsForm.news_scope === 'finance_news' || settingsForm.news_scope === 'indian_stocks'
                            ? 'bg-finance-accent/15 border-finance-accent text-white shadow-sm'
                            : 'bg-finance-card/40 border-yellow-500/15 text-finance-textMuted hover:border-yellow-500/35'
                        }`}
                      >
                        <div className="text-xs font-bold">Finance News</div>
                        <div className="text-[10px] opacity-75 mt-0.5">Markets, NSE/BSE &amp; Business</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettingsForm(prev => ({ ...prev, news_scope: 'tech_news' }))}
                        className={`px-3 py-2.5 rounded-xl border text-left transition-all ${
                          settingsForm.news_scope === 'tech_news'
                            ? 'bg-finance-accent/15 border-finance-accent text-white shadow-sm'
                            : 'bg-finance-card/40 border-yellow-500/15 text-finance-textMuted hover:border-yellow-500/35'
                        }`}
                      >
                        <div className="text-xs font-bold">Tech News</div>
                        <div className="text-[10px] opacity-75 mt-0.5">AI, Chips, Startups &amp; Dev</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettingsForm(prev => ({ ...prev, news_scope: 'all_categories' }))}
                        className={`px-3 py-2.5 rounded-xl border text-left transition-all ${
                          settingsForm.news_scope === 'all_categories'
                            ? 'bg-finance-accent/15 border-finance-accent text-white shadow-sm'
                            : 'bg-finance-card/40 border-yellow-500/15 text-finance-textMuted hover:border-yellow-500/35'
                        }`}
                      >
                        <div className="text-xs font-bold">All Domains</div>
                        <div className="text-[10px] opacity-75 mt-0.5">Tech, Finance, World &amp; Sports</div>
                      </button>
                    </div>
                    <p className="text-[11px] text-finance-textMuted">
                      {settingsForm.news_scope === 'tech_news'
                        ? 'Fetches from 8 open tech sources: TechCrunch, The Verge, Ars Technica, MIT Tech Review, Wired, Hacker News, InfoQ & IEEE Spectrum.'
                        : settingsForm.news_scope === 'finance_news' || settingsForm.news_scope === 'indian_stocks'
                        ? 'Fetches from Moneycontrol, Economic Times, Livemint & BBC Business.'
                        : 'Combines Tech, Finance, World Geopolitics, Crypto & Sports feeds.'}
                    </p>
                  </div>

                  <div className="flex gap-6">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold">
                      <input 
                        type="checkbox" 
                        checked={settingsForm.auto_upload}
                        onChange={(e) => setSettingsForm(prev => ({ ...prev, auto_upload: e.target.checked }))}
                        className="rounded border-zinc-700 bg-zinc-950 accent-yellow-500 w-4 h-4"
                      />
                      Auto YouTube Upload
                    </label>
                    
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold">
                      <input 
                        type="checkbox" 
                        checked={settingsForm.auto_voice}
                        onChange={(e) => setSettingsForm(prev => ({ ...prev, auto_voice: e.target.checked }))}
                        className="rounded border-zinc-700 bg-zinc-950 accent-yellow-500 w-4 h-4"
                      />
                      Auto Voice Narration
                    </label>
                  </div>

                  {settingsUpdateMsg && (
                    <div className="text-xs text-finance-success font-semibold">{settingsUpdateMsg}</div>
                  )}

                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-finance-accent hover:bg-yellow-500 text-finance-dark font-bold text-xs rounded-xl transition-all shadow shadow-yellow-500/10 active:scale-95"
                  >
                    Update Configs
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
