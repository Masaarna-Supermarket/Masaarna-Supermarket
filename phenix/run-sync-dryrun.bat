@echo off
rem Masaarna - Phenix -> website DRY RUN. Reads phenix\probe-output, changes nothing.
cd /d "%~dp0.."
where node >nul 2>nul || (echo Node.js is not installed on this PC. Copy the phenix\probe-output folder to the main PC and run this there. & pause & exit /b 1)
node phenix\sync\phenix-sync.mjs %*
if exist phenix\sync-output\report.md start "" notepad phenix\sync-output\report.md
pause
