import { GUIDE_UNIVERSITIES, getGuideCatalogForUniversity } from '../data/knowledgeAreas';
import { userHasFullCatalogAccess } from '../services/paymentService';

const ACTIVE_ROUTE_STORAGE_PREFIX = 'eu:selected-active-route';
export const ACTIVE_UNIVERSITY_GUEST_KEY = 'eu:active-university-house';
export const ACTIVE_ROUTE_CHANGED_EVENT = 'eu:active-route-changed';

export const getSelectedRouteStorageKey = (userId) =>
    `${ACTIVE_ROUTE_STORAGE_PREFIX}:${userId || 'anon'}`;

/** Reads guest/session university house ('unam' | 'ipn' | 'exani2' | ''). */
export const readGuestActiveUniversity = () => {
    if (typeof window === 'undefined') return '';
    try {
        const raw = String(window.localStorage.getItem(ACTIVE_UNIVERSITY_GUEST_KEY) || '')
            .trim()
            .toLowerCase();
        return raw === 'unam' || raw === 'ipn' || raw === 'exani2' ? raw : '';
    } catch {
        return '';
    }
};

/** Persists active university house for guest browsing and notifies listeners. */
export const writeGuestActiveUniversity = (universityId, originPoint = null) => {
    if (typeof window === 'undefined') return;
    const normalized = String(universityId || '').trim().toLowerCase();
    const safeUni = normalized === 'unam' || normalized === 'ipn' || normalized === 'exani2' ? normalized : '';
    try {
        if (safeUni) {
            window.localStorage.setItem(ACTIVE_UNIVERSITY_GUEST_KEY, safeUni);
        } else {
            window.localStorage.removeItem(ACTIVE_UNIVERSITY_GUEST_KEY);
        }
        window.dispatchEvent(
            new CustomEvent(ACTIVE_ROUTE_CHANGED_EVENT, {
                detail: { userId: 'anon', universityId: safeUni || 'base', areaId: '', originPoint },
            })
        );
    } catch {
        // Ignora errores si localStorage está restringido
    }
};

/** Reads persisted { universityId, areaId } for a user without forcing fallback defaults. */
export const readSelectedRouteForUser = (userId) => {
    if (typeof window === 'undefined' || !userId) return null;
    try {
        const raw = window.localStorage.getItem(getSelectedRouteStorageKey(userId));
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        const universityId = String(parsed?.universityId || '').trim().toLowerCase();
        const areaId = String(parsed?.areaId || '').trim().toLowerCase();
        if (!universityId || !areaId) return null;
        return { universityId, areaId };
    } catch {
        return null;
    }
};

/** Persists the active selected route per user and broadcasts same-tab sync event. */
export const writeSelectedRouteForUser = (userId, universityId, areaId, originPoint = null) => {
    if (typeof window === 'undefined' || !userId || !universityId || !areaId) return;
    const payload = {
        universityId: String(universityId).trim().toLowerCase(),
        areaId: String(areaId).trim().toLowerCase(),
    };
    try {
        window.localStorage.setItem(getSelectedRouteStorageKey(userId), JSON.stringify(payload));
        window.dispatchEvent(
            new CustomEvent(ACTIVE_ROUTE_CHANGED_EVENT, {
                detail: { userId: String(userId), ...payload, originPoint },
            })
        );
    } catch {
        // Ignora errores si localStorage está restringido
    }
};

const isValidCatalogPair = (universityId, areaId) => {
    if (!GUIDE_UNIVERSITIES.some((u) => u.id === universityId)) return false;
    const areas = getGuideCatalogForUniversity(universityId);
    return areas.some((a) => a.id === areaId);
};

/**
 * Resolves the authoritative active (universityId, areaId) Route for Simulador, Recursos, and Dashboard:
 * 1) Explicit preferred override (e.g. URL deep link) if valid and accessible
 * 2) Last persisted user selection in localStorage if still valid and accessible
 * 3) User's primary/first unlocked route, or unam/area-1 fallback for full-catalog / empty users
 */
export const resolveEffectiveSelectedRoute = ({
    user,
    preferredUniversityId = '',
    preferredAreaId = '',
} = {}) => {
    const unlockedRoutes = Array.isArray(user?.unlocked_routes) ? user.unlocked_routes : [];
    const hasVipCatalog = userHasFullCatalogAccess(user);
    const primaryRoute = unlockedRoutes.find((r) => r.is_primary) || unlockedRoutes[0] || null;

    const isRouteAllowed = (uniId, areaId) => {
        if (!isValidCatalogPair(uniId, areaId)) return false;
        if (hasVipCatalog) return true;
        if (unlockedRoutes.length === 0) return true;
        return unlockedRoutes.some(
            (r) =>
                String(r.university_id || '').toLowerCase() === uniId &&
                String(r.area_id || '').toLowerCase() === areaId
        );
    };

    const prefUni = String(preferredUniversityId || '').trim().toLowerCase();
    const prefArea = String(preferredAreaId || '').trim().toLowerCase();
    if (prefUni && prefArea && isRouteAllowed(prefUni, prefArea)) {
        return { universityId: prefUni, areaId: prefArea };
    }

    const stored = readSelectedRouteForUser(user?.id);
    if (stored && isRouteAllowed(stored.universityId, stored.areaId)) {
        return stored;
    }

    if (primaryRoute && isValidCatalogPair(primaryRoute.university_id, primaryRoute.area_id)) {
        return {
            universityId: String(primaryRoute.university_id).toLowerCase(),
            areaId: String(primaryRoute.area_id).toLowerCase(),
        };
    }

    return { universityId: 'unam', areaId: 'area-1' };
};
