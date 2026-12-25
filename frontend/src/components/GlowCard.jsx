import React, { useRef, useEffect } from 'react';

/**
 * GlowCard component that implements a radial glow effect
 * that follows the mouse cursor.
 */
const GlowCard = ({ children, className = '', tagName = 'div', ...props }) => {
    const Tag = tagName;
    const cardRef = useRef(null);

    useEffect(() => {
        const card = cardRef.current;
        if (!card || typeof window === 'undefined') return undefined;
        if (window.matchMedia?.('(hover: none)').matches) {
            return undefined;
        }

        let rafId = null;
        let clientX = 0;
        let clientY = 0;

        const updateGlow = () => {
            rafId = null;
            const rect = card.getBoundingClientRect();
            const x = clientX - rect.left;
            const y = clientY - rect.top;

            card.style.setProperty('--mouse-x', `${x}px`);
            card.style.setProperty('--mouse-y', `${y}px`);
        };

        const handlePointerMove = (e) => {
            if (e.pointerType === 'touch') return;
            clientX = e.clientX;
            clientY = e.clientY;
            if (rafId === null) {
                rafId = window.requestAnimationFrame(updateGlow);
            }
        };

        card.addEventListener('pointermove', handlePointerMove, { passive: true });
        return () => {
            if (rafId !== null) {
                window.cancelAnimationFrame(rafId);
            }
            card.removeEventListener('pointermove', handlePointerMove);
        };
    }, []);

    return (
        <Tag ref={cardRef} className={`glow-card ${className}`} {...props}>
            {children}
        </Tag>
    );
};

export default GlowCard;
