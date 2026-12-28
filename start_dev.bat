@echo off
chcp 65001 > nul
setlocal

echo ========================================================
echo    UniEXAMinate - Entorno Local de Desarrollo
echo ========================================================
echo.

set "ROOT_PATH=%~dp0"
set "BACKEND_PATH=%ROOT_PATH%backend"
set "FRONTEND_PATH=%ROOT_PATH%frontend"

if not exist "%BACKEND_PATH%" (
    echo [ERROR] No se encontro backend en: "%BACKEND_PATH%"
    pause
    exit /b 1
)

if not exist "%FRONTEND_PATH%" (
    echo [ERROR] No se encontro frontend en: "%FRONTEND_PATH%"
    pause
    exit /b 1
)

rem Limpiar variables globales que causan conflicto de versiones en .venv
set "PYTHONHOME="
set "PYTHONPATH="
set "VITE_API_BASE_URL=http://localhost:8000/api/v1"
set "GOOGLE_OAUTH_CLIENT_ID=129335572382-37hniv77u2ogl5i8436b0ujl7b4bavpn.apps.googleusercontent.com"

set "PYTHON_EXE=python"
if exist "%BACKEND_PATH%\.venv\Scripts\python.exe" (
    set "PYTHON_EXE=%BACKEND_PATH%\.venv\Scripts\python.exe"
) else if exist "%BACKEND_PATH%\venv\Scripts\python.exe" (
    set "PYTHON_EXE=%BACKEND_PATH%\venv\Scripts\python.exe"
) else if exist "C:\Python313\python.exe" (
    set "PYTHON_EXE=C:\Python313\python.exe"
)

if /I "%~1"=="--check" (
    echo [CHECK] Backend: "%BACKEND_PATH%"
    echo [CHECK] Frontend: "%FRONTEND_PATH%"
    echo [CHECK] Python: "%PYTHON_EXE%"
    "%PYTHON_EXE%" "%BACKEND_PATH%\manage.py" check
    exit /b %errorlevel%
)

echo [1/2] Iniciando Backend Django en http://localhost:8000 ...
start "UniEXAMinate Backend (8000)" /D "%BACKEND_PATH%" cmd /k ""%PYTHON_EXE%" manage.py runserver 8000"

timeout /t 2 /nobreak > nul

echo [2/2] Iniciando Frontend Vite en http://localhost:4000 ...
echo       API local: %VITE_API_BASE_URL%
start "UniEXAMinate Frontend (4000)" /D "%FRONTEND_PATH%" cmd /k npm run dev

echo.
echo ========================================================
echo   Servidores lanzados:
echo   - Frontend: http://localhost:4000
echo   - Backend:  http://localhost:8000/api/v1
echo ========================================================
echo.
pause
