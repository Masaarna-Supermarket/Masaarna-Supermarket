@echo off
rem Masaarna - Phenix API CHECK ONLY: one request, no login, changes nothing.
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File ".\check-phenix-api.ps1"
