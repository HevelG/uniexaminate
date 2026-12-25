import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Target, X } from 'lucide-react';
import GlowCard from '../components/GlowCard';
import RouteSelectorCard from '../components/RouteSelectorCard';
import SimulatorSuiteHeader from '../components/SimulatorSuiteHeader';
import ExamGoalBanner from '../components/dashboard/ExamGoalBanner';
import ExamReportsList from '../components/dashboard/ExamReportsList';
import PsychometricRadarChart from '../components/dashboard/PsychometricRadarChart';
import ScoreProgressionChart from '../components/dashboard/ScoreProgressionChart';
import StudyHeatmap42 from '../components/dashboard/StudyHeatmap42';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
    getStudentDashboard,
    syncPendingStudyQueue,
    updateStudentGoal,
} from '../services/examDashboardService';
import {
    buildSimulatorPath,
    extractApiErrorMessage,
} from '../data/examDashboardConfig';
import {
    ACTIVE_ROUTE_CHANGED_EVENT,
    getSelectedRouteStorageKey,
    resolveEffectiveSelectedRoute,
    writeSelectedRouteForUser,
} from '../utils/activeRouteStorage';
import { getSimuladorPalette } from '../utils/simuladorPalette';

const buildSyncNotice = (syncResult) => {
    if (!syncResult) return null;
    const dropped = syncResult.droppedCount || 0;
    const remaining = syncResult.remainingCount || 0;
    const firstDetail = syncResult.errors?.[0]?.detail || '';

    if (dropped > 0 && remaining > 0) {
        return {
            text: `No se pudieron sincronizar ${dropped} registro(s) (${firstDetail || 'error de validación'}) y quedan ${remaining} pendiente(s) por reintentar.`,
            hasPendingRetry: true,
        };
    }
    if (dropped > 0) {
        return {
            text: `No se pudieron sincronizar ${dropped} registro(s) guardado(s) sin conexión. ${firstDetail}`.trim(),
            hasPendingRetry: false,
        };
    }
    if (remaining > 0) {
        return {
            text: `Tienes ${remaining} registro(s) de estudio pendiente(s) de sincronizar; se enviarán automáticamente cuando mejore la conexión.`,
            hasPendingRetry: true,
        };
    }
    return null;
};

const StudentDashboard = () => {
    const { user } = useAuth();
    const { theme, palette } = useTheme();
    const isDark = theme === 'dark';
    const ui = useMemo(() => getSimuladorPalette(isDark), [isDark]);
    const navigate = useNavigate();

    const activeUserId = user?.id || '';
    const [routeSyncVersion, setRouteSyncVersion] = useState(0);
    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [syncNotice, setSyncNotice] = useState(null);
    const [retryingSync, setRetryingSync] = useState(false);
    const [savingGoal, setSavingGoal] = useState(false);

    const selectedRoute = useMemo(() => {
        void routeSyncVersion;
        return resolveEffectiveSelectedRoute({ user });
    }, [user, routeSyncVersion]);

    useEffect(() => {
        if (!activeUserId) return undefined;
        const expectedKey = getSelectedRouteStorageKey(activeUserId);
        const handleRouteChange = (event) => {
            if (!event?.detail?.userId || String(event.detail.userId) === String(activeUserId)) {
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
    }, [activeUserId]);

    const handleSelectRoute = useCallback(
        (universityId, areaId, originPoint = null) => {
            if (activeUserId && universityId && areaId) {
                writeSelectedRouteForUser(activeUserId, universityId, areaId, originPoint);
            }
        },
        [activeUserId]
    );

    const loadDashboard = useCallback(
        async ({ syncOffline = true } = {}) => {
            try {
                const data = await getStudentDashboard({
                    universityId: selectedRoute.universityId,
                    areaId: selectedRoute.areaId,
                });
                setError('');
                setDashboard(data);
                if (syncOffline) {
                    syncPendingStudyQueue()
                        .then(async (syncResult) => {
                            const nextNotice = buildSyncNotice(syncResult);
                            if (nextNotice) {
                                setSyncNotice(nextNotice);
                            } else if ((syncResult?.syncedCount || 0) > 0) {
                                setSyncNotice(null);
                            }
                            if (syncResult?.syncedCount > 0) {
                                try {
                                    const refreshed = await getStudentDashboard({
                                        universityId: selectedRoute.universityId,
                                        areaId: selectedRoute.areaId,
                                    });
                                    setDashboard(refreshed);
                                } catch {
                                    // Mantener estado previo si falla el refresco
                                }
                            }
                        })
                        .catch(() => {
                            // Ignorar errores inesperados de lectura local
                        });
                }
            } catch (err) {
                console.error('Error loading student dashboard:', err);
                setError('No pudimos cargar tu progreso de examen en este momento.');
            } finally {
                setLoading(false);
            }
        },
        [selectedRoute.universityId, selectedRoute.areaId]
    );

    useEffect(() => {
        document.title = 'Dashboard | UniEXAMínate';
        let cancelled = false;

        getStudentDashboard({
            universityId: selectedRoute.universityId,
            areaId: selectedRoute.areaId,
        })
            .then((data) => {
                if (cancelled) return;
                setError('');
                setDashboard(data);
            })
            .catch((err) => {
                if (cancelled) return;
                console.error('Error loading student dashboard:', err);
                setError('No pudimos cargar tu progreso de examen en este momento.');
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });

        syncPendingStudyQueue()
            .then(async (syncResult) => {
                if (cancelled) return;
                const nextNotice = buildSyncNotice(syncResult);
                if (nextNotice) {
                    setSyncNotice(nextNotice);
                } else if ((syncResult?.syncedCount || 0) > 0) {
                    setSyncNotice(null);
                }
                if (syncResult?.syncedCount > 0) {
                    try {
                        const refreshed = await getStudentDashboard({
                            universityId: selectedRoute.universityId,
                            areaId: selectedRoute.areaId,
                        });
                        if (!cancelled) setDashboard(refreshed);
                    } catch {
                        // Mantener estado previo si falla el refresco
                    }
                }
            })
            .catch(() => {
                // Ignorar errores inesperados de lectura local
            });

        return () => {
            cancelled = true;
        };
    }, [selectedRoute.universityId, selectedRoute.areaId]);

    const handleRetryPendingSync = async () => {
        setRetryingSync(true);
        try {
            const syncResult = await syncPendingStudyQueue();
            setSyncNotice(buildSyncNotice(syncResult));
            if (syncResult?.syncedCount > 0) {
                try {
                    const refreshed = await getStudentDashboard({
                        universityId: selectedRoute.universityId,
                        areaId: selectedRoute.areaId,
                    });
                    setDashboard(refreshed);
                } catch {
                    // Mantener estado previo
                }
            }
        } catch {
            // Mantener aviso actual
        } finally {
            setRetryingSync(false);
        }
    };

    const handleSaveGoal = async (goalPayload) => {
        setSavingGoal(true);
        try {
            await updateStudentGoal({
                ...goalPayload,
                target_university: selectedRoute.universityId,
                target_area_id: selectedRoute.areaId,
            });
            setError('');
            await loadDashboard({ syncOffline: false });
            return { ok: true };
        } catch (err) {
            console.error('Error saving study goal:', err);
            return {
                ok: false,
                error: extractApiErrorMessage(err, 'Verifica los datos de tu meta de estudio.', [
                    'target_area_id',
                    'target_university',
                    'daily_study_minutes',
                    'target_score_pct',
                    'exam_date',
                    'non_field_errors',
                ]),
            };
        } finally {
            setSavingGoal(false);
        }
    };

    const openSubjectPractice = useCallback(
        (subjectId) => {
            navigate(
                buildSimulatorPath({
                    university: selectedRoute.universityId,
                    area: selectedRoute.areaId,
                    subject: subjectId,
                    mode: 'practica_asignatura',
                })
            );
        },
        [navigate, selectedRoute.universityId, selectedRoute.areaId]
    );

    const openSubjectGuide = useCallback(
        (subjectId) => {
            navigate(
                buildSimulatorPath({
                    university: selectedRoute.universityId,
                    area: selectedRoute.areaId,
                    subject: subjectId,
                    tab: 'recursos',
                })
            );
        },
        [navigate, selectedRoute.universityId, selectedRoute.areaId]
    );

    const handleLaunchSuggestedAction = useCallback(
        (action) => {
            if (!action) {
                navigate(
                    buildSimulatorPath({
                        university: selectedRoute.universityId,
                        area: selectedRoute.areaId,
                    })
                );
                return;
            }
            if (action.target_route && action.target_route !== '/simulador') {
                navigate(action.target_route);
                return;
            }
            navigate(
                buildSimulatorPath({
                    university: action.university_id || selectedRoute.universityId,
                    area: action.area_id || selectedRoute.areaId,
                    subject: action.subject_id,
                    mode: action.mode || action.kind,
                })
            );
        },
        [navigate, selectedRoute.universityId, selectedRoute.areaId]
    );

    const handleOpenSuggestedGuide = useCallback(
        (action) => {
            if (!action?.subject_id) return;
            navigate(
                buildSimulatorPath({
                    university: action.university_id || selectedRoute.universityId,
                    area: action.area_id || selectedRoute.areaId,
                    subject: action.subject_id,
                    tab: 'recursos',
                })
            );
        },
        [navigate, selectedRoute.universityId, selectedRoute.areaId]
    );

    if (loading) {
        return (
            <main className="propedeutico-page eu-dashboard-page" style={ui.pageVars} data-palette={palette} data-theme={theme}>
                <SimulatorSuiteHeader title="Progreso en el Simulador de Examen" activeSection="dashboard" />
                <div className="eu-dash-skeleton eu-dash-skeleton--lg" />
                <div className="eu-dash-skeleton-grid">
                    <div className="eu-dash-skeleton" />
                    <div className="eu-dash-skeleton" />
                </div>
            </main>
        );
    }

    if (error || !dashboard) {
        return (
            <main className="propedeutico-page eu-dashboard-page" style={ui.pageVars} data-palette={palette} data-theme={theme}>
                <SimulatorSuiteHeader title="Progreso en el Simulador de Examen" activeSection="dashboard" />
                <GlowCard
                    data-proximity-glow
                    data-proximity-radius="260"
                    className="propedeutico-detail__card proximity-border-glow eu-dash-error-card"
                    style={{ '--sph-divider': ui.cardBorder }}
                >
                    <p>{error || 'Sin datos disponibles en este momento.'}</p>
                    <button
                        type="button"
                        onClick={() => {
                            setError('');
                            setLoading(true);
                            loadDashboard({ syncOffline: false });
                        }}
                        className="button eu-dash-btn-sm"
                    >
                        Reintentar
                    </button>
                </GlowCard>
            </main>
        );
    }

    const {
        student,
        goal,
        summary,
        radar,
        score_progression: scoreProgression = [],
        attempts_history: attemptsHistory = [],
        weak_topics: weakTopics = [],
        suggested_action: suggestedAction,
        engagement_history: engagementHistory,
    } = dashboard;

    const isSwitchingRoute = Boolean(
        goal?.target_university &&
            goal?.target_area_id &&
            (String(goal.target_university).toLowerCase() !== selectedRoute.universityId ||
                String(goal.target_area_id).toLowerCase() !== selectedRoute.areaId)
    );

    return (
        <main className="propedeutico-page eu-dashboard-page" style={ui.pageVars} data-palette={palette} data-theme={theme}>
            <SimulatorSuiteHeader title="Progreso en el Simulador de Examen" activeSection="dashboard" />

            <RouteSelectorCard
                ariaContextLabel="Dashboard"
                selectedUniversityId={selectedRoute.universityId}
                selectedAreaId={selectedRoute.areaId}
                onSelectRoute={handleSelectRoute}
            />

            {syncNotice && (
                <div role={syncNotice.hasPendingRetry ? 'status' : 'alert'} className="eu-dash-sync-banner">
                    <div className="eu-dash-sync-banner__text">
                        <AlertTriangle size={16} />
                        <span>{syncNotice.text}</span>
                    </div>
                    <div className="eu-dash-sync-banner__actions">
                        {syncNotice.hasPendingRetry && (
                            <button
                                type="button"
                                disabled={retryingSync}
                                onClick={handleRetryPendingSync}
                                className="button button--ghost eu-dash-btn-sm"
                                style={ui.ghostButtonStyle}
                            >
                                {retryingSync ? 'Reintentando...' : 'Reintentar'}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setSyncNotice(null)}
                            aria-label="Cerrar aviso"
                            className="eu-dash-icon-close"
                        >
                            <X size={15} />
                        </button>
                    </div>
                </div>
            )}

            <div className={`eu-dash-sections ${isSwitchingRoute ? 'is-syncing' : ''}`}>
                {/* Bloque 1: Meta de Examen + Siguiente Paso del Ciclo de Aprendizaje */}
                <ExamGoalBanner
                    key={`${selectedRoute.universityId}::${selectedRoute.areaId}`}
                    student={student}
                    goal={goal}
                    summary={summary}
                    examStructure={radar?.exam_structure}
                    suggestedAction={suggestedAction}
                    ui={ui}
                    savingGoal={savingGoal}
                    onSaveGoal={handleSaveGoal}
                    onLaunchSuggestedAction={handleLaunchSuggestedAction}
                    onOpenSuggestedGuide={handleOpenSuggestedGuide}
                />

                {/* Bloque 2: Mapa de tu Examen (Telaraña por Ruta + Qué estudiar por impacto) */}
                <GlowCard
                    data-proximity-glow
                    data-proximity-radius="320"
                    className="propedeutico-detail__card proximity-border-glow"
                    style={{ '--sph-divider': ui.cardBorder }}
                >
                    <div className="eu-dash-section-head">
                        <div>
                            <h2 className="eu-dash-section-title">
                                <Target size={18} aria-hidden="true" />
                                <span>Mapa de tu Examen</span>
                            </h2>
                        </div>
                    </div>

                    <PsychometricRadarChart
                        radar={radar}
                        weakTopics={weakTopics}
                        targetScorePct={goal?.target_score_pct || 80}
                        onPracticeSubject={openSubjectPractice}
                        onOpenGuide={openSubjectGuide}
                    />
                </GlowCard>

                {/* Bloque 3: Evolución de Puntajes + Constancia Simplificada */}
                <GlowCard
                    data-proximity-glow
                    data-proximity-radius="320"
                    className="propedeutico-detail__card proximity-border-glow"
                    style={{ '--sph-divider': ui.cardBorder }}
                >
                    <div className="eu-dash-two-col">
                        <ScoreProgressionChart
                            attempts={scoreProgression}
                            targetScorePct={goal?.target_score_pct || 80}
                            targetUniversity={selectedRoute.universityId || goal?.target_university || 'unam'}
                        />
                        <StudyHeatmap42 engagementHistory={engagementHistory} />
                    </div>
                </GlowCard>

                {/* Bloque 4: Reportes Expandibles de Exámenes Realizados */}
                <GlowCard
                    data-proximity-glow
                    data-proximity-radius="320"
                    className="propedeutico-detail__card proximity-border-glow"
                    style={{ '--sph-divider': ui.cardBorder }}
                >
                    <ExamReportsList
                        attemptsHistory={attemptsHistory}
                        fallbackUniversity={selectedRoute.universityId || goal?.target_university || 'unam'}
                        onPracticeSubject={openSubjectPractice}
                        onOpenGuide={openSubjectGuide}
                    />
                </GlowCard>
            </div>
        </main>
    );
};

export default StudentDashboard;
