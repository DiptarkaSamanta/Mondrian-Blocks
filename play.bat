@echo off
setlocal
title Mondrian Blocks 3D

cd /d "%~dp0"

echo ===================================================
echo             MONDRIAN BLOCKS 3D
echo ===================================================
echo.
echo Launching Mondrian Blocks 3D in your browser...
echo.

:: Check if Python is available to host a local server
where python >nul 2>&1
if %ERRORLEVEL% equ 0 (
    echo [INFO] Starting local server via Python on http://localhost:8000 ...
    start "" "http://localhost:8000"
    python -m http.server 8000
    goto :end
)

:: If Python not found, check Node.js / npx
where npx >nul 2>&1
if %ERRORLEVEL% equ 0 (
    echo [INFO] Starting local server via Node on http://localhost:8000 ...
    start "" "http://localhost:8000"
    npx serve -l 8000 .
    goto :end
)

:: Fallback: Open index.html directly with default browser
echo [INFO] Opening index.html directly in default browser...
start "" "%~dp0index.html"

:end
pause

