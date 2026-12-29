import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
    Activity,
    BookOpen,
    ChevronDown,
    Clock,
    FileText,
    Lock,
    Target,
} from 'lucide-react';
import RouteSelectorCard from '../components/RouteSelectorCard';
import SimulatorSuiteHeader from '../components/SimulatorSuiteHeader';
import lazyWithRetry from '../utils/lazyWithRetry';

const CustomExamModal = lazyWithRetry(() => import('../components/CustomExamModal'), 'custom-exam-modal');
const ExamPlayerModal = lazyWithRetry(() => import('../components/ExamPlayerModal'), 'exam-player-modal');
const GuidePdfModal = lazyWithRetry(() => import('../components/GuidePdfModal'), 'guide-pdf-modal');
import {
    buildExaniExamAllocations,
    EXANI2_SPECIFIC_MODULES,
    getAreaResources,
    getGuideCatalogForUniversity,
    getGuideSubjectTopics,
    getSubjectGuideResource,
    GUIDE_UNIVERSITIES,
    knowledgeAreas,
    mapBaseAreaToGuideAreaId,
} from '../data/knowledgeAreas';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
    generateExamSession,
    logStudyActivity,
    recordExamAttempt,
} from '../services/examDashboardService';
import {
    hasRouteAccess,
    resolveRouteDisplayLabel,
    userHasFullCatalogAccess,
} from '../services/paymentService';
import {
    ACTIVE_ROUTE_CHANGED_EVENT,
    getSelectedRouteStorageKey,
    readSelectedRouteForUser,
    resolveEffectiveSelectedRoute,
    writeSelectedRouteForUser,
} from '../utils/activeRouteStorage';
import { getSimuladorPalette } from '../utils/simuladorPalette';

const PENDING_EXAM_ATTEMPT_KEY = 'eu:pending-exam-attempt';
const FLAGGED_SUBJECTS_PREFIX = 'eu:flagged-subjects';

const getFlaggedStorageKey = (userId, universityId, areaId) =>
    `${FLAGGED_SUBJECTS_PREFIX}:${userId || 'anon'}:${universityId || 'unam'}:${areaId || 'area-1'}`;

const readFlaggedSubjectsForRoute = (userId, universityId, areaId) => {
    if (typeof window === 'undefined') return {};
    try {
        const raw = window.localStorage.getItem(getFlaggedStorageKey(userId, universityId, areaId));
        if (!raw) return {};
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
};

const writeFlaggedSubjectsForRoute = (userId, universityId, areaId, nextMap) => {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(getFlaggedStorageKey(userId, universityId, areaId), JSON.stringify(nextMap));
    } catch {
        // Ignora errores de almacenamiento restringido
    }
};

const EXANI_CONFIG_PREFIX = 'eu:exani-config';

const getExaniConfigStorageKey = (userId, areaId) =>
    `${EXANI_CONFIG_PREFIX}:${userId || 'anon'}:${areaId || 'exani2-ing'}`;

const readExaniConfigForRoute = (userId, areaId) => {
    if (typeof window === 'undefined') return { selectedModules: [], includeEnglish: false };
    try {
        const raw = window.localStorage.getItem(getExaniConfigStorageKey(userId, areaId));
        if (!raw) return { selectedModules: [], includeEnglish: false };
        const parsed = JSON.parse(raw);
        return {
            selectedModules: Array.isArray(parsed?.selectedModules) ? parsed.selectedModules : [],
            includeEnglish: Boolean(parsed?.includeEnglish),
        };
    } catch {
        return { selectedModules: [], includeEnglish: false };
    }
};

const writeExaniConfigForRoute = (userId, areaId, nextConfig) => {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(
            getExaniConfigStorageKey(userId, areaId),
            JSON.stringify({
                selectedModules: Array.isArray(nextConfig?.selectedModules) ? nextConfig.selectedModules : [],
                includeEnglish: Boolean(nextConfig?.includeEnglish),
            })
        );
    } catch {
        // Ignora errores de almacenamiento restringido
    }
};

const GUIDE_SUBJECT_ALIASES = {
    unam: {
        'comprension-lectora': 'espanol',
        'competencia-lectora': 'espanol',
        'redaccion-indirecta': 'espanol',
        'competencia-escrita': 'espanol',
        'pensamiento-matematico': 'matematicas',
        aritmetica: 'matematicas',
        calculo: 'matematicas',
        'probabilidad-estadistica': 'matematicas',
        'matematicas-financieras': 'matematicas',
    },
    ipn: {
        espanol: 'competencia-lectora',
        'comprension-lectora': 'competencia-lectora',
        'redaccion-indirecta': 'competencia-escrita',
        'pensamiento-matematico': 'matematicas',
        aritmetica: 'matematicas',
        calculo: 'matematicas',
        'probabilidad-estadistica': 'matematicas',
        'matematicas-financieras': 'matematicas',
        'historia-universal': 'historia',
        'historia-mexico': 'historia',
        'ingles-diagnostico': 'ingles',
    },
    exani2: {
        ingles: 'ingles-diagnostico',
        espanol: 'comprension-lectora',
        'competencia-lectora': 'comprension-lectora',
        'competencia-escrita': 'redaccion-indirecta',
        matematicas: 'pensamiento-matematico',
        'historia-universal': 'historia',
        'historia-mexico': 'historia',
    },
};

const resolveGuideSubjectId = (universityId, guideSubjectId) => {
    const cleanId = String(guideSubjectId || '').trim().toLowerCase();
    if (!cleanId) return '';
    const uniKey = String(universityId || 'unam').trim().toLowerCase();
    return GUIDE_SUBJECT_ALIASES[uniKey]?.[cleanId] || cleanId;
};

const canHoverFinePointer = () => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
    return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
};

/**
 * Menú desplegable de asignatura con la misma estética y comportamiento
 * que los submenús del navegador (hover solo en puntero fino, clic seguro en táctil).
 */
const SubjectDropdown = ({
    subjects,
    selectedSubjectId,
    onSelect,
    isOpen,
    onToggleOpen,
    isDark = false,
    flaggedCounts = {},
    ariaLabel = 'Seleccionar asignatura',
}) => {
    const containerRef = useRef(null);
    const selectedSubject = subjects.find((s) => s.id === selectedSubjectId) || null;

    useEffect(() => {
        const handleOutsidePointer = (event) => {
            if (containerRef.current && !containerRef.current.contains(event.target)) {
                onToggleOpen(false);
            }
        };
        document.addEventListener('pointerdown', handleOutsidePointer);
        return () => document.removeEventListener('pointerdown', handleOutsidePointer);
    }, [onToggleOpen]);

    return (
        <div
            ref={containerRef}
            className={`dropdown propedeutico-subject-dropdown ${isOpen ? 'is-open' : ''}`}
            onMouseEnter={() => {
                if (canHoverFinePointer()) onToggleOpen(true);
            }}
            onMouseLeave={() => {
                if (canHoverFinePointer()) onToggleOpen(false);
            }}
        >
            <button
                type="button"
                className={`propedeutico-subject-trigger ${!selectedSubject ? 'is-placeholder' : ''}`}
                style={{
                    backgroundColor: isDark ? 'var(--sph-surface)' : 'var(--sph-surface)',
                    borderColor: isOpen
                        ? 'var(--sph-primary)'
                        : isDark
                          ? 'rgba(255, 255, 255, 0.18)'
                          : 'rgba(31, 36, 43, 0.18)',
                    color: selectedSubject
                        ? isDark
                            ? 'var(--sph-text-primary)'
                            : '#1f242b'
                        : isDark
                          ? '#b4bdc8'
                          : '#4b525e',
                }}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                aria-label={ariaLabel}
                onClick={() => onToggleOpen((prev) => !prev)}
            >
                <span>{selectedSubject ? selectedSubject.name : 'Selecciona una asignatura'}</span>
                <ChevronDown
                    size={15}
                    className="propedeutico-subject-trigger__chevron"
                    style={{ color: 'var(--sph-primary)' }}
                />
            </button>
            <div
                className={`dropdown-content propedeutico-subject-menu ${isOpen ? 'show' : ''}`}
                role="listbox"
                style={{
                    backgroundColor: 'var(--sph-surface)',
                    borderColor: isDark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(31, 36, 43, 0.18)',
                    boxShadow: isDark
                        ? '0 16px 36px rgba(0, 0, 0, 0.55)'
                        : '0 14px 28px rgba(15, 23, 20, 0.14)',
                }}
            >
                <div className="propedeutico-subject-menu__scroll">
                    {subjects.map((subject) => {
                        const isOptionActive = subject.id === selectedSubjectId;
                        const flagCount = Number(flaggedCounts[subject.id] || 0);
                        return (
                            <button
                                key={subject.id}
                                type="button"
                                role="option"
                                aria-selected={isOptionActive}
                                className={`propedeutico-subject-option ${isOptionActive ? 'active' : ''}`}
                                style={
                                    isOptionActive
                                        ? {
                                              backgroundColor: 'var(--sph-pill-bg)',
                                              color: 'var(--sph-primary)',
                                          }
                                        : {
                                              color: isDark ? 'var(--sph-text-secondary)' : '#4b525e',
                                          }
                                }
                                onClick={() => {
                                    onSelect(subject.id);
                                    onToggleOpen(false);
                                }}
                            >
                                <span>{subject.name}</span>
                                {flagCount > 0 && (
                                    <small
                                        className="propedeutico-subject-option__flag"
                                        style={
                                            isDark
                                                ? {
                                                      backgroundColor: 'rgba(245, 158, 11, 0.18)',
                                                      borderColor: 'rgba(251, 191, 36, 0.45)',
                                                      color: '#fcd34d',
                                                  }
                                                : {
                                                      backgroundColor: 'rgba(245, 158, 11, 0.14)',
                                                      borderColor: 'rgba(217, 119, 6, 0.4)',
                                                      color: '#92400e',
                                                  }
                                        }
                                    >
                                        {flagCount} {flagCount === 1 ? 'duda' : 'dudas'}
                                    </small>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

    const Simulador = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { isAuthenticated, user, refreshUser } = useAuth();
    const { theme, setActiveUniversity } = useTheme();
    const isDark = theme === 'dark';
    const ui = getSimuladorPalette(isDark);
    const [isPracticeDropdownOpen, setIsPracticeDropdownOpen] = useState(false);
    const [isSyllabusDropdownOpen, setIsSyllabusDropdownOpen] = useState(false);
    const [routeSyncVersion, setRouteSyncVersion] = useState(0);
    const [flaggedSubjectsVersion, setFlaggedSubjectsVersion] = useState(0);
    const [useExamTimer, setUseExamTimer] = useState(true);
    const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
    const [pendingAction, setPendingAction] = useState(null);
    const [activePdfResource, setActivePdfResource] = useState(null);
    const [activePdfRoute, setActivePdfRoute] = useState(null);
    const [activeExamSession, setActiveExamSession] = useState(null);
    const [lastExamLaunchParams, setLastExamLaunchParams] = useState(null);
    const [isLaunchingExam, setIsLaunchingExam] = useState(false);
    const [savedPendingAttemptNotice, setSavedPendingAttemptNotice] = useState('');
    const [navState, setNavState] = useState({
        searchKey: '',
        activeTab: null,
        guideUniversity: null,
        guideAreaId: null,
        subjectId: null,
        guideSubjectId: null,
        highlightCleared: false,
    });
    const [exaniConfigVersion, setExaniConfigVersion] = useState(0);
    const modeRefs = useRef({});
    const syllabusBoxRef = useRef(null);

    useEffect(() => {
        document.title = 'Simulador | UniEXAMínate';
    }, []);

    useEffect(() => {
        if (!isAuthenticated || typeof refreshUser !== 'function') return undefined;
        let mounted = true;
        refreshUser().catch((err) => {
            if (mounted) console.warn('[Simulador] No se pudo actualizar la sesión:', err);
        });
        return () => {
            mounted = false;
        };
    }, [isAuthenticated, refreshUser]);

    useEffect(() => {
        if (!pendingAction) return undefined;
        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                setPendingAction(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [pendingAction]);

    const currentSearchKey = searchParams.toString();
    const unlockedRoutes = useMemo(() => user?.unlocked_routes || [], [user?.unlocked_routes]);
    const primaryUserRoute = useMemo(() => {
        if (!isAuthenticated || unlockedRoutes.length === 0) return null;
        return unlockedRoutes.find((r) => r.is_primary) || unlockedRoutes[0] || null;
    }, [isAuthenticated, unlockedRoutes]);

    // Derivación pura de deep-links (?university=...&area=...&subject=...&mode=...) sin setState en useEffect
    const urlDeepLink = useMemo(() => {
        const rawUni = (searchParams.get('university') || searchParams.get('university_id') || '').trim().toLowerCase();
        const rawArea = (searchParams.get('area') || searchParams.get('area_id') || '').trim().toLowerCase();
        const rawSubject = (searchParams.get('subject') || searchParams.get('subject_id') || '').trim().toLowerCase();
        const rawMode = (searchParams.get('mode') || searchParams.get('tab') || '').trim().toLowerCase();

        if (!rawUni && !rawArea && !rawSubject && !rawMode) return null;

        const normalizedUni = rawUni === 'exani-ii' || rawUni === 'exani_ii' ? 'exani2' : rawUni;
        let targetUni = primaryUserRoute?.university_id || 'unam';
        if (GUIDE_UNIVERSITIES.some((u) => u.id === normalizedUni)) {
            targetUni = normalizedUni;
        } else if (rawArea.startsWith('ipn-')) {
            targetUni = 'ipn';
        } else if (rawArea.startsWith('exani2-')) {
            targetUni = 'exani2';
        } else if (rawArea.startsWith('area-')) {
            targetUni = 'unam';
        }

        const uniCatalog = getGuideCatalogForUniversity(targetUni);
        let targetAreaId = uniCatalog[0]?.id || 'area-1';
        if (rawArea && uniCatalog.some((a) => a.id === rawArea)) {
            targetAreaId = rawArea;
        } else if (rawArea && knowledgeAreas.some((a) => a.id === rawArea)) {
            targetAreaId = mapBaseAreaToGuideAreaId(targetUni, rawArea);
        } else {
            const unlockedInUni = unlockedRoutes.find((r) => r.university_id === targetUni);
            if (unlockedInUni && uniCatalog.some((a) => a.id === unlockedInUni.area_id)) {
                targetAreaId = unlockedInUni.area_id;
            }
        }

        const targetAreaObj = uniCatalog.find((a) => a.id === targetAreaId) || uniCatalog[0];
        let matchedSubjectId = '';
        if (rawSubject && targetAreaObj) {
            const directMatch = targetAreaObj.subjects.find((s) => s.id === rawSubject);
            const resolvedId = resolveGuideSubjectId(targetUni, rawSubject);
            const aliasMatch = resolvedId ? targetAreaObj.subjects.find((s) => s.id === resolvedId) : null;
            matchedSubjectId = directMatch?.id || aliasMatch?.id || '';
        }

        let targetTab = 'simuladores';
        let highlightMode = '';
        if (['recursos', 'guias', 'guides', 'temario', 'guide_pdf', 'subject_pdf', 'bibliography_pdf'].includes(rawMode)) {
            targetTab = 'recursos';
        } else if (['diagnostico', 'diagnostico_simple', 'diagnostico_completo'].includes(rawMode)) {
            targetTab = 'simuladores';
            highlightMode = 'diagnostico';
        } else if (['simulador', 'simulacion', 'simulador_120'].includes(rawMode)) {
            targetTab = 'simuladores';
            highlightMode = 'simulacion';
        } else if (['personalizado', 'examen_personalizado', 'examen-personalizado'].includes(rawMode)) {
            targetTab = 'simuladores';
            highlightMode = 'simulacion';
        } else if (['practica', 'practica_asignatura', 'practica_guiada', 'practica-tema'].includes(rawMode) || matchedSubjectId) {
            targetTab = 'simuladores';
            highlightMode = 'practica-tema';
        }

        return {
            targetUni,
            targetAreaId,
            matchedSubjectId,
            targetTab,
            highlightMode,
            hasExplicitUni: Boolean(rawUni),
            hasExplicitArea: Boolean(rawArea),
        };
    }, [searchParams, unlockedRoutes, primaryUserRoute]);

    const storedSelectedRoute = useMemo(() => {
        void routeSyncVersion;
        return resolveEffectiveSelectedRoute({ user });
    }, [user, routeSyncVersion]);

    useEffect(() => {
        if (!user?.id) return undefined;
        const expectedKey = getSelectedRouteStorageKey(user.id);
        const handleRouteChange = (event) => {
            if (!event?.detail?.userId || String(event.detail.userId) === String(user.id)) {
                setRouteSyncVersion((v) => v + 1);
            }
        };
        const handleStorage = (event) => {
            if (event.key === expectedKey) {
                setRouteSyncVersion((v) => v + 1);
            }
        };
        window.addEventListener(ACTIVE_ROUTE_CHANGED_EVENT, handleRouteChange);
        window.addEventListener('storage', handleStorage);
        return () => {
            window.removeEventListener(ACTIVE_ROUTE_CHANGED_EVENT, handleRouteChange);
            window.removeEventListener('storage', handleStorage);
        };
    }, [user?.id]);

    const isNavForCurrentUrl = navState.searchKey === currentSearchKey;
    const activeTab = (isNavForCurrentUrl && navState.activeTab) || urlDeepLink?.targetTab || 'simuladores';
    const selectedGuideUniversity =
        (isNavForCurrentUrl && navState.guideUniversity) ||
        (urlDeepLink?.hasExplicitUni ? urlDeepLink.targetUni : null) ||
        storedSelectedRoute.universityId ||
        primaryUserRoute?.university_id ||
        'unam';
    const guideAreasList = getGuideCatalogForUniversity(selectedGuideUniversity);
    const rawGuideAreaId =
        (isNavForCurrentUrl && navState.guideAreaId) ||
        (urlDeepLink?.hasExplicitArea ? urlDeepLink.targetAreaId : null) ||
        (storedSelectedRoute.universityId === selectedGuideUniversity ? storedSelectedRoute.areaId : null) ||
        primaryUserRoute?.area_id ||
        'area-1';
    const activeGuideArea = guideAreasList.find((item) => item.id === rawGuideAreaId) || guideAreasList[0];
    const selectedGuideAreaId = activeGuideArea?.id || 'area-1';

    const selectedSubjectId =
        isNavForCurrentUrl && navState.subjectId !== null ? navState.subjectId : urlDeepLink?.matchedSubjectId || '';
    const selectedGuideSubjectId =
        isNavForCurrentUrl && navState.guideSubjectId !== null
            ? navState.guideSubjectId
            : urlDeepLink?.matchedSubjectId || '';
    const deepLinkHighlight =
        (isNavForCurrentUrl && navState.highlightCleared) || !urlDeepLink
            ? { modeId: '', subjectId: '' }
            : { modeId: urlDeepLink.highlightMode, subjectId: urlDeepLink.matchedSubjectId };

    const activeGuideUniversityMeta =
        GUIDE_UNIVERSITIES.find((uni) => uni.id === selectedGuideUniversity) || GUIDE_UNIVERSITIES[0];
    const activeGuideResources = getAreaResources(activeGuideArea);
    const activeUserId = user?.id || '';
    const activeRouteFlaggedSubjects = useMemo(() => {
        void flaggedSubjectsVersion;
        return readFlaggedSubjectsForRoute(activeUserId, selectedGuideUniversity, selectedGuideAreaId);
    }, [activeUserId, selectedGuideUniversity, selectedGuideAreaId, flaggedSubjectsVersion]);

    const handleExamSessionCompleted = ({ examMode, universityId, areaId, subjectId, flaggedBySubject }) => {
        const targetUni = universityId || selectedGuideUniversity;
        const targetArea = areaId || selectedGuideAreaId;
        const nextMap = { ...readFlaggedSubjectsForRoute(activeUserId, targetUni, targetArea) };

        if (examMode === 'practica_asignatura' && subjectId) {
            const resolvedSubj = resolveGuideSubjectId(targetUni, subjectId);
            delete nextMap[subjectId];
            if (resolvedSubj) delete nextMap[resolvedSubj];
        } else if (flaggedBySubject && typeof flaggedBySubject === 'object') {
            for (const [rawSubjId, count] of Object.entries(flaggedBySubject)) {
                if (!count) continue;
                const resolved = resolveGuideSubjectId(targetUni, rawSubjId) || rawSubjId;
                nextMap[resolved] = (Number(nextMap[resolved]) || 0) + Number(count);
            }
        }

        writeFlaggedSubjectsForRoute(activeUserId, targetUni, targetArea, nextMap);
        setFlaggedSubjectsVersion((v) => v + 1);
    };
    const baseAreaSubjects = activeGuideArea.subjects || [];
    const seenPracticeSubjectIds = new Set(baseAreaSubjects.map((s) => s.id));
    const practiceSubjectsList =
        selectedGuideUniversity === 'exani2'
            ? [
                  ...baseAreaSubjects,
                  ...EXANI2_SPECIFIC_MODULES.filter((m) => !seenPracticeSubjectIds.has(m.id)).map((m) => ({
                      id: m.id,
                      name: m.name,
                  })),
              ]
            : baseAreaSubjects;
    const selectedSubject = practiceSubjectsList.find((subj) => subj.id === selectedSubjectId) || null;
    const activeGuideSubject =
        activeGuideArea.subjects.find((subj) => subj.id === selectedGuideSubjectId) || null;
    const activeGuideSubjectPdf = getSubjectGuideResource(activeGuideArea, activeGuideSubject);
    const primaryGeneralResource = activeGuideResources.generalGuide || null;
    const primaryGuideResource = activeGuideResources.guides?.[0] || null;
    const primaryBibResource = activeGuideResources.references?.[0] || null;
    const selectedGuideSubjectTopics = activeGuideSubject
        ? getGuideSubjectTopics(selectedGuideUniversity, activeGuideArea.id, activeGuideSubject.id)
        : [];

    const updateNavForCurrentUrl = useCallback(
        (patchOrUpdater) => {
            setNavState((prev) => {
                const base =
                    prev.searchKey === currentSearchKey
                        ? prev
                        : {
                              searchKey: currentSearchKey,
                              activeTab: null,
                              guideUniversity: null,
                              guideAreaId: null,
                              subjectId: null,
                              guideSubjectId: null,
                              highlightCleared: false,
                          };
                const patch = typeof patchOrUpdater === 'function' ? patchOrUpdater(base) : patchOrUpdater;
                return { ...base, ...patch };
            });
        },
        [currentSearchKey]
    );

    const setActiveTab = useCallback((nextTab) => updateNavForCurrentUrl({ activeTab: nextTab }), [updateNavForCurrentUrl]);
    const setSelectedSubjectId = useCallback(
        (nextSubjectId) => updateNavForCurrentUrl({ subjectId: nextSubjectId }),
        [updateNavForCurrentUrl]
    );
    const setSelectedGuideSubjectId = useCallback(
        (nextSubjectId) => updateNavForCurrentUrl({ guideSubjectId: nextSubjectId }),
        [updateNavForCurrentUrl]
    );

    useEffect(() => {
        if (!urlDeepLink) return undefined;
        if (urlDeepLink.hasExplicitUni && urlDeepLink.targetUni) {
            setActiveUniversity(urlDeepLink.targetUni, null, { announce: false });
        }
        if (user?.id && urlDeepLink.hasExplicitUni && urlDeepLink.hasExplicitArea) {
            const safeDeepRoute = resolveEffectiveSelectedRoute({
                user,
                preferredUniversityId: urlDeepLink.targetUni,
                preferredAreaId: urlDeepLink.targetAreaId,
            });
            const currentStored = readSelectedRouteForUser(user.id);
            if (
                !currentStored ||
                currentStored.universityId !== safeDeepRoute.universityId ||
                currentStored.areaId !== safeDeepRoute.areaId
            ) {
                writeSelectedRouteForUser(user.id, safeDeepRoute.universityId, safeDeepRoute.areaId);
            }
        }
        const { targetTab, matchedSubjectId, highlightMode } = urlDeepLink;
        const scrollTimer = window.setTimeout(() => {
            if (targetTab === 'recursos' && matchedSubjectId) {
                syllabusBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } else if (highlightMode && modeRefs.current[highlightMode]) {
                modeRefs.current[highlightMode].scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }, 80);

        return () => window.clearTimeout(scrollTimer);
    }, [urlDeepLink, user, setActiveUniversity]);

    // Respaldo: si el invitado completó registro fuera del modal, sincronizar su intento pendiente al volver
    useEffect(() => {
        if (!isAuthenticated || !user || activeExamSession) return;
        let pendingRaw = null;
        try {
            pendingRaw = window.sessionStorage.getItem(PENDING_EXAM_ATTEMPT_KEY);
            if (!pendingRaw) return;
            window.sessionStorage.removeItem(PENDING_EXAM_ATTEMPT_KEY);
        } catch {
            return;
        }

        let cancelled = false;
        const syncSavedAttempt = async () => {
            try {
                const payload = JSON.parse(pendingRaw);
                if (!payload || !payload.total_questions) return;
                await recordExamAttempt(payload);
                if (!cancelled) {
                    setSavedPendingAttemptNotice(
                        `Tu evaluación "${payload.title || 'Simulador'}" se guardó automáticamente en tu Dashboard.`
                    );
                }
            } catch (err) {
                console.error('Error syncing pending exam attempt after login:', err);
            }
        };
        syncSavedAttempt();
        return () => {
            cancelled = true;
        };
    }, [isAuthenticated, user, activeExamSession]);

    const activeUserKey = user?.id || '';
    const persistedExaniConfig = useMemo(() => {
        void exaniConfigVersion;
        return readExaniConfigForRoute(activeUserKey, selectedGuideAreaId);
    }, [activeUserKey, selectedGuideAreaId, exaniConfigVersion]);
    const selectedExaniModules = persistedExaniConfig.selectedModules;
    const includeExaniEnglish = persistedExaniConfig.includeEnglish;

    const handleChangeExaniSelection = ({ selectedModules, includeEnglish }) => {
        writeExaniConfigForRoute(activeUserKey, selectedGuideAreaId, {
            selectedModules,
            includeEnglish: Boolean(includeEnglish),
        });
        setExaniConfigVersion((v) => v + 1);
    };

    const handleResetExaniModules = () => {
        writeExaniConfigForRoute(activeUserKey, selectedGuideAreaId, {
            selectedModules: [],
            includeEnglish: false,
        });
        setExaniConfigVersion((v) => v + 1);
    };

    const activeUserRoutes = unlockedRoutes;
    const hasFullVipCatalog = userHasFullCatalogAccess(user);
    const hasAnyRouteOrVip = Boolean(isAuthenticated && user && (hasFullVipCatalog || activeUserRoutes.length > 0));
    const hasExplicitUniChoice = Boolean(
        hasAnyRouteOrVip || (isNavForCurrentUrl && navState.guideUniversity) || urlDeepLink?.hasExplicitUni
    );
    const hasExplicitAreaChoice = Boolean(
        hasAnyRouteOrVip ||
            (isNavForCurrentUrl &&
                navState.guideAreaId &&
                guideAreasList.some((areaItem) => areaItem.id === navState.guideAreaId)) ||
            urlDeepLink?.hasExplicitArea
    );
    const isPendingInitialRouteChoice = !hasExplicitUniChoice || !hasExplicitAreaChoice;

    const activeUserIdForRoute = user?.id || '';
    const handleRouteSelected = useCallback(
        (universityId, areaId, originPoint = null) => {
            if (activeUserIdForRoute && universityId && areaId) {
                writeSelectedRouteForUser(activeUserIdForRoute, universityId, areaId, originPoint);
            } else if (universityId) {
                setActiveUniversity(universityId, originPoint);
            }
            updateNavForCurrentUrl({
                guideUniversity: universityId,
                guideAreaId: areaId,
                subjectId: '',
                guideSubjectId: '',
                highlightCleared: true,
            });
            setIsPracticeDropdownOpen(false);
            setIsSyllabusDropdownOpen(false);
        },
        [activeUserIdForRoute, setActiveUniversity, updateNavForCurrentUrl]
    );

    const isExaniActiveRoute = selectedGuideUniversity === 'exani2';

    const isActiveGuideRouteUnlocked = isAuthenticated && hasRouteAccess(user, selectedGuideUniversity, activeGuideArea.id);

    const ensureRouteAccessOrLock = (targetUni, targetArea, title, category = 'Simulador y Diagnóstico') => {
        if (isAuthenticated && hasRouteAccess(user, targetUni, targetArea)) {
            return true;
        }
        setPendingAction({
            area: isPendingInitialRouteChoice
                ? !hasExplicitUniChoice
                    ? 'Falta elegir universidad y área'
                    : `${activeGuideUniversityMeta.label} · Falta seleccionar área`
                : resolveRouteDisplayLabel(targetUni, targetArea),
            title,
            category: !isAuthenticated ? 'Requiere iniciar sesión' : category || 'Plan de acceso requerido',
            requiredRoute: isPendingInitialRouteChoice ? null : { universityId: targetUni, areaId: targetArea },
            isPdfLock: false,
        });
        return false;
    };

    const openResourceInPdfModal = (item, routeOverride = null) => {
        if (!item?.pdfUrl) return;
        const targetUni = routeOverride?.universityId || activePdfRoute?.universityId || selectedGuideUniversity || 'unam';
        const targetCatalog = getGuideCatalogForUniversity(targetUni);
        const targetAreaObj =
            routeOverride?.area ||
            (routeOverride?.areaId && targetCatalog.find((a) => a.id === routeOverride.areaId)) ||
            activePdfRoute?.area ||
            activeGuideArea;
        const targetAreaId = routeOverride?.areaId || targetAreaObj?.id || 'area-1';
        const targetAreaResources =
            routeOverride?.areaResources || (targetAreaObj ? getAreaResources(targetAreaObj) : activeGuideResources);

        if (!isAuthenticated || !hasRouteAccess(user, targetUni, targetAreaId)) {
            setPendingAction({
                area: isPendingInitialRouteChoice
                    ? !hasExplicitUniChoice
                        ? 'Falta elegir universidad y área'
                        : `${activeGuideUniversityMeta.label} · Falta seleccionar área`
                    : resolveRouteDisplayLabel(targetUni, targetAreaId),
                title: item.title,
                category: !isAuthenticated ? 'Requiere iniciar sesión' : 'Plan de acceso requerido',
                requiredRoute: isPendingInitialRouteChoice ? null : { universityId: targetUni, areaId: targetAreaId },
                isPdfLock: true,
            });
            return;
        }

        setActivePdfRoute({
            universityId: targetUni,
            area: targetAreaObj,
            areaResources: targetAreaResources,
        });
        setActivePdfResource({
            id: item.id,
            title: item.title,
            subtitle: item.subtitle || item.detail,
            pdfUrl: item.pdfUrl,
            fileName: item.fileName,
        });

        const rawItemId = String(item.id || '');
        const isBibliography = rawItemId === 'bib-area' || rawItemId === 'bibliografia';
        const isSubjectPdf = rawItemId.startsWith('subj-') || rawItemId.startsWith('materia-');
        const derivedSubjectId = isSubjectPdf
            ? rawItemId.replace(/^subj-/, '').replace(/^materia-/, '')
            : '';

        logStudyActivity({
            activity_type: isBibliography
                ? 'bibliography_pdf'
                : isSubjectPdf
                  ? 'subject_pdf'
                  : 'guide_pdf',
            university_id: targetUni,
            area_id: targetAreaId,
            subject_id: derivedSubjectId,
            resource_title: (item.title || '').slice(0, 200),
            duration_seconds: 0,
        });
    };

    const openActiveRoutePdf = (resourceItem) => {
        if (!resourceItem) return;
        if (resourceItem.pdfUrl) {
            openResourceInPdfModal(resourceItem, {
                universityId: selectedGuideUniversity,
                areaId: activeGuideArea.id,
                area: activeGuideArea,
                areaResources: activeGuideResources,
            });
            return;
        }
        ensureRouteAccessOrLock(
            selectedGuideUniversity,
            activeGuideArea.id,
            resourceItem.title,
            'Recursos y Guías'
        );
    };

    const handleOpenLogin = (pendingAttemptPayload = null) => {
        try {
            window.sessionStorage.setItem('eu:post-login-redirect', '/simulador');
            if (pendingAttemptPayload && typeof pendingAttemptPayload === 'object') {
                window.sessionStorage.setItem(PENDING_EXAM_ATTEMPT_KEY, JSON.stringify(pendingAttemptPayload));
            }
        } catch {
            // Ignora errores de almacenamiento restringido
        }
        setPendingAction(null);
        // Si proviene de un examen terminado (con resultados visibles), conservamos activeExamSession intacto
        if (!pendingAttemptPayload) {
            setActiveExamSession(null);
        }
        const loginTrigger = document.getElementById('login-trigger');
        if (loginTrigger) loginTrigger.click();
    };

    const startExamSession = async (launchParams) => {
        if (isLaunchingExam) return;
        setSavedPendingAttemptNotice('');
        setLastExamLaunchParams(launchParams);

        if (!isAuthenticated) {
            setPendingAction({
                area: resolveRouteDisplayLabel(
                    launchParams.universityId || selectedGuideUniversity,
                    launchParams.areaId || activeGuideArea.id
                ),
                title: launchParams.title || 'Evaluación',
                category: 'Requiere iniciar sesión',
                requiredRoute: {
                    universityId: launchParams.universityId || selectedGuideUniversity,
                    areaId: launchParams.areaId || activeGuideArea.id,
                },
                isPdfLock: false,
            });
            return;
        }

        setIsLaunchingExam(true);
        try {
            const apiSession = await generateExamSession(launchParams);
            if (!apiSession || !Array.isArray(apiSession.questions) || apiSession.questions.length === 0) {
                setSavedPendingAttemptNotice(
                    'Aún no hay reactivos activos en la base de datos para esta selección.'
                );
                return;
            }
            setActiveExamSession(apiSession);
        } catch (err) {
            const statusCode = err?.response?.status;
            if (statusCode === 401 || statusCode === 403) {
                setPendingAction({
                    area: resolveRouteDisplayLabel(
                        launchParams.universityId || selectedGuideUniversity,
                        launchParams.areaId || activeGuideArea.id
                    ),
                    title: launchParams.title || 'Evaluación',
                    category: statusCode === 401 ? 'Requiere iniciar sesión' : 'Plan de acceso requerido',
                    requiredRoute: {
                        universityId: launchParams.universityId || selectedGuideUniversity,
                        areaId: launchParams.areaId || activeGuideArea.id,
                    },
                    isPdfLock: false,
                });
                return;
            }
            setSavedPendingAttemptNotice(
                err?.response?.data?.detail ||
                    'No fue posible cargar la sesión desde el servidor. Verifica la conexión con la base de datos.'
            );
        } finally {
            setIsLaunchingExam(false);
        }
    };

    const resolveExamPdfTarget = useCallback(
        (guideSubjectId) => {
            const examUni = activeExamSession?.universityId || 'unam';
            const catalog = getGuideCatalogForUniversity(examUni);
            const matchingArea =
                catalog.find((item) => item.id === activeExamSession?.areaId) ||
                catalog.find((item) => item.id === mapBaseAreaToGuideAreaId(examUni, activeExamSession?.areaId)) ||
                catalog[0];
            const resolvedSubjectId = resolveGuideSubjectId(examUni, guideSubjectId);
            const matchingSubj = resolvedSubjectId
                ? matchingArea?.subjects?.find((s) => s.id === resolvedSubjectId) || null
                : null;
            const subjRes = getSubjectGuideResource(matchingArea, matchingSubj);
            const areaRes = getAreaResources(matchingArea);
            const fallbackGuide = areaRes?.guides?.find((g) => g.pdfUrl) || null;
            return {
                examUni,
                matchingArea,
                areaRes,
                subjRes,
                fallbackGuide,
                hasIndividualPdf: Boolean(subjRes),
                hasFallbackGuide: Boolean(fallbackGuide),
            };
        },
        [activeExamSession]
    );

    const openPdfFromExamPlayer = (guideSubjectId) => {
        const target = resolveExamPdfTarget(guideSubjectId);
        const routeCtx = {
            universityId: target.examUni,
            areaId: target.matchingArea?.id || activeExamSession?.areaId || 'area-1',
            area: target.matchingArea,
            areaResources: target.areaRes,
        };
        if (target.subjRes) {
            openResourceInPdfModal(target.subjRes, routeCtx);
            return;
        }
        if (target.fallbackGuide) {
            openResourceInPdfModal(target.fallbackGuide, routeCtx);
        }
    };

    const practiceModes = [
        {
            id: 'diagnostico',
            badge: 'Diagnóstico Inicial',
            icon: Activity,
            description:
                'Evaluación diagnóstica integral SIN cronómetro que cubre las asignaturas de tu plan de acceso (escala equivalente a 120 reactivos) para estimar tu nivel actual.',
            cta: 'Iniciar Diagnóstico',
            primary: true,
            actionTitle: `Diagnóstico · ${activeGuideArea.shortBadge || activeGuideArea.number}`,
        },
        {
            id: 'simulacion',
            badge: 'Simulador de Examen',
            icon: Clock,
            toggle: {
                ariaLabel: 'Modalidad de tiempo de simulación',
                checked: !useExamTimer,
                onToggle: () => setUseExamTimer((prev) => !prev),
                options: [
                    {
                        label: 'Cronometrado',
                        active: useExamTimer,
                    },
                    {
                        label: 'Sin límite de tiempo',
                        active: !useExamTimer,
                    },
                ],
            },
            description: isExaniActiveRoute
                ? useExamTimer
                    ? 'Simulador EXANI-II con 138 reactivos oficiales (90 transversales + 2 módulos) y ritmo cronometrado; elige los módulos de tu universidad.'
                    : 'Simulador EXANI-II con 138 reactivos oficiales (90 transversales + 2 módulos) sin límite de tiempo; elige los módulos de tu universidad.'
                : useExamTimer
                  ? 'Simulador oficial con 120 reactivos de 4 opciones y ritmo cronometrado para entrenar bajo las condiciones reales de tu examen.'
                  : 'Simulador oficial con 120 reactivos de 4 opciones sin límite de tiempo para repasar al ritmo de tu examen.',
            cta: isExaniActiveRoute ? 'Configurar Simulación' : 'Iniciar Simulación',
            primary: true,
            actionTitle: `Simulación · ${activeGuideArea.shortBadge || activeGuideArea.number}`,
        },
        {
            id: 'practica-tema',
            badge: 'Práctica por Asignatura',
            icon: Target,
            hasSubjectDropdown: true,
            description:
                'Elige una materia para recibir reactivos específicos sobre ella; si fallas en alguna pregunta, recibirás retroalimentación inmediata con recursos dirigidos.',
            cta: 'Iniciar Práctica',
            primary: true,
            actionTitle: selectedSubject
                ? `Práctica por Asignatura: ${selectedSubject.name} · ${activeGuideArea.shortBadge || activeGuideArea.number}`
                : null,
        },
    ];

    const launchCustomExamSession = (allocationsOverride = null) => {
        const effectiveAllocations =
            Array.isArray(allocationsOverride) && allocationsOverride.length > 0
                ? allocationsOverride
                : buildExaniExamAllocations(selectedExaniModules, includeExaniEnglish);
        const effectiveTitle = `Simulación EXANI-II · ${activeGuideArea.shortTitle}`;
        if (!ensureRouteAccessOrLock(selectedGuideUniversity, activeGuideArea.id, effectiveTitle, 'Simulador EXANI-II')) {
            return;
        }
        startExamSession({
            examMode: 'examen_personalizado',
            universityId: selectedGuideUniversity,
            areaId: activeGuideArea.id,
            areaNumber: `EXANI-II · ${activeGuideArea.shortTitle}`,
            allocations: effectiveAllocations,
            timedMode: useExamTimer,
            title: effectiveTitle,
        });
    };

    return (
        <main className="propedeutico-page" style={ui.pageVars}>
            <SimulatorSuiteHeader
                title="Simulador de Examen y Prácticas"
                activeSection={activeTab}
                onSelectSimuladores={() => setActiveTab('simuladores')}
                onSelectRecursos={() => setActiveTab('recursos')}
            />

            {savedPendingAttemptNotice && (
                <div
                    className="exam-player__save-banner is-saved"
                    role="status"
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '1rem',
                        backgroundColor: 'var(--sph-pill-bg)',
                        borderColor: 'var(--sph-pill-border)',
                        color: 'var(--sph-primary)',
                    }}
                >
                    <span>{savedPendingAttemptNotice}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <Link to="/dashboard" className="button button--ghost" style={ui.ghostButtonStyle}>
                            Ver Dashboard
                        </Link>
                        <button
                            type="button"
                            className="button button--ghost"
                            style={ui.ghostButtonStyle}
                            onClick={() => setSavedPendingAttemptNotice('')}
                            aria-label="Cerrar aviso"
                        >
                            &times;
                        </button>
                    </div>
                </div>
            )}

            {/* PESTAÑA 1: SIMULADOR Y PRÁCTICA */}
            {activeTab === 'simuladores' && (
                <>
                    <RouteSelectorCard
                        ariaContextLabel="simulador y práctica"
                        selectedUniversityId={selectedGuideUniversity}
                        selectedAreaId={activeGuideArea.id}
                        hasExplicitUniChoice={hasExplicitUniChoice}
                        hasExplicitAreaChoice={hasExplicitAreaChoice}
                        onSelectRoute={handleRouteSelected}
                    />

                    {isActiveGuideRouteUnlocked && (
                        <section className="propedeutico-detail">
                            <div
                                className="glow-card propedeutico-detail__card"
                                style={{ '--sph-divider': ui.cardBorder }}
                            >
                            <div className="propedeutico-detail__header propedeutico-detail__header--title-only">
                                <div>
                                    <h2>{activeGuideArea.title}</h2>
                                </div>
                            </div>

                            {/* 3 Modalidades en cuadrícula de 3 columnas */}
                            <div className="propedeutico-modes propedeutico-modes--three">
                                {practiceModes.map((mode) => {
                                    const ModeIcon = mode.icon;
                                    const isModeLocked = !isActiveGuideRouteUnlocked;
                                    const isDeepLinkedMode = deepLinkHighlight.modeId === mode.id;
                                    return (
                                        <div
                                            key={mode.id}
                                            ref={(el) => {
                                                modeRefs.current[mode.id] = el;
                                            }}
                                            data-proximity-glow
                                            data-proximity-radius="230"
                                            className="propedeutico-mode-box proximity-border-glow"
                                            style={{
                                                ...ui.modeBoxStyle,
                                                ...(isDeepLinkedMode
                                                    ? {
                                                          boxShadow: '0 0 0 2px var(--sph-primary)',
                                                          borderColor: 'var(--sph-primary)',
                                                      }
                                                    : {}),
                                            }}
                                        >
                                            <div>
                                                <div className="propedeutico-mode-box__top">
                                                    <h3 className="propedeutico-mode-box__title">
                                                        {mode.badge}
                                                    </h3>
                                                    <ModeIcon
                                                        size={18}
                                                        className="propedeutico-mode-box__icon"
                                                        style={{ color: 'var(--sph-primary)' }}
                                                    />
                                                </div>
                                                {mode.toggle && (
                                                    <button
                                                        type="button"
                                                        className="propedeutico-timer-toggle propedeutico-timer-toggle--compact"
                                                        style={{
                                                            backgroundColor: isDark ? '#161b22' : '#F8F8F8',
                                                            borderColor: ui.cardBorder,
                                                        }}
                                                        role="switch"
                                                        aria-checked={mode.toggle.checked}
                                                        aria-label={mode.toggle.ariaLabel}
                                                        onClick={mode.toggle.onToggle}
                                                    >
                                                        {mode.toggle.options.map((opt) => (
                                                            <span
                                                                key={opt.label}
                                                                className={`propedeutico-timer-toggle__option ${opt.active ? 'is-active' : ''}`}
                                                                style={
                                                                    opt.active
                                                                        ? ui.activePillStyle
                                                                        : { color: isDark ? '#b4bdc8' : '#4b525e' }
                                                                }
                                                            >
                                                                {opt.label}
                                                            </span>
                                                        ))}
                                                    </button>
                                                )}
                                                {mode.hasSubjectDropdown && (
                                                    <SubjectDropdown
                                                        subjects={practiceSubjectsList}
                                                        selectedSubjectId={selectedSubject?.id || ''}
                                                        onSelect={setSelectedSubjectId}
                                                        isOpen={isPracticeDropdownOpen}
                                                        onToggleOpen={setIsPracticeDropdownOpen}
                                                        isDark={isDark}
                                                        flaggedCounts={activeRouteFlaggedSubjects}
                                                    />
                                                )}
                                                <p>{mode.description}</p>
                                            </div>
                                            {(() => {
                                                const handlePrimaryLaunch = () => {
                                                    if (!mode.actionTitle) {
                                                        setIsPracticeDropdownOpen(true);
                                                        return;
                                                    }
                                                    if (
                                                        !ensureRouteAccessOrLock(
                                                            selectedGuideUniversity,
                                                            activeGuideArea.id,
                                                            mode.actionTitle,
                                                            mode.badge
                                                        )
                                                    ) {
                                                        return;
                                                    }
                                                    if (mode.id === 'diagnostico') {
                                                        startExamSession({
                                                            examMode: 'diagnostico_completo',
                                                            universityId: selectedGuideUniversity,
                                                            areaId: activeGuideArea.id,
                                                            areaNumber: activeGuideArea.shortBadge || activeGuideArea.number,
                                                            timedMode: false,
                                                            title: mode.actionTitle,
                                                        });
                                                    } else if (mode.id === 'simulacion') {
                                                        if (isExaniActiveRoute) {
                                                            setIsCustomModalOpen(true);
                                                            return;
                                                        }
                                                        startExamSession({
                                                            examMode: 'simulador_120',
                                                            universityId: selectedGuideUniversity,
                                                            areaId: activeGuideArea.id,
                                                            areaNumber: activeGuideArea.shortBadge || activeGuideArea.number,
                                                            timedMode: useExamTimer,
                                                            title: mode.actionTitle,
                                                        });
                                                    } else if (mode.id === 'practica-tema' && selectedSubject) {
                                                        startExamSession({
                                                            examMode: 'practica_asignatura',
                                                            universityId: selectedGuideUniversity,
                                                            areaId: activeGuideArea.id,
                                                            areaNumber: activeGuideArea.shortBadge || activeGuideArea.number,
                                                            subjectId: selectedSubject.id,
                                                            subjectName: selectedSubject.name,
                                                            timedMode: false,
                                                            title: mode.actionTitle,
                                                        });
                                                    }
                                                };

                                                return (
                                                    <button
                                                        type="button"
                                                        disabled={isLaunchingExam}
                                                        className={`button propedeutico-inline-cta ${mode.primary ? '' : 'button--ghost'}`}
                                                        style={mode.primary ? undefined : ui.ghostButtonStyle}
                                                        onClick={handlePrimaryLaunch}
                                                    >
                                                        {isModeLocked && <Lock size={15} />}
                                                        <span>{isLaunchingExam ? 'Preparando...' : mode.cta}</span>
                                                    </button>
                                                );
                                            })()}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </section>
                    )}
                </>
            )}

            {/* PESTAÑA 2: RECURSOS Y GUÍAS POR UNIVERSIDAD × ÁREA */}
            {activeTab === 'recursos' && (
                <>
                    <RouteSelectorCard
                        ariaContextLabel="recursos y guías"
                        selectedUniversityId={selectedGuideUniversity}
                        selectedAreaId={activeGuideArea.id}
                        hasExplicitUniChoice={hasExplicitUniChoice}
                        hasExplicitAreaChoice={hasExplicitAreaChoice}
                        onSelectRoute={handleRouteSelected}
                    />

                    {isActiveGuideRouteUnlocked && (
                        <section className="propedeutico-detail">
                            <div
                                className="glow-card propedeutico-detail__card"
                                style={{ '--sph-divider': ui.cardBorder }}
                            >
                                <div className="propedeutico-detail__header propedeutico-detail__header--title-only">
                                    <h2>{activeGuideArea.title}</h2>
                                </div>

                                {/* 3 Recursos directos en cuadrícula de 3 columnas */}
                                <div className="propedeutico-modes propedeutico-modes--three">
                                    {primaryGeneralResource ? (
                                        <>
                                            <div
                                                data-proximity-glow
                                                data-proximity-radius="230"
                                                className="propedeutico-mode-box proximity-border-glow"
                                                style={ui.modeBoxStyle}
                                            >
                                                <div>
                                                    <div className="propedeutico-mode-box__top">
                                                        <h3 className="propedeutico-mode-box__title">Guía General</h3>
                                                        <BookOpen
                                                            size={18}
                                                            className="propedeutico-mode-box__icon"
                                                            style={{ color: 'var(--sph-primary)' }}
                                                        />
                                                    </div>
                                                    <p>{primaryGeneralResource.detail}</p>
                                                </div>
                                                <button
                                                    type="button"
                                                    disabled={!primaryGeneralResource?.pdfUrl}
                                                    className="button propedeutico-mode-cta"
                                                    onClick={() => openActiveRoutePdf(primaryGeneralResource)}
                                                >
                                                    <span>Abrir Guía General</span>
                                                </button>
                                            </div>

                                            <div
                                                data-proximity-glow
                                                data-proximity-radius="230"
                                                className="propedeutico-mode-box proximity-border-glow"
                                                style={ui.modeBoxStyle}
                                            >
                                                <div>
                                                    <div className="propedeutico-mode-box__top">
                                                        <h3 className="propedeutico-mode-box__title">Guía del Área</h3>
                                                        <FileText
                                                            size={18}
                                                            className="propedeutico-mode-box__icon"
                                                            style={{ color: 'var(--sph-primary)' }}
                                                        />
                                                    </div>
                                                    <p>
                                                        {primaryGuideResource?.detail ||
                                                            `Ponderación exacta, presupuesto de tiempo y mapa de materias para ${activeGuideArea.shortTitle}.`}
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    disabled={!primaryGuideResource?.pdfUrl}
                                                    className="button propedeutico-mode-cta"
                                                    onClick={() => openActiveRoutePdf(primaryGuideResource)}
                                                >
                                                    <span>Abrir Guía del Área</span>
                                                </button>
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <div
                                                data-proximity-glow
                                                data-proximity-radius="230"
                                                className="propedeutico-mode-box proximity-border-glow"
                                                style={ui.modeBoxStyle}
                                            >
                                                <div>
                                                    <div className="propedeutico-mode-box__top">
                                                        <h3 className="propedeutico-mode-box__title">Guía de Estudio</h3>
                                                        <FileText
                                                            size={18}
                                                            className="propedeutico-mode-box__icon"
                                                            style={{ color: 'var(--sph-primary)' }}
                                                        />
                                                    </div>
                                                    <p>
                                                        {primaryGuideResource?.detail ||
                                                            `Temario oficial por unidades y desarrollo conceptual para ${activeGuideArea.shortTitle}.`}
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    disabled={!primaryGuideResource?.pdfUrl}
                                                    className="button propedeutico-mode-cta"
                                                    onClick={() => openActiveRoutePdf(primaryGuideResource)}
                                                >
                                                    <span>Abrir Guía PDF</span>
                                                </button>
                                            </div>

                                            <div
                                                data-proximity-glow
                                                data-proximity-radius="230"
                                                className="propedeutico-mode-box proximity-border-glow"
                                                style={ui.modeBoxStyle}
                                            >
                                                <div>
                                                    <div className="propedeutico-mode-box__top">
                                                        <h3 className="propedeutico-mode-box__title">Bibliografía Recomendada</h3>
                                                        <BookOpen
                                                            size={18}
                                                            className="propedeutico-mode-box__icon"
                                                            style={{ color: 'var(--sph-primary)' }}
                                                        />
                                                    </div>
                                                    <p>
                                                        {primaryBibResource?.detail ||
                                                            `Obras clave y fuentes académicas de referencia para profundizar en los temas de ${activeGuideArea.shortTitle}.`}
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    disabled={!primaryBibResource?.pdfUrl}
                                                    className="button propedeutico-mode-cta"
                                                    onClick={() => openActiveRoutePdf(primaryBibResource)}
                                                >
                                                    <span>Abrir Bibliografía PDF</span>
                                                </button>
                                            </div>
                                        </>
                                    )}

                                    <div
                                        ref={syllabusBoxRef}
                                        data-proximity-glow
                                        data-proximity-radius="230"
                                        className="propedeutico-mode-box proximity-border-glow"
                                        style={{
                                            ...ui.modeBoxStyle,
                                            ...(deepLinkHighlight.subjectId &&
                                            activeGuideSubject?.id === deepLinkHighlight.subjectId
                                                ? {
                                                      boxShadow: '0 0 0 2px var(--sph-primary)',
                                                      borderColor: 'var(--sph-primary)',
                                                  }
                                                : {}),
                                        }}
                                    >
                                        <div>
                                            <div className="propedeutico-mode-box__top">
                                                <h3 className="propedeutico-mode-box__title">
                                                    {primaryGeneralResource ? 'Guía por Materia' : 'Fichas por Asignatura'}
                                                </h3>
                                                <Target
                                                    size={18}
                                                    className="propedeutico-mode-box__icon"
                                                    style={{ color: 'var(--sph-primary)' }}
                                                />
                                            </div>
                                            <div className="propedeutico-subject-picker">
                                                <SubjectDropdown
                                                    subjects={activeGuideArea.subjects}
                                                    selectedSubjectId={activeGuideSubject?.id || ''}
                                                    onSelect={setSelectedGuideSubjectId}
                                                    isOpen={isSyllabusDropdownOpen}
                                                    onToggleOpen={setIsSyllabusDropdownOpen}
                                                    isDark={isDark}
                                                    ariaLabel={`Elegir materia de ${activeGuideArea.shortTitle} para abrir Guía PDF`}
                                                />
                                            </div>
                                            <p>
                                                {primaryGeneralResource
                                                    ? 'Elige una asignatura o módulo para revisar su temario oficial y abrir su Guía PDF con desarrollo conceptual y bibliografía por tema.'
                                                    : 'Elige una asignatura para revisar sus ejes oficiales del temario y abrir su ficha PDF individual.'}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            disabled={!activeGuideSubject || !activeGuideSubjectPdf}
                                            className="button propedeutico-mode-cta"
                                            onClick={() => openActiveRoutePdf(activeGuideSubjectPdf)}
                                        >
                                            <span>{primaryGeneralResource ? 'Abrir Guía de Materia' : 'Abrir Ficha PDF'}</span>
                                        </button>
                                    </div>
                                </div>

                                {activeGuideSubject && selectedGuideSubjectTopics.length > 0 && (
                                    <div
                                        data-proximity-glow
                                        data-proximity-radius="260"
                                        className="propedeutico-syllabus-box proximity-border-glow"
                                        style={ui.modeBoxStyle}
                                    >
                                        <div className="propedeutico-syllabus-selected propedeutico-syllabus-selected--clean">
                                            <div>
                                                <h4>Temario Oficial · {activeGuideSubject.name}</h4>
                                                <ul className="propedeutico-syllabus-card__list">
                                                    {selectedGuideSubjectTopics.map((topic) => (
                                                        <li key={topic}>{topic}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </section>
                    )}
                </>
            )}

            {/* Modal informativo de estado / acceso */}
            {pendingAction && (
                <div className="qr-modal is-open" onClick={() => setPendingAction(null)}>
                    <div className="qr-modal__backdrop"></div>
                    <div
                        className="qr-modal__dialog pricing-checkout-modal"
                        style={ui.modalDialogStyle}
                        role="dialog"
                        aria-modal="true"
                        aria-label={pendingAction.title}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            className="qr-modal__close"
                            style={ui.modalCloseStyle}
                            onClick={() => setPendingAction(null)}
                            aria-label="Cerrar"
                        >
                            &times;
                        </button>
                        <div className="pricing-checkout-modal__header">
                            <Lock
                                size={30}
                                className="pricing-checkout-modal__icon"
                                style={{ color: 'var(--sph-primary)' }}
                            />
                            <h3>{pendingAction.title}</h3>
                            <p
                                className="pricing-checkout-modal__price"
                                style={{ color: 'var(--sph-primary)' }}
                            >
                                {pendingAction.area} · {pendingAction.category}
                            </p>
                        </div>
                        <p className="pricing-checkout-modal__desc">
                            {!isAuthenticated
                                ? pendingAction.isPdfLock
                                    ? 'Inicia sesión o crea tu cuenta gratuita y activa tu plan de acceso para consultar las guías de estudio, bibliografías y fichas PDF en línea.'
                                    : 'Inicia sesión o crea tu cuenta gratuita y activa tu plan de acceso para acceder a diagnósticos, simuladores, examen personalizado y guías en línea.'
                                : hasAnyRouteOrVip
                                  ? pendingAction.isPdfLock
                                      ? `Esta guía o ficha PDF pertenece al plan de acceso ${pendingAction.area}, distinto a tu acceso actual. Puedes añadir este plan de acceso con 30% de descuento ($34 mensual, $174 semestral o $328 anual) o cambiar tu universidad o área desde tu Historial.`
                                      : `Tu cuenta no tiene desbloqueado el plan de acceso ${pendingAction.area} porque tu acceso actual corresponde a otra universidad o área. Puedes añadir este plan de acceso con 30% de descuento ($34 mensual, $174 semestral o $328 anual) o cambiar tu universidad o área desde tu Historial.`
                                  : pendingAction.isPdfLock
                                    ? `Para abrir esta guía o ficha PDF de ${pendingAction.area} necesitas activar un plan de acceso (1 Universidad + 1 Área). Elige Plan de acceso Mensual ($49 MXN · 30 días), Plan de acceso Semestral ($249 MXN · 180 días) o Plan de acceso Anual ($469 MXN · 365 días).`
                                    : `Para acceder a ${pendingAction.area} necesitas activar un plan de acceso (1 Universidad + 1 Área). Elige Plan de acceso Mensual ($49 MXN · 30 días), Plan de acceso Semestral ($249 MXN · 180 días) o Plan de acceso Anual ($469 MXN · 365 días).`}
                        </p>
                        <div className="pricing-checkout-modal__actions">
                            {!isAuthenticated ? (
                                <>
                                    <button type="button" className="button" onClick={() => handleOpenLogin()}>
                                        Iniciar sesión
                                    </button>
                                    <Link
                                        to="/register"
                                        className="button button--ghost"
                                        style={ui.ghostButtonStyle}
                                        onClick={() => setPendingAction(null)}
                                    >
                                        Crear cuenta gratuita
                                    </Link>
                                </>
                            ) : (
                                <>
                                    <Link
                                        to={
                                            pendingAction.requiredRoute
                                                ? hasAnyRouteOrVip
                                                    ? `/precios?university=${pendingAction.requiredRoute.universityId}&area=${pendingAction.requiredRoute.areaId}&mode=addon`
                                                    : `/precios?university=${pendingAction.requiredRoute.universityId}&area=${pendingAction.requiredRoute.areaId}`
                                                : '/precios'
                                        }
                                        className="button"
                                        onClick={() => setPendingAction(null)}
                                    >
                                        {hasAnyRouteOrVip
                                            ? 'Agregar este plan de acceso (30% DTO)'
                                            : 'Ver Planes ($49 / $249 / $469 MXN)'}
                                    </Link>
                                    {hasAnyRouteOrVip && (
                                        <Link
                                            to="/historial-pagos"
                                            className="button button--ghost"
                                            style={ui.ghostButtonStyle}
                                            onClick={() => setPendingAction(null)}
                                        >
                                            Cambiar mi universidad o área
                                        </Link>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {isCustomModalOpen && isExaniActiveRoute && (
                <Suspense fallback={null}>
                    <CustomExamModal
                        isOpen={isCustomModalOpen}
                        onClose={() => setIsCustomModalOpen(false)}
                        selectedModules={selectedExaniModules}
                        includeEnglish={includeExaniEnglish}
                        onChangeSelection={handleChangeExaniSelection}
                        onResetBase={handleResetExaniModules}
                        onLaunchCustomExam={(normalizedAllocations) => {
                            setIsCustomModalOpen(false);
                            launchCustomExamSession(normalizedAllocations);
                        }}
                    />
                </Suspense>
            )}

            {activeExamSession && activeExamSession.questions?.length > 0 && (
                <Suspense fallback={null}>
                    <ExamPlayerModal
                        session={activeExamSession}
                        isAuthenticated={isAuthenticated}
                        isPausedByChildModal={Boolean(activePdfResource || pendingAction)}
                        getSubjectPdfInfo={resolveExamPdfTarget}
                        onClose={() => setActiveExamSession(null)}
                        onOpenSubjectPdf={openPdfFromExamPlayer}
                        onOpenLogin={handleOpenLogin}
                        onGoToDashboard={() => {
                            setActiveExamSession(null);
                            navigate('/dashboard');
                        }}
                        onRestartSession={() => {
                            if (lastExamLaunchParams) {
                                startExamSession(lastExamLaunchParams);
                            }
                        }}
                        onSessionCompleted={handleExamSessionCompleted}
                    />
                </Suspense>
            )}

            {activePdfResource && (
                <Suspense fallback={null}>
                    <GuidePdfModal
                        resource={activePdfResource}
                        area={activePdfRoute?.area || activeGuideArea}
                        areaResources={activePdfRoute?.areaResources || activeGuideResources}
                        onSelectResource={(nextItem, nextRouteOverride = null) =>
                            openResourceInPdfModal(
                                nextItem,
                                nextRouteOverride ||
                                    (activePdfRoute
                                        ? {
                                              universityId: activePdfRoute.universityId,
                                              areaId: activePdfRoute.area?.id,
                                              area: activePdfRoute.area,
                                              areaResources: activePdfRoute.areaResources,
                                          }
                                        : null)
                            )
                        }
                        onClose={() => {
                            setActivePdfResource(null);
                            setActivePdfRoute(null);
                        }}
                    />
                </Suspense>
            )}
        </main>
    );
};

export default Simulador;
