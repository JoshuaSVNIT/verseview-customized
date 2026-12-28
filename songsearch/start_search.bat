@echo off
setlocal
cd /d "%~dp0"

echo ========================================
echo   VerseVIEW Song Search Server
echo ========================================
echo.

for /f "usebackq delims=" %%I in (`python -c "import socket; s=socket.socket(socket.AF_INET,socket.SOCK_DGRAM); s.connect(('8.8.8.8',80)); print(s.getsockname()[0]); s.close()" 2^>nul`) do set "LOCAL_IP=%%I"

if defined LOCAL_IP (
    echo Phone URL:  http://%LOCAL_IP%:8765
    echo Local URL:  http://127.0.0.1:8765
) else (
    echo Could not auto-detect LAN IPv4 address. Run ipconfig to find it.
    echo Local URL:  http://127.0.0.1:8765
)
echo.
echo Press Ctrl+C to stop the server.
echo.

start "" cmd /c "ping -n 3 127.0.0.1 >nul & start http://localhost:8765"
python server.py
endlocal
