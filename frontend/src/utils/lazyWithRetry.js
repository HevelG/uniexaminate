import { lazy } from 'react';

const RETRY_GUARD_PREFIX = 'eu:lazy-reload:';
const RETRY_COOLDOWN_MS = 15000;

const isChunkLoadFailure = (error) => {
    const message = String(error?.message || error || '').toLowerCase();
    return (
        message.includes('failed to fetch dynamically imported module') ||
        message.includes('importing a module script failed') ||
        message.includes('outdated optimize dep') ||
        message.includes('loading chunk') ||
        message.includes('error loading dynamically imported module')
    );
};

/**
 * Wraps React.lazy with one in-place retry and a guarded reload if a stale dev/deploy chunk URL fails to fetch.
 */
export const lazyWithRetry = (importer, chunkKey = 'default') =>
    lazy(async () => {
        try {
            return await importer();
        } catch (firstError) {
            if (!isChunkLoadFailure(firstError)) {
                throw firstError;
            }
            try {
                await new Promise((resolve) => window.setTimeout(resolve, 250));
                return await importer();
            } catch (retryError) {
                if (typeof window !== 'undefined' && isChunkLoadFailure(retryError)) {
                    const storageKey = `${RETRY_GUARD_PREFIX}${chunkKey}`;
                    try {
                        const lastReloadTs = Number(window.sessionStorage.getItem(storageKey) || '0');
                        const now = Date.now();
                        if (!lastReloadTs || now - lastReloadTs > RETRY_COOLDOWN_MS) {
                            window.sessionStorage.setItem(storageKey, String(now));
                            window.location.reload();
                            return new Promise(() => {});
                        }
                    } catch {
                        // Fall through to ErrorBoundary if sessionStorage is unavailable
                    }
                }
                throw retryError;
            }
        }
    });

export default lazyWithRetry;
