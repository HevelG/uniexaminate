import axios from 'axios';
import i18n from '../i18n';
import { getAppLanguage } from '../utils/language';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1',
    withCredentials: true, // Importante para Django CookieJWTAuthentication
    headers: {
        'Content-Type': 'application/json',
    },
});

const AUTH_REFRESH_EXCLUDED_PATHS = [
    '/auth/login/',
    '/auth/token/refresh/',
    '/auth/google/',
    '/auth/logout/',
    '/auth/verify-email/',
    '/auth/confirm-email/',
    '/auth/email/verify/',
];

const shouldSkipAuthRefresh = (url = '') =>
    AUTH_REFRESH_EXCLUDED_PATHS.some((path) => url.includes(path));

// Interceptor para añadir el Token de Acceso si está en localStorage (opcional si se usan solo cookies)
api.interceptors.request.use(
    (config) => {
        try {
            const token = localStorage.getItem('eu_access_token');
            if (token) {
                config.headers.Authorization = `Bearer ${token}`;
            }
        } catch {
            // Ignorar errores de acceso a localStorage (modo privado/restringido)
        }
        config.headers['Accept-Language'] = getAppLanguage(i18n);
        return config;
    },
    (error) => Promise.reject(error)
);

// Cola de peticiones concurrentes fallidas durante la renovación
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
    failedQueue.forEach((prom) => {
        if (error) {
            prom.reject(error);
        } else {
            prom.resolve(token);
        }
    });
    failedQueue = [];
};

// Interceptor para manejar errores comunes (401, 403) y renovar tokens
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const originalRequest = error.config;
        const requestUrl = originalRequest?.url || '';

        // Si el servidor retorna 401 (Unauthorized) y no hemos reintentado esta petición aún
        if (
            error.response?.status === 401 &&
            originalRequest &&
            !originalRequest._retry &&
            !shouldSkipAuthRefresh(requestUrl)
        ) {
            // Si ya se inició el refresco de token, encolar los demás requests concurrentes
            if (isRefreshing) {
                return new Promise((resolve, reject) => {
                    failedQueue.push({ resolve, reject });
                })
                    .then((token) => {
                        originalRequest.headers.Authorization = `Bearer ${token}`;
                        return api(originalRequest);
                    })
                    .catch((err) => Promise.reject(err));
            }

            originalRequest._retry = true;
            isRefreshing = true;

            let refreshToken = null;
            try {
                refreshToken = localStorage.getItem('eu_refresh_token');
            } catch {
                refreshToken = null;
            }

            try {
                // Hacemos el post de refresco usando una instancia aislada de axios
                const refreshPayload = refreshToken ? { refresh: refreshToken } : {};
                const refreshResponse = await axios.post(
                    `${api.defaults.baseURL}/auth/token/refresh/`,
                    refreshPayload,
                    { withCredentials: true }
                );

                const newAccessToken = refreshResponse?.data?.access;

                if (!newAccessToken) {
                    throw new Error('Refresh response did not include a new access token.');
                }

                try {
                    localStorage.setItem('eu_access_token', newAccessToken);
                    // Si el backend también devuelve un nuevo refresh token (por rotación), lo guardamos
                    if (refreshResponse.data?.refresh) {
                        localStorage.setItem('eu_refresh_token', refreshResponse.data.refresh);
                    }
                } catch {
                    // Ignorar errores de escritura en localStorage
                }

                // Actualizar cabecera de la petición original
                originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

                // Resolver todas las peticiones concurrentes encoladas con el nuevo token
                processQueue(null, newAccessToken);

                return api(originalRequest);
            } catch (refreshError) {
                processQueue(refreshError, null);

                // Si la sesión expiró por completo, limpiar almacenamiento y notificar a AuthContext sin recargar bruscamente
                console.error('[API] La renovación de sesión falló. Limpiando sesión...', refreshError);
                try {
                    localStorage.removeItem('eu_access_token');
                    localStorage.removeItem('eu_refresh_token');
                    localStorage.removeItem('eu_user');
                } catch {
                    // Ignorar errores de acceso a localStorage
                }

                window.dispatchEvent(new CustomEvent('eu:session-expired'));

                return Promise.reject(refreshError);
            } finally {
                isRefreshing = false;
            }
        }

        return Promise.reject(error);
    }
);

export default api;
