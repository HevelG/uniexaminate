/**
 * ARCHIVO: useIdleTimeout.jsx
 * ÁREA: Seguridad y Autenticación
 * PROPÓSITO: Implementar el cierre de sesión automático por inactividad.
 * RELACIÓN: Hook diseñado para ser llamado a nivel superior (ej. en App.jsx) de modo que cubra todas las rutas.
 * DEPENDENCIAS: React, react-router-dom (useNavigate), AuthContext (useAuth).
 * EFECTOS SECUNDARIOS: Restablece un temporizador global tras interacciones relevantes del usuario (mousemove, keydown, etc.) con throttle de 15 s. Si el temporizador expira (45 mins), ejecuta `logout()` y redirige al inicio (`/`).
 * RIESGOS: Sin throttle, eventos de alta frecuencia (mousemove/scroll) reiniciarían el temporizador en cada píxel; el throttle de 15 s mitiga la carga sin afectar la ventana de 45 minutos.
 */

import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const IDLE_TIMEOUT_MS = 45 * 60 * 1000; // 45 minutos en milisegundos
const ACTIVITY_THROTTLE_MS = 15 * 1000; // 15 segundos entre reinicios del timer
const EXAM_POSTPONE_MS = 5 * 60 * 1000; // Pospone el chequeo 5 min si hay un examen activo

const isExamActive = () =>
    typeof document !== 'undefined' && document.body?.dataset?.examActive === 'true';

const useIdleTimeout = () => {
    const { isAuthenticated, logout } = useAuth();
    const navigate = useNavigate();
    const timerRef = useRef(null);
    const lastActivityRef = useRef(0);

    useEffect(() => {
        const clearCurrentTimer = () => {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
                timerRef.current = null;
            }
        };

        // Si el usuario no está autenticado, no necesitamos el timer
        if (!isAuthenticated) {
            clearCurrentTimer();
            return undefined;
        }

        const scheduleTimer = (delayMs = IDLE_TIMEOUT_MS) => {
            clearCurrentTimer();
            timerRef.current = setTimeout(() => {
                if (isExamActive()) {
                    scheduleTimer(EXAM_POSTPONE_MS);
                    return;
                }
                const elapsed = Date.now() - lastActivityRef.current;
                if (elapsed < IDLE_TIMEOUT_MS) {
                    scheduleTimer(IDLE_TIMEOUT_MS - elapsed);
                    return;
                }
                console.warn('[Seguridad] Sesión cerrada automáticamente por inactividad.');
                logout();
                navigate('/', { replace: true });
            }, delayMs);
        };

        // Lista exhaustiva de eventos que denotan presencia o actividad del usuario
        const activityEvents = [
            'mousemove', 'keydown', 'mousedown', 'touchstart', 'scroll'
        ];

        // Manejador con throttle de 15 s para no reiniciar el temporizador en cada píxel
        const handleActivity = () => {
            const now = Date.now();
            if (now - lastActivityRef.current < ACTIVITY_THROTTLE_MS) {
                return;
            }
            lastActivityRef.current = now;
            scheduleTimer(IDLE_TIMEOUT_MS);
        };

        // Iniciar el temporizador al montar/autenticar
        lastActivityRef.current = Date.now();
        scheduleTimer(IDLE_TIMEOUT_MS);

        // Adjuntar listeners de forma pasiva para evitar bloqueos en el hilo principal
        activityEvents.forEach((eventName) => {
            window.addEventListener(eventName, handleActivity, { passive: true });
        });

        // Limpieza de recursos al desmontar el hook o cerrar sesión
        return () => {
            clearCurrentTimer();
            activityEvents.forEach((eventName) => {
                window.removeEventListener(eventName, handleActivity);
            });
        };
    }, [isAuthenticated, logout, navigate]);
};

export default useIdleTimeout;
