@echo off
title Pi Assistant Launcher
cd /d "%~dp0"

echo Starting Pi Assistant...
echo.

:: Start the Node backend server (port 3001)
echo [1/2] Starting backend server on port 3001...
start "Pi Server" cmd /k "cd /d "%~dp0server" && npm run dev"

:: Give the server a moment to boot before starting the frontend
timeout /t 3 /nobreak >nul

:: Start the Vite dev server (port 5173)
echo [2/2] Starting frontend on port 5173...
start "Pi App" cmd /k "cd /d "%~dp0app" && npm run dev"

echo.
echo Pi Assistant is starting up:
echo   Backend:  http://localhost:3001
echo   Frontend: http://localhost:5173
echo.
echo Opening browser in 5 seconds...
timeout /t 5 /nobreak >nul
start http://localhost:5173
