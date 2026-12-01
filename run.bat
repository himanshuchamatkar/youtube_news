@echo off
title Stock Shorts Factory Launcher
echo ==========================================================
echo Starting Indian Stock Market Daily Shorts Factory...
echo ==========================================================
cd /d "%~dp0"

set "PYTHONWARNINGS=ignore::FutureWarning"

:: 1. Check if Ollama is running globally on the host PC
tasklist /FI "IMAGENAME eq ollama app.exe" 2>NUL | find /I /N "ollama app.exe" >NUL
if "%ERRORLEVEL%"=="0" (
    echo [OK] Ollama is already running on host PC.
) else (
    tasklist /FI "IMAGENAME eq ollama.exe" 2>NUL | find /I /N "ollama.exe" >NUL
    if "%ERRORLEVEL%"=="0" (
        echo [OK] Ollama service is running.
    ) else (
        echo [INFO] Ollama is not running. Starting Ollama...
        if exist "C:\Users\%USERNAME%\AppData\Local\Programs\Ollama\ollama app.exe" (
            start "" "C:\Users\%USERNAME%\AppData\Local\Programs\Ollama\ollama app.exe"
            timeout /t 2 /nobreak >nul
        ) else (
            echo [WARNING] Ollama was not found in AppData. Trying default command...
            start "" /B ollama serve
            timeout /t 2 /nobreak >nul
        )
    )
)

:: 2. Check if backend is already running on port 8000
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8000/api/health' -UseBasicParsing -TimeoutSec 1; if ($r.StatusCode -eq 200) { exit 0 } } catch { exit 1 }"
if "%ERRORLEVEL%"=="0" (
    echo [OK] Backend Server is already running on http://localhost:8000.
) else (
    echo Starting Backend Web Server on http://localhost:8000 ...
    start "Stock Shorts Factory Server" cmd /k "python -m uvicorn backend.app.main:app --host 0.0.0.0 --port 8000"

    echo Waiting for backend server to initialize (usually 5-8 seconds)...
    powershell -NoProfile -Command "$deadline = (Get-Date).AddSeconds(40); while ((Get-Date) -lt $deadline) { try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8000/api/health' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } } catch {}; Start-Sleep -Milliseconds 400 }; exit 1"
)

:: 3. Open browser dashboard once server is ready
start http://localhost:8000
echo ==========================================================
echo Shorts Factory Dashboard ready at http://localhost:8000
echo ==========================================================
pause
