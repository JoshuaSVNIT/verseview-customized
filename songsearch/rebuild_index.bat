@echo off
setlocal
cd /d "%~dp0"

echo ========================================
echo   Rebuild Song Search Index
echo ========================================
echo.

if not exist "..\data\vvdata\songs\songs.db" (
    echo ERROR: ..\data\vvdata\songs\songs.db not found.
    pause
    exit /b 1
)

if not exist "index" mkdir "index"

echo Rebuilding index\index.db from ..\data\vvdata\songs\songs.db ...
echo.

python build_index.py
if errorlevel 1 (
    echo.
    echo ERROR: build_index.py failed.
    pause
    exit /b 1
)

echo.
echo Done. Restart start_search.bat if the server is running.
pause
endlocal
