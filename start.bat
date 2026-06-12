@echo off
title CrisisNet Launcher
echo.
echo  ============================================
echo   CrisisNet ^| Real-Time Crisis Response Platform
echo  ============================================
echo.
echo  Starting backend (Python FastAPI)...
start "CrisisNet Backend" cmd /k "cd /d "%~dp0backend" && venv\Scripts\activate && python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload"

echo  Waiting 3 seconds for backend to start...
timeout /t 3 /nobreak > nul

echo  Starting frontend (React/Vite)...
start "CrisisNet Frontend" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo.
echo  Both servers starting...
echo.
echo  Backend API:   http://localhost:8000
echo  Frontend App:  http://localhost:5173
echo  API Docs:      http://localhost:8000/docs
echo.
echo  Open http://localhost:5173 in your browser.
echo  (Press any key to close this launcher window)
pause > nul
