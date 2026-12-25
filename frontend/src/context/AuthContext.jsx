import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/apiClient';

const AuthContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

const safeGetStorage = (key) => {
    try {
        return localStorage.getItem(key);
    } catch (error) {
        console.warn(`[Auth] Error reading "${key}" from localStorage:`, error);
        return null;
    }
};

const safeSetStorage = (key, value) => {
    try {
        localStorage.setItem(key, value);
    } catch (error) {
        console.warn(`[Auth] Error writing "${key}" to localStorage:`, error);
    }
};

const safeRemoveStorage = (key) => {
    try {
        localStorage.removeItem(key);
    } catch (error) {
        console.warn(`[Auth] Error removing "${key}" from localStorage:`, error);
    }
};

// Normalize API user data: map profile_image_url → profile_image and phone_number ↔ phone for frontend components
// MAINTENANCE NOTE: The full_name fallback handles situations where external OAuth (like Google) 
// or traditional login returns fragmented name fields. 
const normalizeUser = (userData) => {
    if (!userData) return userData;
    const normalized = { ...userData };

    // Filter out ui-avatars if they come from the backend
    if (normalized.profile_image_url && normalized.profile_image_url.includes('ui-avatars.com')) {
        normalized.profile_image = null;
    } else if (normalized.profile_image_url) {
        normalized.profile_image = normalized.profile_image_url;
    }

    if (normalized.first_name !== undefined || normalized.last_name !== undefined) {
        const computedFullName = `${normalized.first_name || ''} ${normalized.last_name || ''}`.trim();
        if (computedFullName || !normalized.full_name) {
            normalized.full_name = computedFullName;
        }
    }

    const resolvedPhone = normalized.phone_number ?? normalized.phone ?? '';
    normalized.phone = resolvedPhone;
    normalized.phone_number = resolvedPhone;

    return normalized;
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    const clearLocalSession = React.useCallback(() => {
        setUser(null);
        setIsAuthenticated(false);
        safeRemoveStorage('eu_user');
        safeRemoveStorage('eu_access_token');
        safeRemoveStorage('eu_refresh_token');
    }, []);

    useEffect(() => {
        const handleSessionExpired = () => {
            clearLocalSession();
        };
        window.addEventListener('eu:session-expired', handleSessionExpired);
        return () => {
            window.removeEventListener('eu:session-expired', handleSessionExpired);
        };
    }, [clearLocalSession]);

    const logout = React.useCallback(async () => {
        try {
            await api.post('/auth/logout/');
        } catch (error) {
            console.error('[Auth] Backend logout error:', error);
        }

        // MAINTENANCE NOTE (JWT CLEARING):
        // Upon logout, all local traces of the session (user, access token, refresh token)
        // MUST be purged from localStorage to ensure the UI correctly reflects the unauthenticated state
        // and to prevent leaked credentials.
        clearLocalSession();
    }, [clearLocalSession]);

    useEffect(() => {
        const verifySession = async () => {
            // MAINTENANCE NOTE (JWT HANDLING):
            // We check for 'eu_access_token' in localStorage to synchronously verify if the user
            // might be logged in. The actual validation happens in the backend via /auth/me/.
            // Tokens are stored manually in localStorage to be injected by interceptors in apiClient.js,
            // while cookies may ALSO be set by the backend for double security (Dual-Mode).
            const hasAccessToken = safeGetStorage('eu_access_token');
            if (hasAccessToken) {
                try {
                    const response = await api.get('/auth/me/');
                    const fullUser = normalizeUser(response.data);
                    setUser(fullUser);
                    setIsAuthenticated(true);
                    safeSetStorage('eu_user', JSON.stringify(fullUser));
                } catch (error) {
                    console.error('[Auth] Session verification failed:', error);
                    await logout();
                }
            }
            setIsLoading(false);
        };

        verifySession();
    }, [logout]);

    const login = React.useCallback(async (email, password) => {
        try {
            const response = await api.post('/auth/login/', { email, password });
            const data = response.data;

            // MAINTENANCE NOTE (JWT HANDLING): Dual-Mode Architecture
            // The backend is expected to return JWT tokens (access and refresh) in the JSON body.
            // These are stored in localStorage and used by API interceptors (e.g., Bearer auth headers).
            // Concurrently, the backend might set HttpOnly cookies. We manually store these for the frontend JS.
            if (data.access) safeSetStorage('eu_access_token', data.access);
            if (data.refresh) safeSetStorage('eu_refresh_token', data.refresh);

            // Fetch full user profile after login
            const userResponse = await api.get('/auth/me/');
            const fullUser = normalizeUser(userResponse.data);

            setUser(fullUser);
            setIsAuthenticated(true);
            safeSetStorage('eu_user', JSON.stringify(fullUser));

            return fullUser;
        } catch (error) {
            console.error('[Auth] Login error:', error);
            if (!error.response) {
                throw new Error('No se pudo conectar con el servidor. Verifica que el backend esté activo.');
            }
            throw new Error(error.response?.data?.detail || 'Correo o contraseña incorrectos.');
        }
    }, []);

    const loginWithGoogle = React.useCallback(async (credential, options = {}) => {
        try {
            const payload = {
                credential,
                accept_terms: Boolean(options?.acceptTerms),
            };
            const response = await api.post('/auth/google/', payload);
            const data = response.data;

            // Normalize user data to ensure profile_image and phone exist
            const normalizedUser = normalizeUser(data.user || data);

            setUser(normalizedUser);
            setIsAuthenticated(true);
            safeSetStorage('eu_user', JSON.stringify(normalizedUser));

            if (data.access) safeSetStorage('eu_access_token', data.access);
            if (data.refresh) safeSetStorage('eu_refresh_token', data.refresh);

            return normalizedUser;
        } catch (error) {
            console.error('[Auth] loginWithGoogle error:', error);
            const errorMessage =
                error.response?.data?.detail ||
                error.response?.data?.message ||
                'Error al iniciar sesión con Google.';
            const wrapped = new Error(errorMessage);
            wrapped.code = error.response?.data?.code || '';
            throw wrapped;
        }
    }, []);

    const updateUser = React.useCallback((newData) => {
        if (!newData) return user;
        const merged = { ...(user || {}), ...newData };
        if ('phone_number' in newData && !('phone' in newData)) {
            merged.phone = newData.phone_number ?? '';
        } else if ('phone' in newData && !('phone_number' in newData)) {
            merged.phone_number = newData.phone ?? '';
        }
        if (('first_name' in newData || 'last_name' in newData) && !('full_name' in newData)) {
            merged.full_name = `${merged.first_name || ''} ${merged.last_name || ''}`.trim();
        }
        if ('profile_image_url' in newData && !('profile_image' in newData)) {
            merged.profile_image = newData.profile_image_url;
        } else if ('profile_image' in newData && !('profile_image_url' in newData)) {
            merged.profile_image_url = newData.profile_image;
        }

        const updatedUser = normalizeUser(merged);
        setUser(updatedUser);
        safeSetStorage('eu_user', JSON.stringify(updatedUser));
        return updatedUser;
    }, [user]);

    const refreshUser = React.useCallback(async () => {
        const response = await api.get('/auth/me/');
        const fullUser = normalizeUser(response.data);
        setUser(fullUser);
        setIsAuthenticated(true);
        safeSetStorage('eu_user', JSON.stringify(fullUser));
        return fullUser;
    }, []);

    const establishSessionFromTokens = React.useCallback(async ({ access, refresh, user: rawUser } = {}) => {
        if (!access) {
            throw new Error('Missing access token for session initialization');
        }
        safeSetStorage('eu_access_token', access);
        if (refresh) {
            safeSetStorage('eu_refresh_token', refresh);
        }
        if (rawUser) {
            const fullUser = normalizeUser(rawUser);
            setUser(fullUser);
            setIsAuthenticated(true);
            safeSetStorage('eu_user', JSON.stringify(fullUser));
            return fullUser;
        }
        return refreshUser();
    }, [refreshUser]);

    const value = React.useMemo(() => ({
        user,
        isAuthenticated,
        isLoading,
        login,
        loginWithGoogle,
        logout,
        updateUser,
        refreshUser,
        establishSessionFromTokens
    }), [user, isAuthenticated, isLoading, login, loginWithGoogle, logout, updateUser, refreshUser, establishSessionFromTokens]);

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};
