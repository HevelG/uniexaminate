/**
 * Standardizes the construction of profile image URLs.
 * Handles absolute URLs, local frontend /Images/ paths, and backend /media/ paths.
 *
 * @param {string} profileImage - The profile image path or URL from the user object.
 * @returns {string} The complete URL for the profile image.
 */
const resolveBackendOrigin = () => {
    const rawApiBase =
        typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
            ? String(import.meta.env.VITE_API_BASE_URL).trim()
            : 'http://localhost:8000/api/v1';

    if (!rawApiBase) return '';

    const normalizedBase = rawApiBase.replace(/\/+$/, '').replace(/\/api(?:\/v\d+)?$/, '');
    return normalizedBase.replace(/\/+$/, '');
};

export const getProfileImageUrl = (profileImage) => {
    if (!profileImage || typeof profileImage !== 'string' || profileImage.includes('ui-avatars.com')) {
        return '/Images/Perfil_MasGris.png';
    }

    const trimmed = profileImage.trim();
    if (!trimmed) {
        return '/Images/Perfil_MasGris.png';
    }

    if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
        return trimmed;
    }

    if (trimmed.startsWith('/Images/') || trimmed.startsWith('Images/')) {
        return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    }

    const backendOrigin = resolveBackendOrigin();
    const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;

    return `${backendOrigin}${normalizedPath}`;
};
