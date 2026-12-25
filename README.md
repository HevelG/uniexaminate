# UniEXAMínate — Repositorio Limpio de Producción

Plataforma de simuladores de admisión universitaria (UNAM, IPN y EXANI-II).

## Regla de Seguridad de Contenidos
Este repositorio contiene **exclusivamente código de aplicación**:
- **Cero reactivos en Git:** los reactivos (`ExamQuestion`) y sus imágenes privadas (`ExamQuestionAsset`) viven únicamente en la base de datos PostgreSQL de producción.
- **Cero guías PDF en Git:** las guías protegidas se almacenan fuera del repositorio en el volumen persistente (`PERSISTENT_DISK_PATH` / `/disk/private_guias`).

## Estructura
- `frontend/` — Aplicación Vite + React (`.htaccess` incluido en `public/` para hosting Apache/DreamHost).
- `backend/` — API REST Django + DRF + SimpleJWT lista para Render + PostgreSQL.
- `Build_Frontend.bat` — Compila `frontend/dist` y genera `dist.zip` para despliegue estático.
- `start_dev.bat` — Inicia entorno local (requiere `frontend/node_modules`, `backend/.venv` y base local).
