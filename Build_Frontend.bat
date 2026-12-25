@echo off
setlocal enabledelayedexpansion

echo.
echo ========================================================
echo   UniEXAMinate - Preparacion y Subida (Produccion)
echo ========================================================
echo.

:: 1. Compilar el frontend
echo [1/4] Compilando el frontend con Vite...
cd /d "%~dp0frontend"
call npm run build
if errorlevel 1 goto BUILD_FAILED
echo [OK] Compilacion completada.
echo.

:: 2. Generar archivo comprimido dist.zip en la raiz
echo [2/4] Creando archivo comprimido dist.zip en la raiz...
cd /d "%~dp0"
if exist "dist.zip" del "dist.zip"
powershell -NoProfile -Command "Compress-Archive -Path '.\frontend\dist\*' -DestinationPath '.\dist.zip' -Force"
if not exist "dist.zip" goto ZIP_FAILED
echo [OK] dist.zip creado con exito en la raiz.
echo.

:: 3. Sincronizar automaticamente con WinSCP si existe winscp_sync.txt
echo [3/4] Intentando sincronizacion automatica con WinSCP...
if not exist "winscp_sync.txt" (
    echo [INFO] No existe winscp_sync.txt todavia.
    echo        Copia winscp_sync.example.txt a winscp_sync.txt con la clave SFTP de dh_it7js7.
    goto OPEN_EXPLORER
)

set WINSCP_PATH=winscp.com
where winscp.com >nul 2>nul
if %ERRORLEVEL% equ 0 goto RUN_WINSCP

if exist "%USERPROFILE%\AppData\Local\Programs\WinSCP\WinSCP.com" set WINSCP_PATH=%USERPROFILE%\AppData\Local\Programs\WinSCP\WinSCP.com
if exist "%USERPROFILE%\AppData\Local\Programs\WinSCP\WinSCP.com" goto RUN_WINSCP

if exist "C:\Program Files (x86)\WinSCP\WinSCP.com" set WINSCP_PATH=C:\Program Files (x86)\WinSCP\WinSCP.com
if exist "C:\Program Files (x86)\WinSCP\WinSCP.com" goto RUN_WINSCP

if exist "C:\Program Files\WinSCP\WinSCP.com" set WINSCP_PATH=C:\Program Files\WinSCP\WinSCP.com
if exist "C:\Program Files\WinSCP\WinSCP.com" goto RUN_WINSCP

echo [INFO] No se encontro WinSCP instalado. Se omitira la subida automatica.
goto OPEN_EXPLORER

:RUN_WINSCP
echo Ejecutando WinSCP desde: "%WINSCP_PATH%"
call "%WINSCP_PATH%" /script=winscp_sync.txt
if errorlevel 1 (
    echo.
    echo [INFO] WinSCP no pudo subir los archivos de forma automatica.
    echo        Verifica tu clave SFTP en winscp_sync.txt o sube dist.zip manualmente.
) else (
    echo [OK] Sincronizacion automatica completada con exito en DreamHost.
)
goto OPEN_EXPLORER

:OPEN_EXPLORER
echo.
echo [4/4] Abriendo la carpeta raiz y seleccionando dist.zip...
explorer.exe /select,"%~dp0dist.zip"
goto FINISH

:BUILD_FAILED
echo.
echo [ERROR] La compilacion del frontend fallo.
goto FINISH

:ZIP_FAILED
echo.
echo [ERROR] No se pudo generar dist.zip.
echo         Verifica que 'frontend\dist' contenga los archivos compilados.
goto FINISH

:FINISH
echo.
echo ========================================================
echo   Proceso finalizado.
echo   - Si WinSCP termino [OK], el sitio ya esta actualizado.
echo   - Si no, arrastra 'dist.zip' al File Manager de DreamHost y extraelo.
echo ========================================================
echo.
pause
