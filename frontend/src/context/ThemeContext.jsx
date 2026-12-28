import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import {
    ACTIVE_ROUTE_CHANGED_EVENT,
    getSelectedRouteStorageKey,
    readGuestActiveUniversity,
    readSelectedRouteForUser,
    writeGuestActiveUniversity,
} from '../utils/activeRouteStorage';

const ThemeContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const UNIVERSITY_THEMES = [
    {
        id: 'base',
        code: 'BASE',
        shortLabel: 'UniEXAMínate',
        name: 'Verde Esmeralda + Gris Plata · Plata Titanio',
        baseHex: '#0E5A36',
        calmHex: '#EAEBEB',
        superAccentHex: '#94A3B8',
        darkBaseHex: '#34D399',
        darkCalmHex: '#161B22',
        darkSuperAccentHex: '#CBD5E1',
        logoLight: '/Images/UniEXAMinate_Logo_Completo.png',
        logoDark: '/Images/UniEXAMinate_Logo_Completo_Dark.png',
        icon: '/Images/UniEXAMinate_Icono.png',
        favicon: '/Images/favicon.ico',
        themeColorLight: '#0e5a36',
        themeColorDark: '#0e1116',
    },
    {
        id: 'unam',
        code: 'UNAM',
        shortLabel: 'Casa UNAM',
        name: 'Azul Zafiro + Azul Piedra · Dorado Ámbar',
        baseHex: '#133682',
        calmHex: '#E6ECF2',
        superAccentHex: '#C78A0A',
        darkBaseHex: '#60A5FA',
        darkCalmHex: '#121B29',
        darkSuperAccentHex: '#FBBF24',
        logoLight: '/Images/palettes/logo-3b-light.png',
        logoDark: '/Images/palettes/logo-3b-dark.png',
        icon: '/Images/palettes/icon-3b.png',
        favicon: '/Images/palettes/favicon-3b.ico',
        themeColorLight: '#133682',
        themeColorDark: '#0B111B',
    },
    {
        id: 'ipn',
        code: 'IPN',
        shortLabel: 'Casa IPN',
        name: 'Rojo Vino + Rosa Flamenco · Frambuesa Vivo',
        baseHex: '#720E1D',
        calmHex: '#F3EAEF',
        superAccentHex: '#C8235A',
        darkBaseHex: '#FB7185',
        darkCalmHex: '#1F1319',
        darkSuperAccentHex: '#F472B6',
        logoLight: '/Images/palettes/logo-ipn-light.png',
        logoDark: '/Images/palettes/logo-ipn-dark.png',
        icon: '/Images/palettes/icon-ipn.png',
        favicon: '/Images/palettes/favicon-ipn.ico',
        themeColorLight: '#720E1D',
        themeColorDark: '#150C11',
    },
    {
        id: 'exani2',
        code: 'EXANI-II',
        shortLabel: 'Casa EXANI-II',
        name: 'Púrpura Real + Lila · Teal Vivo',
        baseHex: '#451A73',
        calmHex: '#F0EAF8',
        superAccentHex: '#0D9488',
        darkBaseHex: '#C084FC',
        darkCalmHex: '#181224',
        darkSuperAccentHex: '#2DD4BF',
        logoLight: '/Images/palettes/logo-exani2-light.png',
        logoDark: '/Images/palettes/logo-exani2-dark.png',
        icon: '/Images/palettes/icon-exani2.png',
        favicon: '/Images/palettes/favicon-exani2.ico',
        themeColorLight: '#451A73',
        themeColorDark: '#100C18',
    },
];

// Alias de compatibilidad por si algún módulo consulta BRAND_PALETTES
export const BRAND_PALETTES = UNIVERSITY_THEMES;

const LEGACY_PALETTE_MAP = {
    '1b': 'ipn',
    '2b': 'base',
    '3b': 'unam',
    '4b': 'base',
};

const VALID_THEME_IDS = new Set(UNIVERSITY_THEMES.map((item) => item.id));

const normalizeHouseId = (rawId) => {
    const clean = String(rawId || '').trim().toLowerCase();
    const mapped = LEGACY_PALETTE_MAP[clean] || clean;
    return VALID_THEME_IDS.has(mapped) ? mapped : 'base';
};

const readStoredTheme = () => {
    try {
        return localStorage.getItem('eu-theme') === 'dark' ? 'dark' : 'light';
    } catch {
        return 'light';
    }
};

const readInitialHouse = () => {
    if (typeof window !== 'undefined' && window.location?.pathname === '/') {
        return 'base';
    }
    const guestUni = readGuestActiveUniversity();
    if (guestUni) return guestUni;
    try {
        const stored = localStorage.getItem('eu-palette');
        return stored ? normalizeHouseId(stored) : 'base';
    } catch {
        return 'base';
    }
};

// eslint-disable-next-line react-refresh/only-export-components
export const resolveHouseFromUser = (user) => {
    if (!user?.id) {
        return readGuestActiveUniversity() || 'base';
    }
    const storedRoute = readSelectedRouteForUser(user.id);
    if (storedRoute?.universityId && VALID_THEME_IDS.has(storedRoute.universityId)) {
        return storedRoute.universityId;
    }
    const unlocked = Array.isArray(user.unlocked_routes) ? user.unlocked_routes : [];
    const primary = unlocked.find((r) => r.is_primary) || unlocked[0] || null;
    if (primary?.university_id) {
        const norm = normalizeHouseId(primary.university_id);
        if (norm !== 'base') return norm;
    }
    return readGuestActiveUniversity() || 'base';
};

export const ThemeProvider = ({ children }) => {
    const { isAuthenticated, user, isLoading: authLoading } = useAuth();
    const [theme, setTheme] = useState(readStoredTheme);
    const [palette, setPaletteState] = useState(readInitialHouse);
    const [themeNotice, setThemeNotice] = useState(null);
    const [themePulse, setThemePulse] = useState(null);

    const currentPaletteRef = useRef(palette);
    const noticeTimerRef = useRef(null);
    const pulseTimerRef = useRef(null);
    const prevUserIdRef = useRef(user?.id || null);

    useEffect(() => {
        currentPaletteRef.current = palette;
    }, [palette]);

    const paletteMeta = useMemo(
        () => UNIVERSITY_THEMES.find((item) => item.id === palette) || UNIVERSITY_THEMES[0],
        [palette]
    );

    const applyHouseWithTransition = useCallback((rawHouseId, { originPoint = null, announce = true, persistGuest = false } = {}) => {
        const nextId = normalizeHouseId(rawHouseId);
        if (persistGuest) {
            try {
                if (nextId === 'base') {
                    window.localStorage.removeItem('eu:active-university-house');
                } else {
                    window.localStorage.setItem('eu:active-university-house', nextId);
                }
            } catch {
                // Ignorar almacenamiento restringido
            }
        }

        if (nextId === currentPaletteRef.current) return;
        currentPaletteRef.current = nextId;

        const meta = UNIVERSITY_THEMES.find((item) => item.id === nextId) || UNIVERSITY_THEMES[0];

        if (announce) {
            if (noticeTimerRef.current) {
                window.clearTimeout(noticeTimerRef.current);
            }
            if (pulseTimerRef.current) {
                window.clearTimeout(pulseTimerRef.current);
            }
            const now = Date.now();
            const originX =
                originPoint && Number.isFinite(originPoint.x)
                    ? `${Math.round(originPoint.x)}px`
                    : '50%';
            const originY =
                originPoint && Number.isFinite(originPoint.y)
                    ? `${Math.round(originPoint.y)}px`
                    : '56px';

            setThemePulse({
                id: now,
                houseId: meta.id,
                x: originX,
                y: originY,
            });
            setThemeNotice({
                id: meta.id,
                code: meta.code,
                shortLabel: meta.shortLabel,
                timestamp: now,
            });

            pulseTimerRef.current = window.setTimeout(() => {
                setThemePulse(null);
            }, 720);
            noticeTimerRef.current = window.setTimeout(() => {
                setThemeNotice(null);
            }, 2200);
        }

        setPaletteState(nextId);
    }, []);

    useEffect(() => {
        return () => {
            if (noticeTimerRef.current) {
                window.clearTimeout(noticeTimerRef.current);
            }
            if (pulseTimerRef.current) {
                window.clearTimeout(pulseTimerRef.current);
            }
        };
    }, []);

    // Sincronizar casa al iniciar sesión, cambiar de usuario o cerrar sesión
    useEffect(() => {
        if (authLoading) return;
        const currentUid = user?.id ? String(user.id) : null;
        const prevUid = prevUserIdRef.current ? String(prevUserIdRef.current) : null;
        const isHome = typeof window !== 'undefined' && window.location?.pathname === '/';

        if (prevUid && !currentUid) {
            writeGuestActiveUniversity('');
            applyHouseWithTransition('base', { announce: false });
        } else if (isAuthenticated && user && !isHome) {
            const resolved = resolveHouseFromUser(user);
            if (resolved !== currentPaletteRef.current) {
                applyHouseWithTransition(resolved, { announce: false });
            }
        }
        prevUserIdRef.current = currentUid;
    }, [authLoading, isAuthenticated, user, applyHouseWithTransition]);

    // Sincronizar automáticamente cuando cambia el Plan de Acceso o universidad activa
    useEffect(() => {
        const expectedRouteKey = user?.id ? getSelectedRouteStorageKey(user.id) : null;

        const handleRouteChanged = (event) => {
            const detail = event?.detail || {};
            const targetUni = normalizeHouseId(detail.universityId);
            if (user?.id && detail.userId && detail.userId !== 'anon' && String(detail.userId) !== String(user.id)) {
                return;
            }
            applyHouseWithTransition(targetUni, {
                originPoint: detail.originPoint || null,
                announce: true,
            });
        };

        const handleStorage = (event) => {
            if (expectedRouteKey && event.key === expectedRouteKey) {
                const updated = resolveHouseFromUser(user);
                applyHouseWithTransition(updated, { announce: false });
            } else if (!user?.id && event.key === 'eu:active-university-house') {
                applyHouseWithTransition(readGuestActiveUniversity() || 'base', { announce: false });
            }
        };

        window.addEventListener(ACTIVE_ROUTE_CHANGED_EVENT, handleRouteChanged);
        window.addEventListener('storage', handleStorage);
        return () => {
            window.removeEventListener(ACTIVE_ROUTE_CHANGED_EVENT, handleRouteChanged);
            window.removeEventListener('storage', handleStorage);
        };
    }, [user, applyHouseWithTransition]);

    useEffect(() => {
        const isDark = theme === 'dark';
        document.documentElement.classList.toggle('theme-dark', isDark);
        document.body.classList.toggle('theme-dark', isDark);
        document.documentElement.style.backgroundColor = '';
        document.documentElement.setAttribute('data-brand-palette', paletteMeta.id);
        document.body.setAttribute('data-brand-palette', paletteMeta.id);

        const themeMeta = document.querySelector('meta[name="theme-color"]');
        if (themeMeta) {
            themeMeta.setAttribute(
                'content',
                isDark ? paletteMeta.themeColorDark : paletteMeta.themeColorLight
            );
        }

        const icoLink = document.querySelector('link[rel="icon"][type="image/x-icon"]');
        if (icoLink) icoLink.setAttribute('href', paletteMeta.favicon);

        const pngIcon = document.querySelector('link[rel="icon"][type="image/png"]');
        if (pngIcon) pngIcon.setAttribute('href', paletteMeta.icon);

        const appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
        if (appleIcon) appleIcon.setAttribute('href', paletteMeta.icon);

        try {
            localStorage.setItem('eu-theme', theme);
            localStorage.setItem('eu-palette', paletteMeta.id);
        } catch {
            // Ignorar errores de almacenamiento (modo privado o cuota excedida)
        }
    }, [theme, paletteMeta]);

    const toggleTheme = useCallback(() => {
        setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
    }, []);

    const setActiveUniversity = useCallback(
        (universityId, originPoint = null, { announce = true } = {}) => {
            const nextHouse = normalizeHouseId(universityId);
            if (!user?.id) {
                writeGuestActiveUniversity(nextHouse === 'base' ? '' : nextHouse, originPoint);
            }
            applyHouseWithTransition(nextHouse, {
                originPoint,
                announce,
                persistGuest: !user?.id,
            });
        },
        [user?.id, applyHouseWithTransition]
    );

    const setPalette = useCallback(
        (nextId, originPoint = null) => {
            setActiveUniversity(nextId, originPoint, { announce: true });
        },
        [setActiveUniversity]
    );

    return (
        <ThemeContext.Provider
            value={{
                theme,
                toggleTheme,
                palette: paletteMeta.id,
                activeUniversity: paletteMeta.id,
                setPalette,
                setActiveUniversity,
                paletteMeta,
                palettes: UNIVERSITY_THEMES,
                themeNotice,
                themePulse,
            }}
        >
            {children}
        </ThemeContext.Provider>
    );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => {
    const context = useContext(ThemeContext);
    if (!context) {
        throw new Error('useTheme must be used within a ThemeProvider');
    }
    return context;
};
