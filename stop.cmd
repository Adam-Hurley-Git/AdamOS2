@echo off
title Pi Assistant Shutdown
echo Stopping Pi Assistant...
echo.

:: Kill Node processes on port 3001 (backend server)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3001 ^| findstr LISTENING') do (
    echo Stopping backend server (PID %%a)...
    taskkill /PID %%a /F >nul 2>&1
)

:: Kill Node processes on port 5173 (Vite dev server)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :5173 ^| findstr LISTENING') do (
    echo Stopping frontend server (PID %%a)...
    taskkill /PID %%a /F >nul 2>&1
)

echo.
echo Pi Assistant stopped.
pause
