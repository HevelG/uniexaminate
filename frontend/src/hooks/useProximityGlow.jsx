import { useEffect } from 'react';

const PROXIMITY_GLOW_SELECTOR = '[data-proximity-glow]';
const DEFAULT_RADIUS = 220;

const getElementDistance = (clientX, clientY, rect) => {
    const dx = Math.max(rect.left - clientX, 0, clientX - rect.right);
    const dy = Math.max(rect.top - clientY, 0, clientY - rect.bottom);
    return Math.hypot(dx, dy);
};

/**
 * Tracks pointer proximity across all `[data-proximity-glow]` elements so
 * radial border spotlights illuminate progressively as the cursor approaches.
 */
const useProximityGlow = () => {
    useEffect(() => {
        if (typeof window === 'undefined') return undefined;
        if (window.matchMedia?.('(hover: none)').matches) {
            return undefined;
        }

        let rafId = null;
        let lastEvent = null;

        const resetAll = () => {
            const elements = Array.from(document.querySelectorAll(PROXIMITY_GLOW_SELECTOR));
            elements.forEach((element) => {
                element.style.setProperty('--proximity-glow', '0');
                element.style.setProperty('--mouse-local-x', '-9999px');
                element.style.setProperty('--mouse-local-y', '-9999px');
            });
        };

        const updatePositions = () => {
            rafId = null;
            if (!lastEvent) return;

            const { clientX, clientY } = lastEvent;
            const elements = Array.from(document.querySelectorAll(PROXIMITY_GLOW_SELECTOR));

            // Fase de lectura (evita layout thrashing intercalado con escrituras)
            const updates = elements.map((element) => {
                const rect = element.getBoundingClientRect();
                const radius = Number(element.dataset.proximityRadius || DEFAULT_RADIUS);
                const distance = getElementDistance(clientX, clientY, rect);
                const intensity = Math.max(0, Math.min(1, 1 - distance / radius));

                return {
                    element,
                    intensity: intensity.toFixed(3),
                    localX: `${clientX - rect.left}px`,
                    localY: `${clientY - rect.top}px`,
                };
            });

            // Fase de escritura
            updates.forEach(({ element, intensity, localX, localY }) => {
                element.style.setProperty('--proximity-glow', intensity);
                element.style.setProperty('--mouse-local-x', localX);
                element.style.setProperty('--mouse-local-y', localY);
            });
        };

        const handlePointerMove = (e) => {
            if (e.pointerType === 'touch') return;
            lastEvent = { clientX: e.clientX, clientY: e.clientY };
            if (rafId === null) {
                rafId = window.requestAnimationFrame(updatePositions);
            }
        };

        const handlePointerLeave = (e) => {
            if (
                e.clientY <= 0 ||
                e.clientX <= 0 ||
                e.clientX >= window.innerWidth ||
                e.clientY >= window.innerHeight
            ) {
                if (rafId !== null) {
                    window.cancelAnimationFrame(rafId);
                    rafId = null;
                }
                resetAll();
            }
        };

        window.addEventListener('pointermove', handlePointerMove, { passive: true });
        document.addEventListener('pointerleave', handlePointerLeave);

        return () => {
            if (rafId !== null) {
                window.cancelAnimationFrame(rafId);
            }
            window.removeEventListener('pointermove', handlePointerMove);
            document.removeEventListener('pointerleave', handlePointerLeave);
        };
    }, []);
};

export default useProximityGlow;
