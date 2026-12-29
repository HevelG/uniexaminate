import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Document, Page, pdfjs } from 'react-pdf';
import axios from 'axios';
import { AlertTriangle, ChevronLeft, ChevronRight, Lock, RefreshCw } from 'lucide-react';
import ErrorBoundary from './ErrorBoundary';
import api from '../services/apiClient';
import { resolveProtectedGuideUrl } from '../services/paymentService';
import 'react-pdf/dist/Page/AnnotationLayer.css';

// Configurar el worker de PDF.js para Vite usando el empaquetador local y la versión legacy
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
    import.meta.url
).toString();

const DEFAULT_PAGE_RATIO = 1.294;
const PAGE_RENDER_MARGIN = 2;
const RESIZE_DEBOUNCE_MS = 120;

const setsEqual = (a, b) => {
    if (a.size !== b.size) return false;
    for (const item of a) {
        if (!b.has(item)) return false;
    }
    return true;
};

const CustomPDFViewer = ({ pdfUrl, initialPage = 1, onInternalGuideLink = null }) => {
    const [numPages, setNumPages] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageInput, setPageInput] = useState('');
    const [scale, setScale] = useState(1.0);
    const [containerWidth, setContainerWidth] = useState(null);
    const [pdfFileSource, setPdfFileSource] = useState(null);
    const [loadedUrl, setLoadedUrl] = useState('');
    const [isFetching, setIsFetching] = useState(false);
    const [errorState, setErrorState] = useState(null);
    const [reloadTick, setReloadTick] = useState(0);
    const [defaultPageRatio, setDefaultPageRatio] = useState(DEFAULT_PAGE_RATIO);
    const [pageRatios, setPageRatios] = useState({});
    const [renderedPages, setRenderedPages] = useState(() => new Set([1, 2, 3]));
    const [supportsIntersectionObserver] = useState(() => typeof IntersectionObserver !== 'undefined');

    const jumpInputId = useId();
    const containerRef = useRef(null);
    const scrollContainerRef = useRef(null);
    const pageSlotRefs = useRef({});
    const intersectingPagesRef = useRef(new Set([1]));
    const numPagesRef = useRef(null);
    const currentPageRef = useRef(1);
    const programmaticLockUntilRef = useRef(0);
    const lastAppliedInitialRef = useRef({ url: '', page: 1 });

    const protectedUrl = useMemo(() => resolveProtectedGuideUrl(pdfUrl), [pdfUrl]);

    useEffect(() => {
        numPagesRef.current = numPages;
    }, [numPages]);

    useEffect(() => {
        currentPageRef.current = currentPage;
    }, [currentPage]);

    // Medir ancho del contenedor con debounce de 120 ms para evitar re-rasterizaciones en cadena
    useEffect(() => {
        const element = containerRef.current;
        if (!element) return undefined;

        const computeWidth = () => {
            if (!containerRef.current) return null;
            return Math.max(280, Math.round(containerRef.current.clientWidth - 36));
        };

        const initial = computeWidth();
        if (initial !== null) {
            setContainerWidth(initial);
        }

        let resizeTimer = null;
        const scheduleWidthUpdate = () => {
            if (resizeTimer) clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                const nextWidth = computeWidth();
                if (nextWidth === null) return;
                setContainerWidth((prev) => (prev !== null && Math.abs(prev - nextWidth) < 2 ? prev : nextWidth));
            }, RESIZE_DEBOUNCE_MS);
        };

        let observer = null;
        if (typeof ResizeObserver !== 'undefined') {
            observer = new ResizeObserver(scheduleWidthUpdate);
            observer.observe(element);
        }
        window.addEventListener('resize', scheduleWidthUpdate);
        return () => {
            if (resizeTimer) clearTimeout(resizeTimer);
            window.removeEventListener('resize', scheduleWidthUpdate);
            if (observer) observer.disconnect();
        };
    }, []);

    // Descargar el binario con apiClient para aprovechar el refresh automático de JWT
    useEffect(() => {
        if (!protectedUrl) return undefined;

        const controller = new AbortController();
        let cancelled = false;

        Promise.resolve().then(() => {
            if (cancelled) return;
            setNumPages(null);
            setCurrentPage(1);
            setPageInput('');
            setPdfFileSource(null);
            setLoadedUrl('');
            setErrorState(null);
            setDefaultPageRatio(DEFAULT_PAGE_RATIO);
            setPageRatios({});
            setRenderedPages(new Set([1, 2, 3]));
            intersectingPagesRef.current = new Set([1]);
            pageSlotRefs.current = {};
            programmaticLockUntilRef.current = 0;
            lastAppliedInitialRef.current = { url: '', page: 1 };
            setIsFetching(true);
        });

        api.get(protectedUrl, {
            responseType: 'arraybuffer',
            signal: controller.signal,
        })
            .then((response) => {
                if (cancelled) return;
                const bytes = new Uint8Array(response.data).slice();
                setPdfFileSource({ data: bytes });
                setLoadedUrl(protectedUrl);
                setErrorState(null);
            })
            .catch((err) => {
                if (cancelled || axios.isCancel(err) || err?.name === 'CanceledError' || err?.name === 'AbortError') {
                    return;
                }
                const statusCode = err?.response?.status;
                if (statusCode === 401) {
                    setErrorState({
                        kind: '401',
                        message: 'Tu sesión expiró. Inicia sesión nuevamente para continuar visualizando esta guía.',
                    });
                } else if (statusCode === 403) {
                    setErrorState({
                        kind: '403',
                        message:
                            err?.response?.data?.detail ||
                            'Tu cuenta no tiene desbloqueado este plan de acceso. Actívalo para visualizar la guía completa.',
                    });
                } else if (statusCode === 404) {
                    setErrorState({
                        kind: 'not_found',
                        message: 'No encontramos el archivo de esta guía en este momento.',
                    });
                } else {
                    setErrorState({
                        kind: 'network',
                        message: 'No se pudo cargar el documento por un fallo de conexión. Intenta nuevamente.',
                    });
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setIsFetching(false);
                }
            });

        return () => {
            cancelled = true;
            controller.abort();
        };
    }, [protectedUrl, reloadTick]);

    const scrollToPage = useCallback((rawPage, behavior = 'smooth') => {
        const total = numPagesRef.current;
        if (!total) return;
        const parsed = Math.floor(Number(rawPage));
        const target = Math.max(1, Math.min(total, Number.isFinite(parsed) ? parsed : 1));

        programmaticLockUntilRef.current = Date.now() + (behavior === 'auto' ? 250 : 650);
        setCurrentPage(target);
        setRenderedPages((prev) => {
            const next = new Set(prev);
            const from = Math.max(1, target - PAGE_RENDER_MARGIN);
            const to = Math.min(total, target + PAGE_RENDER_MARGIN);
            for (let idx = from; idx <= to; idx += 1) {
                next.add(idx);
            }
            return setsEqual(prev, next) ? prev : next;
        });

        requestAnimationFrame(() => {
            const slot = pageSlotRefs.current[target];
            if (slot) {
                slot.scrollIntoView({ behavior, block: 'start' });
            }
        });
    }, []);

    const computeMostVisiblePage = useCallback(() => {
        if (Date.now() < programmaticLockUntilRef.current) return;
        const scrollEl = scrollContainerRef.current;
        const total = numPagesRef.current;
        if (!scrollEl || !total) return;

        const containerRect = scrollEl.getBoundingClientRect();
        if (containerRect.height <= 0) return;

        let candidatePages = [];
        if (supportsIntersectionObserver && intersectingPagesRef.current.size > 0) {
            candidatePages = Array.from(intersectingPagesRef.current).sort((a, b) => a - b);
        } else {
            for (let p = 1; p <= total; p += 1) {
                candidatePages.push(p);
            }
        }

        let bestPage = null;
        let bestVisibleHeight = 0;

        for (const pageNum of candidatePages) {
            const slot = pageSlotRefs.current[pageNum];
            if (!slot) continue;
            const rect = slot.getBoundingClientRect();
            const visibleHeight = Math.max(
                0,
                Math.min(rect.bottom, containerRect.bottom) - Math.max(rect.top, containerRect.top)
            );
            if (visibleHeight > bestVisibleHeight + 1) {
                bestVisibleHeight = visibleHeight;
                bestPage = pageNum;
            }
        }

        if (bestPage !== null && bestPage !== currentPageRef.current) {
            setCurrentPage(bestPage);
        }
    }, [supportsIntersectionObserver]);

    // Posicionar en initialPage cuando carga el documento o cambia initialPage para el mismo PDF
    useEffect(() => {
        if (!numPages || !loadedUrl) return undefined;
        const safeTarget = Math.max(1, Math.min(numPages, Math.floor(Number(initialPage) || 1)));
        const prevApplied = lastAppliedInitialRef.current;

        if (prevApplied.url !== loadedUrl) {
            lastAppliedInitialRef.current = { url: loadedUrl, page: safeTarget };
            if (safeTarget > 1) {
                const slot = pageSlotRefs.current[safeTarget];
                if (slot) {
                    slot.scrollIntoView({ behavior: 'auto', block: 'start' });
                }
            }
            return undefined;
        }

        if (prevApplied.page !== safeTarget) {
            lastAppliedInitialRef.current = { url: loadedUrl, page: safeTarget };
            const rafId = requestAnimationFrame(() => {
                scrollToPage(safeTarget, 'smooth');
            });
            return () => cancelAnimationFrame(rafId);
        }

        return undefined;
    }, [numPages, loadedUrl, initialPage, scrollToPage]);

    // Virtualización de páginas con IntersectionObserver (visibles + margen de 2 páginas) y página más visible
    useEffect(() => {
        const scrollEl = scrollContainerRef.current;
        if (!scrollEl || !numPages) return undefined;

        let scrollRafId = null;
        const scheduleVisiblePageUpdate = () => {
            if (scrollRafId !== null) return;
            scrollRafId = requestAnimationFrame(() => {
                scrollRafId = null;
                computeMostVisiblePage();
            });
        };

        const clearProgrammaticLock = () => {
            programmaticLockUntilRef.current = 0;
        };

        scrollEl.addEventListener('scroll', scheduleVisiblePageUpdate, { passive: true });
        scrollEl.addEventListener('wheel', clearProgrammaticLock, { passive: true });
        scrollEl.addEventListener('touchstart', clearProgrammaticLock, { passive: true });
        scrollEl.addEventListener('pointerdown', clearProgrammaticLock, { passive: true });

        let observer = null;
        if (supportsIntersectionObserver) {
            observer = new IntersectionObserver(
                (entries) => {
                    entries.forEach((entry) => {
                        const pageNum = Number(entry.target.dataset.pageNumber);
                        if (!pageNum) return;
                        if (entry.isIntersecting) {
                            intersectingPagesRef.current.add(pageNum);
                        } else {
                            intersectingPagesRef.current.delete(pageNum);
                        }
                    });

                    const activePages = Array.from(intersectingPagesRef.current).sort((a, b) => a - b);
                    if (activePages.length === 0) return;

                    const nextRendered = new Set();
                    activePages.forEach((p) => {
                        const from = Math.max(1, p - PAGE_RENDER_MARGIN);
                        const to = Math.min(numPages, p + PAGE_RENDER_MARGIN);
                        for (let idx = from; idx <= to; idx += 1) {
                            nextRendered.add(idx);
                        }
                    });

                    setRenderedPages((prev) => (setsEqual(prev, nextRendered) ? prev : nextRendered));
                    computeMostVisiblePage();
                },
                {
                    root: scrollEl,
                    rootMargin: '350px 0px',
                    threshold: [0, 0.05],
                }
            );

            for (let p = 1; p <= numPages; p += 1) {
                const slot = pageSlotRefs.current[p];
                if (slot) observer.observe(slot);
            }
        }

        return () => {
            if (scrollRafId !== null) cancelAnimationFrame(scrollRafId);
            scrollEl.removeEventListener('scroll', scheduleVisiblePageUpdate);
            scrollEl.removeEventListener('wheel', clearProgrammaticLock);
            scrollEl.removeEventListener('touchstart', clearProgrammaticLock);
            scrollEl.removeEventListener('pointerdown', clearProgrammaticLock);
            if (observer) observer.disconnect();
        };
    }, [numPages, supportsIntersectionObserver, computeMostVisiblePage]);

    const handleDocumentItemClick = useCallback(
        ({ pageNumber, pageIndex }) => {
            const target = pageNumber || (typeof pageIndex === 'number' ? pageIndex + 1 : null);
            if (target) {
                scrollToPage(target);
            }
        },
        [scrollToPage]
    );

    const handleAnnotationClickCapture = useCallback(
        (event) => {
            if (!onInternalGuideLink) return;
            const anchor = event.target?.closest?.('a[href]');
            if (!anchor) return;
            const href = anchor.getAttribute('href') || '';
            if (
                href.startsWith('https://guias.uniexaminate.mx/') ||
                href.startsWith('http://guias.uniexaminate.mx/') ||
                href.startsWith('/guias/')
            ) {
                event.preventDefault();
                event.stopPropagation();
                const stripped = href.replace(/^https?:\/\/guias\.uniexaminate\.mx/i, '');
                const normalized = stripped.startsWith('/guias/')
                    ? stripped
                    : `/guias/${stripped.replace(/^\/+/, '')}`;
                onInternalGuideLink(normalized);
            }
        },
        [onInternalGuideLink]
    );

    const onDocumentLoadSuccess = ({ numPages: loadedPages }) => {
        const safeInitial = Math.max(1, Math.min(loadedPages, Math.floor(Number(initialPage) || 1)));
        if (safeInitial > 1) {
            programmaticLockUntilRef.current = Date.now() + 500;
            setCurrentPage(safeInitial);
            const initialSet = new Set();
            const from = Math.max(1, safeInitial - PAGE_RENDER_MARGIN);
            const to = Math.min(loadedPages, safeInitial + PAGE_RENDER_MARGIN);
            for (let idx = from; idx <= to; idx += 1) {
                initialSet.add(idx);
            }
            setRenderedPages(initialSet);
        }
        setPageInput('');
        setNumPages(loadedPages);
        setErrorState(null);
    };

    const handlePageJumpSubmit = (e) => {
        e.preventDefault();
        if (!numPages) return;
        const parsed = Number.parseInt(pageInput, 10);
        if (!Number.isFinite(parsed)) {
            setPageInput('');
            return;
        }
        const clamped = Math.max(1, Math.min(numPages, parsed));
        scrollToPage(clamped, 'smooth');
        setPageInput('');
    };

    const onDocumentLoadError = (err) => {
        const msg = String(err?.message || '');
        if (msg.includes('401')) {
            setErrorState({
                kind: '401',
                message: 'Tu sesión expiró. Inicia sesión nuevamente para continuar visualizando esta guía.',
            });
        } else if (msg.includes('403')) {
            setErrorState({
                kind: '403',
                message: 'Tu cuenta no tiene desbloqueado este plan de acceso. Actívalo para visualizar la guía.',
            });
        } else {
            setErrorState({
                kind: 'network',
                message: 'No se pudo procesar el documento dentro del visor protegido.',
            });
        }
    };

    const handlePageLoadSuccess = useCallback(
        (pageNumber, page) => {
            if (!page?.originalWidth || !page?.originalHeight) return;
            const ratio = page.originalHeight / page.originalWidth;
            if (!Number.isFinite(ratio) || ratio <= 0) return;
            if (pageNumber === 1 && Math.abs(ratio - defaultPageRatio) > 0.01) {
                setDefaultPageRatio(ratio);
            } else if (Math.abs(ratio - defaultPageRatio) > 0.02) {
                setPageRatios((prev) => {
                    if (prev[pageNumber] && Math.abs(prev[pageNumber] - ratio) < 0.005) return prev;
                    return { ...prev, [pageNumber]: ratio };
                });
            }
        },
        [defaultPageRatio]
    );

    const handleRetry = () => {
        setReloadTick((prev) => prev + 1);
    };

    const handleOpenLogin = () => {
        const loginTrigger = document.getElementById('login-trigger');
        if (loginTrigger) loginTrigger.click();
    };

    const zoomIn = () => setScale((prev) => Math.min(prev + 0.2, 2.6));
    const zoomOut = () => setScale((prev) => Math.max(prev - 0.2, 0.6));
    const resetZoom = () => setScale(1.0);

    const pixelRatio = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    const targetPageWidth = containerWidth ? Math.round(containerWidth * scale) : Math.round(640 * scale);
    const activeError = !protectedUrl
        ? {
              kind: 'not_found',
              message: 'No se especificó una guía válida para visualizar.',
          }
        : errorState;
    const effectiveIsFetching = Boolean(protectedUrl && !activeError && (isFetching || loadedUrl !== protectedUrl));

    return (
        <div
            ref={containerRef}
            onContextMenu={(e) => e.preventDefault()}
            className="flex flex-col items-center w-full h-full min-h-0 bg-[#EAEBEB] dark:bg-[#0e1116] text-neutral-900 dark:text-neutral-100 overflow-hidden rounded-xl relative select-none"
        >
            {/* Barra de herramientas del visor en línea */}
            <div className="w-full bg-[#F8F8F8] dark:bg-[#161b22] border-b border-black/15 dark:border-white/15 flex items-center justify-between px-4 py-2 text-neutral-900 dark:text-neutral-100 z-10 shadow-sm flex-wrap gap-2 shrink-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                        type="button"
                        onClick={zoomOut}
                        className="p-1.5 rounded-full text-neutral-800 dark:text-neutral-100 hover:bg-neutral-200 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sph-accent)] transition-colors"
                        title="Alejar"
                        aria-label="Alejar"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <path d="M20 12H4" />
                        </svg>
                    </button>

                    <button
                        type="button"
                        onClick={resetZoom}
                        className="text-xs sm:text-sm font-semibold px-2.5 py-0.5 rounded-md bg-[#E1E2E2] dark:bg-white/10 border border-black/15 dark:border-white/15 text-neutral-900 dark:text-neutral-100 hover:bg-neutral-300/70 dark:hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sph-accent)] transition-colors tabular-nums"
                        title="Restablecer zoom a 100%"
                    >
                        {Math.round(scale * 100)}%
                    </button>

                    <button
                        type="button"
                        onClick={zoomIn}
                        className="p-1.5 rounded-full text-neutral-800 dark:text-neutral-100 hover:bg-neutral-200 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sph-accent)] transition-colors"
                        title="Acercar"
                        aria-label="Acercar"
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <path d="M12 4v16M4 12h16" />
                        </svg>
                    </button>

                    {numPages ? (
                        <div className="flex items-center gap-1.5 border-l border-black/15 dark:border-white/15 pl-3 ml-1 flex-wrap">
                            <button
                                type="button"
                                onClick={() => scrollToPage(currentPage - 1)}
                                disabled={currentPage <= 1}
                                className="p-1 rounded text-neutral-800 dark:text-neutral-100 hover:bg-neutral-200 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sph-accent)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                title="Página anterior"
                                aria-label="Página anterior"
                            >
                                <ChevronLeft size={16} />
                            </button>
                            <span className="text-xs text-neutral-800 dark:text-neutral-200 font-semibold px-1 tabular-nums">
                                Pág. {currentPage} / {numPages}
                            </span>
                            <button
                                type="button"
                                onClick={() => scrollToPage(currentPage + 1)}
                                disabled={currentPage >= numPages}
                                className="p-1 rounded text-neutral-800 dark:text-neutral-100 hover:bg-neutral-200 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sph-accent)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                title="Página siguiente"
                                aria-label="Página siguiente"
                            >
                                <ChevronRight size={16} />
                            </button>
                            <form onSubmit={handlePageJumpSubmit} className="flex items-center gap-1 ml-1">
                                <label
                                    htmlFor={jumpInputId}
                                    className="text-[11px] font-medium text-neutral-700 dark:text-neutral-300 hidden sm:inline"
                                >
                                    Ir a pág.
                                </label>
                                <input
                                    id={jumpInputId}
                                    type="number"
                                    min={1}
                                    max={numPages}
                                    inputMode="numeric"
                                    value={pageInput}
                                    onChange={(e) => setPageInput(e.target.value)}
                                    placeholder={String(currentPage)}
                                    aria-label={`Ir a página (1 a ${numPages})`}
                                    className="w-14 px-1.5 py-0.5 text-xs text-center text-neutral-900 dark:text-white bg-white dark:bg-[#11161c] border border-black/20 dark:border-white/20 rounded placeholder:text-neutral-500 dark:placeholder:text-neutral-400 focus:outline-none focus:border-[var(--sph-accent)] tabular-nums"
                                />
                                <button
                                    type="submit"
                                    className="px-2.5 py-0.5 text-[11px] font-semibold rounded bg-[var(--sph-button-bg)] hover:bg-[var(--sph-button-hover-bg)] text-white transition-colors"
                                    title="Ir a la página indicada"
                                >
                                    Ir
                                </button>
                            </form>
                        </div>
                    ) : (
                        <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300 border-l border-black/15 dark:border-white/15 pl-3 ml-1">
                            {effectiveIsFetching ? 'Descargando guía...' : activeError ? 'Sin vista previa' : 'Cargando...'}
                        </span>
                    )}
                </div>

                <div
                    className="flex items-center gap-1.5 text-[10.5px] font-semibold border px-2.5 py-0.5 rounded-full"
                    style={{
                        backgroundColor: 'var(--sph-pill-bg)',
                        borderColor: 'var(--sph-pill-border)',
                        color: 'var(--sph-primary)',
                    }}
                >
                    <Lock size={11} style={{ color: 'var(--sph-primary)' }} />
                    <span>Lectura exclusiva en plataforma</span>
                </div>
            </div>

            {/* Contenedor con scroll interno */}
            <div
                ref={scrollContainerRef}
                className="flex-1 min-h-0 w-full overflow-auto bg-[#E1E2E2] dark:bg-[#0e1116] p-4 relative"
                style={{ WebkitOverflowScrolling: 'touch' }}
            >
                {effectiveIsFetching ? (
                    <div className="flex flex-col items-center justify-center text-neutral-700 dark:text-neutral-200 mt-20">
                        <div
                            className="animate-spin rounded-full h-8 w-8 border-2 border-black/15 dark:border-white/15 mb-4"
                            style={{ borderTopColor: 'var(--sph-primary)' }}
                        ></div>
                        <p className="font-semibold tracking-wider text-sm uppercase">Cargando guía protegida...</p>
                    </div>
                ) : activeError ? (
                    <div className="mx-auto mt-16 p-6 bg-[#F8F8F8] dark:bg-[#161b22] border border-red-300 dark:border-red-400/40 rounded-2xl text-center shadow-xl max-w-md text-neutral-900 dark:text-neutral-100 flex flex-col items-center gap-4">
                        <AlertTriangle size={28} className="text-amber-700 dark:text-amber-400" />
                        <p className="font-semibold text-sm leading-relaxed m-0">{activeError.message}</p>
                        <div className="flex flex-wrap items-center justify-center gap-2">
                            {activeError.kind === '403' && (
                                <Link to="/precios" className="button">
                                    Ver Planes de Acceso
                                </Link>
                            )}
                            {activeError.kind === '401' && (
                                <button type="button" className="button" onClick={handleOpenLogin}>
                                    Iniciar sesión
                                </button>
                            )}
                            {(activeError.kind === 'network' || activeError.kind === 'not_found' || activeError.kind === '401') && (
                                <button type="button" className="button button--ghost" onClick={handleRetry}>
                                    <RefreshCw size={14} />
                                    <span>Reintentar</span>
                                </button>
                            )}
                        </div>
                    </div>
                ) : (
                    <ErrorBoundary key={`${protectedUrl}_${reloadTick}`}>
                        <div className="w-fit mx-auto flex flex-col items-center" onClickCapture={handleAnnotationClickCapture}>
                            <Document
                                file={pdfFileSource}
                                onLoadSuccess={onDocumentLoadSuccess}
                                onLoadError={onDocumentLoadError}
                                onItemClick={handleDocumentItemClick}
                                externalLinkTarget="_blank"
                                externalLinkRel="noopener noreferrer nofollow"
                                loading={
                                    <div className="flex flex-col items-center justify-center text-neutral-700 dark:text-neutral-200 mt-20">
                                        <div
                                            className="animate-spin rounded-full h-8 w-8 border-2 border-black/15 dark:border-white/15 mb-4"
                                            style={{ borderTopColor: 'var(--sph-primary)' }}
                                        ></div>
                                        <p className="font-semibold tracking-wider text-sm uppercase">Preparando páginas...</p>
                                    </div>
                                }
                                error={
                                    <div className="text-red-900 dark:text-red-100 mt-20 p-6 bg-red-50 dark:bg-red-950/60 border border-red-300 dark:border-red-500/40 rounded-2xl text-center shadow-lg max-w-md flex flex-col items-center gap-3">
                                        <p className="font-bold m-0">
                                            {activeError?.message || 'No se pudo visualizar la guía dentro de tu sesión.'}
                                        </p>
                                        <button type="button" className="button button--ghost" onClick={handleRetry}>
                                            <RefreshCw size={14} />
                                            <span>Reintentar</span>
                                        </button>
                                    </div>
                                }
                            >
                                {numPages &&
                                    Array.from({ length: numPages }, (_, index) => {
                                        const pageNumber = index + 1;
                                        const ratio = pageRatios[pageNumber] || defaultPageRatio;
                                        const placeholderHeight = Math.max(200, Math.round(targetPageWidth * ratio));
                                        const shouldRender = !supportsIntersectionObserver || renderedPages.has(pageNumber);

                                        return (
                                            <div
                                                key={`page_${pageNumber}`}
                                                data-page-number={pageNumber}
                                                ref={(el) => {
                                                    if (el) {
                                                        pageSlotRefs.current[pageNumber] = el;
                                                    } else {
                                                        delete pageSlotRefs.current[pageNumber];
                                                    }
                                                }}
                                                className={`mb-4 shadow-xl flex items-center justify-center rounded-sm ${
                                                    shouldRender
                                                        ? 'bg-white ring-1 ring-black/15 dark:ring-white/10'
                                                        : 'bg-white/75 dark:bg-white/[0.08] border border-black/15 dark:border-white/15'
                                                }`}
                                                style={{
                                                    width: `${targetPageWidth}px`,
                                                    minHeight: `${placeholderHeight}px`,
                                                }}
                                            >
                                                {shouldRender ? (
                                                    <Page
                                                        pageNumber={pageNumber}
                                                        width={targetPageWidth}
                                                        devicePixelRatio={pixelRatio}
                                                        renderTextLayer={false}
                                                        renderAnnotationLayer={true}
                                                        onLoadSuccess={(page) => handlePageLoadSuccess(pageNumber, page)}
                                                        loading={
                                                            <div
                                                                className="flex items-center justify-center text-neutral-600 text-xs font-medium"
                                                                style={{ width: `${targetPageWidth}px`, height: `${placeholderHeight}px` }}
                                                            >
                                                                Cargando página {pageNumber}...
                                                            </div>
                                                        }
                                                    />
                                                ) : (
                                                    <span className="text-xs text-neutral-700 dark:text-neutral-300 font-medium">
                                                        Página {pageNumber}
                                                    </span>
                                                )}
                                            </div>
                                        );
                                    })}
                            </Document>
                        </div>
                    </ErrorBoundary>
                )}
            </div>
        </div>
    );
};

export default CustomPDFViewer;
