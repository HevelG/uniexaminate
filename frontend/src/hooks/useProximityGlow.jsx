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
        const lastAppliedByElement = new WeakMap();

        const resetAll = () => {
            const elements = Array.from(document.querySelectorAll(PROXIMITY_GLOW_SELECTOR));
            elements.forEach((element) => {
                const prev = lastAppliedByElement.get(element);
                if (prev && prev.intensity === '0') return;
                element.style.setProperty('--proximity-glow', '0');
                element.style.setProperty('--mouse-local-x', '-9999px');
                element.style.setProperty('--mouse-local-y', '-9999px');
                lastAppliedByElement.set(element, { intensity: '0', localX: '-9999px', localY: '-9999px' });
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
                const rawIntensity = Math.max(0, Math.min(1, 1 - distance / radius));
                const intensity = rawIntensity <= 0.001 ? '0' : rawIntensity.toFixed(3);

                return {
                    element,
                    intensity,
                    localX: intensity === '0' ? '-9999px' : `${Math.round(clientX - rect.left)}px`,
                    localY: intensity === '0' ? '-9999px' : `${Math.round(clientY - rect.top)}px`,
                };
            });

            // Fase de escritura solo cuando cambia el estado efectivo (evita invalidar tiles sin motivo)
            updates.forEach(({ element, intensity, localX, localY }) => {
                const prev = lastAppliedByElement.get(element);
                if (intensity === '0' && (!prev || prev.intensity === '0')) {
                    return;
                }
                if (prev && prev.intensity === intensity && prev.localX === localX && prev.localY === localY) {
                    return;
                }
                element.style.setProperty('--proximity-glow', intensity);
                if (intensity !== '0' || !prev || prev.intensity !== '0') {
                    element.style.setProperty('--mouse-local-x', localX);
                    element.style.setProperty('--mouse-local-y', localY);
                }
                lastAppliedByElement.set(element, { intensity, localX, localY });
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
