@echo off
title oMEfi Emergency System Launcher
color 0B

echo =======================================================
echo           oMEfi EMERGENCY RESPONSE SYSTEM
echo =======================================================
echo.
echo [1/3] Starting Database Studio (Viewer)...
start "oMEfi - DB Studio" cmd /k "npm run db:studio"

echo [2/3] Starting Backend Server (Serial Listener)...
start "oMEfi - Backend Server" cmd /k "npm run server"

echo [3/3] Starting Frontend Dashboard (UI)...
start "oMEfi - Frontend UI" cmd /k "npm run dev"

echo.
echo =======================================================
echo  SUCCESS: All components are launching in separate
echo          windows. Please keep them open.
echo =======================================================
echo.
pause
