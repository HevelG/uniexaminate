@echo off
setlocal

echo.
echo ========================================================
echo   UniEXAMinate - Preparacion de Frontend (Produccion)
echo ========================================================
echo.

echo [1/3] Compilando el frontend con Vite...
cd /d "%~dp0frontend"
call npm run build
if errorlevel 1 goto BUILD_FAILED
echo [OK] Compilacion completada.
echo.

echo [2/3] Creando archivo comprimido dist.zip en la raiz...
cd /d "%~dp0"
if exist "dist.zip" del "dist.zip"
powershell -NoProfile -Command "Compress-Archive -Path '.\frontend\dist\*' -DestinationPath '.\dist.zip' -Force"
if not exist "dist.zip" goto ZIP_FAILED
echo [OK] dist.zip creado con exito.
echo.

echo [3/3] Abriendo ubicacion de dist.zip para subir a DreamHost...
explorer.exe /select,"%~dp0dist.zip"
goto FINISH

:BUILD_FAILED
echo [ERROR] La compilacion del frontend fallo.
goto FINISH

:ZIP_FAILED
echo [ERROR] No se pudo generar dist.zip.
goto FINISH

:FINISH
echo.
pause
