import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import api from '../services/apiClient';

const ExamMediaCacheContext = createContext(null);

/**
 * Caches authenticated object URLs for the lifetime of one exam session modal and revokes them on unmount.
 */
export const ExamMediaProvider = ({ sessionKey, children }) => {
    const [urlCache, setUrlCache] = useState(() => ({}));
    const inflightRef = useRef(new Map());
    const urlMapRef = useRef({});

    useEffect(() => {
        urlMapRef.current = urlCache;
    }, [urlCache]);

    useEffect(() => {
        const inflightMap = inflightRef.current;
        return () => {
            Object.values(urlMapRef.current).forEach((objectUrl) => {
                try {
                    URL.revokeObjectURL(objectUrl);
                } catch {
                    // Ignore already-revoked object URLs
                }
            });
            urlMapRef.current = {};
            inflightMap.clear();
        };
    }, [sessionKey]);

    const loadAssetUrl = useCallback(async (assetUrl) => {
        if (!assetUrl) return '';
        if (urlMapRef.current[assetUrl]) {
            return urlMapRef.current[assetUrl];
        }
        if (inflightRef.current.has(assetUrl)) {
            return inflightRef.current.get(assetUrl);
        }

        const promise = api
            .get(assetUrl, { responseType: 'blob' })
            .then((response) => {
                const objectUrl = URL.createObjectURL(response.data);
                urlMapRef.current = { ...urlMapRef.current, [assetUrl]: objectUrl };
                setUrlCache((prev) => (prev[assetUrl] ? prev : { ...prev, [assetUrl]: objectUrl }));
                return objectUrl;
            })
            .finally(() => {
                inflightRef.current.delete(assetUrl);
            });

        inflightRef.current.set(assetUrl, promise);
        return promise;
    }, []);

    const contextValue = useMemo(
        () => ({
            urlCache,
            loadAssetUrl,
        }),
        [urlCache, loadAssetUrl]
    );

    return <ExamMediaCacheContext.Provider value={contextValue}>{children}</ExamMediaCacheContext.Provider>;
};

const PrivateExamImage = ({
    src,
    alt = 'Ilustración del reactivo',
    variant = 'stem',
    className = '',
}) => {
    const cacheCtx = useContext(ExamMediaCacheContext);
    const cachedBlobUrl = src ? cacheCtx?.urlCache?.[src] || '' : '';
    const [fetchState, setFetchState] = useState({ src: '', url: '', error: false });

    const activeUrl = cachedBlobUrl || (fetchState.src === src ? fetchState.url : '');
    const hasError = !cachedBlobUrl && fetchState.src === src && fetchState.error;

    useEffect(() => {
        if (!src || cachedBlobUrl) return undefined;

        let cancelled = false;
        const loader = cacheCtx?.loadAssetUrl
            ? cacheCtx.loadAssetUrl(src)
            : api.get(src, { responseType: 'blob' }).then((res) => URL.createObjectURL(res.data));

        loader
            .then((resolved) => {
                if (!cancelled) {
                    setFetchState({ src, url: resolved, error: false });
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setFetchState({ src, url: '', error: true });
                }
            });

        return () => {
            cancelled = true;
        };
    }, [src, cachedBlobUrl, cacheCtx]);

    if (!src) return null;

    if (hasError) {
        return (
            <div className={`exam-player__media-fallback is-${variant} ${className}`}>
                <ImageOff size={15} />
                <span>No se pudo cargar la imagen del reactivo.</span>
            </div>
        );
    }

    if (!activeUrl) {
        return (
            <div
                className={`exam-player__media-skeleton is-${variant} ${className}`}
                aria-busy="true"
                aria-label="Cargando imagen"
            />
        );
    }

    return (
        <div className={`exam-player__media-frame is-${variant} ${className}`}>
            <img src={activeUrl} alt={alt} className="exam-player__media-img" loading="lazy" />
        </div>
    );
};

export default PrivateExamImage;
