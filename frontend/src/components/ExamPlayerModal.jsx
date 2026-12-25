import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    Award,
    BookOpen,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Clock,
    FileText,
    Flag,
    HelpCircle,
    RotateCcw,
    TrendingUp,
    XCircle,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { recordExamAttempt } from '../services/examDashboardService';
import ExamRichContent from './ExamRichContent';
import PrivateExamImage, { ExamMediaProvider } from './PrivateExamImage';

const getExamPlayerPalette = (isDark) => {
    const border = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(31, 36, 43, 0.14)';
    const strongBorder = isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(31, 36, 43, 0.22)';
    return {
        border,
        strongBorder,
        dialogStyle: isDark
            ? {
                  '--sph-surface': '#161b22',
                  '--sph-surface-muted': '#11161c',
                  '--sph-divider': border,
                  backgroundColor: '#161b22',
                  borderColor: strongBorder,
                  boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.72)',
              }
            : {
                  '--sph-surface': '#F8F8F8',
                  '--sph-surface-muted': '#E1E2E2',
                  '--sph-divider': border,
                  backgroundColor: '#F8F8F8',
                  borderColor: strongBorder,
              },
        badgeStyle: {
            backgroundColor: 'var(--sph-pill-bg)',
            color: 'var(--sph-primary)',
            borderColor: 'var(--sph-pill-border)',
        },
        timer: {
            normal: isDark
                ? {
                      backgroundColor: '#11161c',
                      borderColor: strongBorder,
                      color: '#f5f5f5',
                  }
                : {
                      backgroundColor: '#EAEBEB',
                      borderColor: strongBorder,
                      color: '#1f242b',
                  },
            warning: isDark
                ? {
                      backgroundColor: 'rgba(245, 158, 11, 0.16)',
                      borderColor: 'rgba(251, 191, 36, 0.58)',
                      color: '#fcd34d',
                  }
                : {
                      backgroundColor: 'rgba(245, 158, 11, 0.15)',
                      borderColor: 'rgba(217, 119, 6, 0.55)',
                      color: '#92400e',
                  },
            critical: isDark
                ? {
                      backgroundColor: 'rgba(239, 68, 68, 0.2)',
                      borderColor: 'rgba(248, 113, 113, 0.65)',
                      color: '#fca5a5',
                  }
                : {
                      backgroundColor: 'rgba(239, 68, 68, 0.14)',
                      borderColor: 'rgba(220, 38, 38, 0.55)',
                      color: '#b91c1c',
                  },
        },
        closeBtnStyle: isDark
            ? {
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  borderColor: strongBorder,
                  color: '#f5f5f5',
              }
            : {
                  backgroundColor: '#E1E2E2',
                  borderColor: strongBorder,
                  color: '#1f242b',
              },
        ghostBtnStyle: isDark
            ? {
                  color: 'var(--sph-text)',
                  borderColor: 'rgba(255, 255, 255, 0.24)',
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
              }
            : {
                  color: 'var(--sph-primary)',
                  borderColor: 'rgba(var(--sph-primary-rgb), 0.42)',
                  backgroundColor: 'rgba(var(--sph-primary-rgb), 0.04)',
              },
        flaggedBtnStyle: isDark
            ? {
                  backgroundColor: 'rgba(245, 158, 11, 0.18)',
                  borderColor: 'rgba(251, 191, 36, 0.6)',
                  color: '#fcd34d',
              }
            : {
                  backgroundColor: 'rgba(245, 158, 11, 0.15)',
                  borderColor: 'rgba(217, 119, 6, 0.58)',
                  color: '#92400e',
              },
        paneStyle: isDark
            ? { backgroundColor: '#11161c', borderColor: border }
            : { backgroundColor: '#EAEBEB', borderColor: border },
        optionBase: isDark
            ? {
                  backgroundColor: '#161b22',
                  borderColor: border,
                  color: '#e5e7eb',
              }
            : {
                  backgroundColor: '#F8F8F8',
                  borderColor: border,
                  color: '#1f242b',
              },
        optionSelected: isDark
            ? {
                  card: {
                      backgroundColor: 'rgba(255, 255, 255, 0.1)',
                      borderColor: 'rgba(255, 255, 255, 0.45)',
                      borderWidth: '2px',
                      color: '#ffffff',
                  },
                  letter: {
                      backgroundColor: '#d4d6d8',
                      borderColor: '#d4d6d8',
                      color: '#11161c',
                  },
                  tag: {
                      backgroundColor: 'rgba(255, 255, 255, 0.14)',
                      color: '#f5f5f5',
                      borderColor: 'rgba(255, 255, 255, 0.28)',
                  },
              }
            : {
                  card: {
                      backgroundColor: 'rgba(31, 36, 43, 0.08)',
                      borderColor: '#4b525e',
                      borderWidth: '2px',
                      color: '#1f242b',
                  },
                  letter: {
                      backgroundColor: '#4b525e',
                      borderColor: '#4b525e',
                      color: '#ffffff',
                  },
                  tag: {
                      backgroundColor: 'rgba(31, 36, 43, 0.1)',
                      color: '#1f242b',
                      borderColor: 'rgba(31, 36, 43, 0.28)',
                  },
              },
        optionCorrect: isDark
            ? {
                  card: {
                      backgroundColor: 'rgba(34, 197, 94, 0.16)',
                      borderColor: '#22c55e',
                      borderWidth: '2px',
                      color: '#f0fdf4',
                  },
                  letter: {
                      backgroundColor: '#22c55e',
                      borderColor: '#22c55e',
                      color: '#052e16',
                  },
                  tagColor: '#4ade80',
              }
            : {
                  card: {
                      backgroundColor: 'rgba(22, 163, 74, 0.11)',
                      borderColor: '#16a34a',
                      borderWidth: '2px',
                      color: '#14532d',
                  },
                  letter: {
                      backgroundColor: '#16a34a',
                      borderColor: '#16a34a',
                      color: '#ffffff',
                  },
                  tagColor: '#15803d',
              },
        optionWrong: isDark
            ? {
                  card: {
                      backgroundColor: 'rgba(239, 68, 68, 0.18)',
                      borderColor: '#f87171',
                      borderWidth: '2px',
                      color: '#fef2f2',
                  },
                  letter: {
                      backgroundColor: '#dc2626',
                      borderColor: '#f87171',
                      color: '#ffffff',
                  },
                  tagColor: '#fca5a5',
              }
            : {
                  card: {
                      backgroundColor: 'rgba(220, 38, 38, 0.09)',
                      borderColor: '#dc2626',
                      borderWidth: '2px',
                      color: '#7f1d1d',
                  },
                  letter: {
                      backgroundColor: '#dc2626',
                      borderColor: '#dc2626',
                      color: '#ffffff',
                  },
                  tagColor: '#b91c1c',
              },
        activeTabStyle: isDark
            ? {
                  backgroundColor: 'var(--sph-button-bg)',
                  borderColor: 'var(--sph-pill-border)',
                  color: '#ffffff',
              }
            : {
                  backgroundColor: 'var(--sph-button-bg)',
                  borderColor: 'var(--sph-button-bg)',
                  color: '#ffffff',
              },
        inactiveTabStyle: isDark
            ? {
                  backgroundColor: '#161b22',
                  borderColor: strongBorder,
                  color: '#d4d6d8',
              }
            : {
                  backgroundColor: '#F8F8F8',
                  borderColor: strongBorder,
                  color: '#4b525e',
              },
        saveBanners: {
            saved: isDark
                ? {
                      backgroundColor: 'rgba(34, 197, 94, 0.15)',
                      borderColor: 'rgba(74, 222, 128, 0.45)',
                      color: '#4ade80',
                  }
                : {
                      backgroundColor: 'rgba(22, 163, 74, 0.11)',
                      borderColor: 'rgba(22, 163, 74, 0.35)',
                      color: '#15803d',
                  },
            saving: {
                backgroundColor: 'var(--sph-pill-bg)',
                borderColor: 'var(--sph-pill-border)',
                color: 'var(--sph-primary)',
            },
            error: isDark
                ? {
                      backgroundColor: 'rgba(239, 68, 68, 0.16)',
                      borderColor: 'rgba(248, 113, 113, 0.48)',
                      color: '#fca5a5',
                  }
                : {
                      backgroundColor: 'rgba(220, 38, 38, 0.1)',
                      borderColor: 'rgba(220, 38, 38, 0.38)',
                      color: '#b91c1c',
                  },
        },
    };
};

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const PENDING_EXAM_ATTEMPT_KEY = 'eu:pending-exam-attempt';

const formatClock = (totalSeconds) => {
    const safe = Math.max(0, Math.floor(totalSeconds || 0));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const cleanQuestionTopic = (rawTopic) => {
    const text = String(rawTopic || '').trim();
    if (!text) return '';
    return text
        .replace(/^\s*\d+(?:\.\d+)*\.?\s*-\s*/, '')
        .replace(/\.+$/, '')
        .trim();
};

const formatQuestionTopicEntry = (question) => {
    const subj = String(question?.assignedSubjectName || question?.subjectName || '').trim();
    const topic = cleanQuestionTopic(question?.topic);
    if (subj && topic && subj.toLowerCase() !== topic.toLowerCase()) {
        return `${subj} · ${topic}`;
    }
    return subj || topic;
};

const computeResultsSummary = (questions, answers, flagged = {}) => {
    if (!questions || questions.length === 0) return null;
    let correctCount = 0;
    const bySubject = {};
    const missedTopicsSet = new Set();

    for (const q of questions) {
        const userAns = answers[q.id];
        const isCorrect = userAns === q.correctIndex;
        if (isCorrect) {
            correctCount += 1;
        }
        if (!isCorrect || Boolean(flagged[q.id])) {
            const topicEntry = formatQuestionTopicEntry(q);
            if (topicEntry) missedTopicsSet.add(topicEntry);
        }

        const subjId = q.assignedSubjectId || q.subjectId || 'general';
        const subjName = q.assignedSubjectName || q.subjectName || subjId;
        if (!bySubject[subjId]) {
            bySubject[subjId] = { id: subjId, name: subjName, correct: 0, total: 0 };
        }
        bySubject[subjId].total += 1;
        if (isCorrect) bySubject[subjId].correct += 1;
    }

    const totalQuestions = questions.length;
    const scorePercent = Math.round((correctCount / totalQuestions) * 1000) / 10;
    const equivalent120 = Math.round((correctCount / totalQuestions) * 120);
    const subjectBreakdown = Object.values(bySubject)
        .map((item) => ({
            ...item,
            percent: Math.round((item.correct / item.total) * 1000) / 10,
        }))
        .sort((a, b) => a.percent - b.percent);

    return {
        totalQuestions,
        correctCount,
        scorePercent,
        equivalent120,
        subjectBreakdown,
        weakTopics: Array.from(missedTopicsSet),
    };
};

const WeakTopicsPanel = ({ weakTopics, isDark }) => {
    if (!weakTopics || weakTopics.length === 0) return null;
    return (
        <div className="exam-player__weak-topics">
            <h4 style={{ color: isDark ? '#fcd34d' : '#92400e' }}>
                Temas detectados para reforzar ({weakTopics.length})
            </h4>
            <div className="exam-player__topic-chips">
                {weakTopics.map((topic) => (
                    <span
                        key={topic}
                        style={{
                            backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : 'rgba(245, 158, 11, 0.12)',
                            borderColor: isDark ? 'rgba(251, 191, 36, 0.4)' : 'rgba(217, 119, 6, 0.35)',
                        }}
                    >
                        {topic}
                    </span>
                ))}
            </div>
        </div>
    );
};

/**
 * Reloj aislado para que el tic por segundo no re-renderice el mapa completo de reactivos.
 * Calcula el tiempo transcurrido contra Date.now() para evitar throttling en segundo plano.
 */
const ExamTimer = React.memo(
    ({ sessionId, sessionStartRef, timedMode, durationLimitSeconds, isActive, frozenElapsedSeconds, onTimeExpired }) => {
        const [elapsed, setElapsed] = useState(0);
        const expiredForSessionRef = useRef(null);
        const onTimeExpiredRef = useRef(onTimeExpired);

        useEffect(() => {
            onTimeExpiredRef.current = onTimeExpired;
        }, [onTimeExpired]);

        useEffect(() => {
            if (!isActive) return undefined;
            if (sessionStartRef.current === null) {
                sessionStartRef.current = Date.now();
            }

            const syncElapsed = () => {
                const startMs = sessionStartRef.current ?? Date.now();
                const secs = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
                setElapsed(secs);
                if (
                    timedMode &&
                    durationLimitSeconds > 0 &&
                    secs >= durationLimitSeconds &&
                    expiredForSessionRef.current !== sessionId
                ) {
                    expiredForSessionRef.current = sessionId;
                    onTimeExpiredRef.current?.();
                }
            };

            syncElapsed();
            const timerId = window.setInterval(syncElapsed, 500);
            document.addEventListener('visibilitychange', syncElapsed);

            return () => {
                window.clearInterval(timerId);
                document.removeEventListener('visibilitychange', syncElapsed);
            };
        }, [isActive, sessionId, sessionStartRef, timedMode, durationLimitSeconds]);

        const effectiveElapsed = isActive ? elapsed : frozenElapsedSeconds;
        const displaySeconds = timedMode ? Math.max(0, durationLimitSeconds - effectiveElapsed) : effectiveElapsed;
        const isCritical = timedMode && displaySeconds <= 60;
        const isWarning = timedMode && !isCritical && displaySeconds <= 180;
        const { theme } = useTheme();
        const isDark = theme === 'dark';
        const palette = getExamPlayerPalette(isDark);
        const timerStyle = isCritical
            ? palette.timer.critical
            : isWarning
              ? palette.timer.warning
              : palette.timer.normal;

        return (
            <div
                className={`exam-player__timer ${isWarning ? 'is-warning' : ''} ${isCritical ? 'is-critical' : ''}`}
                style={timerStyle}
                title={timedMode ? 'Tiempo restante proporcional' : 'Tiempo transcurrido'}
            >
                <Clock
                    size={15}
                    style={{
                        color: isCritical || isWarning ? 'currentColor' : 'var(--sph-primary)',
                    }}
                />
                <span>
                    {timedMode ? (
                        <>
                            <small style={{ color: 'currentColor', opacity: 0.86 }}>
                                {isCritical ? 'Tiempo Crítico:' : 'Tiempo Restante:'}
                            </small>{' '}
                            {formatClock(displaySeconds)}
                        </>
                    ) : (
                        <>
                            {formatClock(displaySeconds)}{' '}
                            <small style={{ color: 'currentColor', opacity: 0.86 }}>sin límite</small>
                        </>
                    )}
                </span>
            </div>
        );
    }
);

const ExamPlayerContent = ({
    session,
    isAuthenticated,
    isPausedByChildModal = false,
    getSubjectPdfInfo,
    onClose,
    onOpenSubjectPdf,
    onOpenLogin,
    onGoToDashboard,
    onRestartSession,
    onSessionCompleted,
}) => {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const ui = getExamPlayerPalette(isDark);
    const questions = useMemo(() => session?.questions || [], [session]);
    const [phase, setPhase] = useState('active'); // 'active' | 'results'
    const [currentIdx, setCurrentIdx] = useState(0);
    const [answers, setAnswers] = useState({});
    const [flagged, setFlagged] = useState({});
    const [revealed, setRevealed] = useState({});
    const [finalElapsedSeconds, setFinalElapsedSeconds] = useState(0);
    const [confirmExit, setConfirmExit] = useState(false);
    const [confirmSubmitEarly, setConfirmSubmitEarly] = useState(false);
    const [reviewFilter, setReviewFilter] = useState('all'); // 'all' | 'incorrect' | 'flagged'
    const [collapsedReadings, setCollapsedReadings] = useState({});
    const [saveState, setSaveState] = useState({ status: 'idle', message: '' });

    const sessionStartRef = useRef(null);
    const hasSubmittedAttemptRef = useRef(null);
    const finalizeRef = useRef(null);

    useEffect(() => {
        if (sessionStartRef.current === null) {
            sessionStartRef.current = Date.now();
        }
    }, []);

    useEffect(() => {
        if (!session || phase !== 'active') {
            delete document.body.dataset.examActive;
            return undefined;
        }
        document.body.dataset.examActive = 'true';
        return () => {
            delete document.body.dataset.examActive;
        };
    }, [session, phase]);

    const answeredCount = useMemo(
        () => questions.filter((q) => answers[q.id] !== undefined).length,
        [questions, answers]
    );
    const flaggedCount = useMemo(
        () => questions.filter((q) => Boolean(flagged[q.id])).length,
        [questions, flagged]
    );
    const unansweredCount = questions.length - answeredCount;

    // Solo calcula resultados cuando el examen finaliza (evita cómputo en cada clic mientras está activo)
    const resultsSummary = useMemo(
        () => (phase === 'results' && session ? computeResultsSummary(questions, answers, flagged) : null),
        [phase, session, questions, answers, flagged]
    );

    const buildAttemptPayload = useCallback(
        (summary, durationSecs) => ({
            exam_mode: session.examMode,
            university_id: session.universityId || 'unam',
            area_id: session.areaId || 'area-1',
            subject_id: session.subjectId || '',
            title: session.title,
            total_questions: summary.totalQuestions,
            correct_answers: summary.correctCount,
            duration_seconds: Math.max(1, durationSecs),
            timed_mode: session.timedMode,
            subject_breakdown: summary.subjectBreakdown.map(({ id, name, correct, total }) => ({
                id,
                name,
                correct,
                total,
            })),
            weak_topics: summary.weakTopics,
        }),
        [session]
    );

    const persistAttemptToBackend = useCallback(
        async (summary, durationSecsOverride) => {
            if (!isAuthenticated || !summary || !session) return;
            const durationSecs = Math.max(1, durationSecsOverride ?? finalElapsedSeconds ?? 1);
            setSaveState({ status: 'saving', message: 'Guardando resultado en tu Dashboard...' });
            try {
                await recordExamAttempt(buildAttemptPayload(summary, durationSecs));
                setSaveState({
                    status: 'saved',
                    message: 'Resultado sincronizado con tu perfil psicométrico y Dashboard.',
                });
            } catch (err) {
                console.error('Error saving exam attempt:', err);
                setSaveState({
                    status: 'error',
                    message: 'No se pudo conectar al servidor ahora (puedes reintentar guardar).',
                });
            }
        },
        [isAuthenticated, session, finalElapsedSeconds, buildAttemptPayload]
    );

    const finalizeAndGrade = useCallback(
        (force = false) => {
            if (!session || questions.length === 0) return;
            if (!force && unansweredCount > 0) {
                setConfirmSubmitEarly(true);
                return;
            }
            const summary = computeResultsSummary(questions, answers, flagged);
            const rawElapsed = Math.max(1, Math.floor((Date.now() - sessionStartRef.current) / 1000));
            const durationSecs =
                session.timedMode && session.durationLimitSeconds > 0
                    ? Math.min(rawElapsed, session.durationLimitSeconds)
                    : rawElapsed;

            setFinalElapsedSeconds(durationSecs);
            setConfirmExit(false);
            setConfirmSubmitEarly(false);
            setPhase('results');

            if (typeof onSessionCompleted === 'function') {
                const flaggedBySubject = {};
                for (const q of questions) {
                    if (!flagged[q.id]) continue;
                    const subjId = q.assignedSubjectId || q.subjectId || '';
                    if (!subjId) continue;
                    flaggedBySubject[subjId] = (flaggedBySubject[subjId] || 0) + 1;
                }
                onSessionCompleted({
                    examMode: session.examMode,
                    universityId: session.universityId,
                    areaId: session.areaId,
                    subjectId: session.subjectId || '',
                    flaggedBySubject,
                });
            }

            if (isAuthenticated && summary) {
                hasSubmittedAttemptRef.current = session.sessionId;
                try {
                    window.sessionStorage.removeItem(PENDING_EXAM_ATTEMPT_KEY);
                } catch {
                    // Ignora errores de almacenamiento restringido
                }
                persistAttemptToBackend(summary, durationSecs);
            }
        },
        [session, questions, answers, flagged, unansweredCount, isAuthenticated, persistAttemptToBackend, onSessionCompleted]
    );

    useEffect(() => {
        finalizeRef.current = () => finalizeAndGrade(true);
    }, [finalizeAndGrade]);
    const handleTimeExpired = useCallback(() => {
        finalizeRef.current?.();
    }, []);

    // Si un invitado termina el examen e inicia sesión sin cerrar este modal, guarda automáticamente
    useEffect(() => {
        if (!session || phase !== 'results' || !isAuthenticated || !resultsSummary) return;
        if (hasSubmittedAttemptRef.current === session.sessionId) return;

        hasSubmittedAttemptRef.current = session.sessionId;
        try {
            window.sessionStorage.removeItem(PENDING_EXAM_ATTEMPT_KEY);
        } catch {
            // Ignora errores de almacenamiento restringido
        }
        persistAttemptToBackend(resultsSummary, finalElapsedSeconds);
    }, [isAuthenticated, phase, session, resultsSummary, finalElapsedSeconds, persistAttemptToBackend]);

    const handleCloseCleanly = useCallback(() => {
        if (phase === 'results' && !isAuthenticated) {
            try {
                window.sessionStorage.removeItem(PENDING_EXAM_ATTEMPT_KEY);
            } catch {
                // Ignora errores de almacenamiento restringido
            }
        }
        onClose();
    }, [phase, isAuthenticated, onClose]);

    const handleAttemptClose = useCallback(() => {
        if (phase === 'active' && answeredCount > 0 && !confirmExit) {
            setConfirmExit(true);
            return;
        }
        handleCloseCleanly();
    }, [phase, answeredCount, confirmExit, handleCloseCleanly]);

    // Navegación con teclado (A-D / 1-4 / Flechas) y Escape seguro; pausado si hay modal hijo abierto
    useEffect(() => {
        if (!session || isPausedByChildModal) return undefined;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                if (confirmExit || confirmSubmitEarly) {
                    setConfirmExit(false);
                    setConfirmSubmitEarly(false);
                    return;
                }
                handleAttemptClose();
                return;
            }
            if (phase !== 'active') return;
            if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
            const currentQ = questions[currentIdx];
            if (!currentQ) return;

            const key = e.key.toLowerCase();
            const mapLetter = { a: 0, '1': 0, b: 1, '2': 1, c: 2, '3': 2, d: 3, '4': 3 };
            if (key in mapLetter) {
                const idx = mapLetter[key];
                if (!revealed[currentQ.id]) {
                    setAnswers((prev) => ({ ...prev, [currentQ.id]: idx }));
                }
            } else if (e.key === 'ArrowRight' && currentIdx < questions.length - 1) {
                setCurrentIdx((prev) => prev + 1);
            } else if (e.key === 'ArrowLeft' && currentIdx > 0) {
                setCurrentIdx((prev) => prev - 1);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [session, isPausedByChildModal, phase, currentIdx, questions, revealed, confirmExit, confirmSubmitEarly, handleAttemptClose]);

    if (!session || questions.length === 0) return null;

    const currentQuestion = questions[currentIdx] || questions[0];
    const selectedOption = answers[currentQuestion.id];
    const isCurrentRevealed = Boolean(revealed[currentQuestion.id]);
    const currentPdfInfo =
        onOpenSubjectPdf && currentQuestion.guideSubjectId
            ? getSubjectPdfInfo
                ? getSubjectPdfInfo(currentQuestion.guideSubjectId)
                : { hasIndividualPdf: true, hasFallbackGuide: true }
            : null;

    const handleSelectOption = (optionIndex) => {
        if (isCurrentRevealed) return;
        setAnswers((prev) => ({ ...prev, [currentQuestion.id]: optionIndex }));
    };

    const handleToggleFlag = () => {
        setFlagged((prev) => ({ ...prev, [currentQuestion.id]: !prev[currentQuestion.id] }));
    };

    const handleRevealCurrent = () => {
        if (!session.instantFeedbackAllowed) return;
        setRevealed((prev) => ({ ...prev, [currentQuestion.id]: true }));
    };

    const handleGuestLoginClick = () => {
        if (!onOpenLogin) return;
        const pendingPayload = resultsSummary
            ? buildAttemptPayload(resultsSummary, finalElapsedSeconds)
            : null;
        onOpenLogin(pendingPayload);
    };

    const filteredReviewQuestions =
        reviewFilter === 'incorrect'
            ? questions.filter((q) => answers[q.id] !== q.correctIndex)
            : reviewFilter === 'flagged'
              ? questions.filter((q) => Boolean(flagged[q.id]))
              : questions;

    const answeredPct = questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

    return (
        <div className="qr-modal is-open exam-player-modal-wrap" onClick={handleAttemptClose}>
            <div className="qr-modal__backdrop" />
            <div
                className="qr-modal__dialog exam-player-modal"
                style={ui.dialogStyle}
                role="dialog"
                aria-modal="true"
                aria-label={session.title}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header fijo del Reproductor */}
                <header className="exam-player__header" style={{ borderBottomColor: ui.border }}>
                    <div className="exam-player__title-group">
                        <h2>{session.title}</h2>
                    </div>

                    <div className="exam-player__controls">
                        {session.timedMode && (
                            <ExamTimer
                                key={session.sessionId}
                                sessionId={session.sessionId}
                                sessionStartRef={sessionStartRef}
                                timedMode={session.timedMode}
                                durationLimitSeconds={session.durationLimitSeconds}
                                isActive={phase === 'active'}
                                frozenElapsedSeconds={finalElapsedSeconds}
                                onTimeExpired={handleTimeExpired}
                            />
                        )}
                        <button
                            type="button"
                            className="exam-player__close-btn hover:!border-red-500/60 hover:!text-red-600 dark:hover:!border-red-400/60 dark:hover:!text-red-300"
                            style={ui.closeBtnStyle}
                            onClick={handleAttemptClose}
                            aria-label="Salir del examen"
                        >
                            Salir
                        </button>
                    </div>
                </header>

                {/* Barra de progreso superior */}
                {phase === 'active' && (
                    <div
                        role="progressbar"
                        aria-label="Progreso de reactivos respondidos"
                        aria-valuenow={answeredCount}
                        aria-valuemin={0}
                        aria-valuemax={questions.length}
                        style={{
                            width: '100%',
                            height: '7px',
                            borderRadius: '999px',
                            backgroundColor: isDark ? 'rgba(255, 255, 255, 0.1)' : '#E1E2E2',
                            overflow: 'hidden',
                            flexShrink: 0,
                        }}
                    >
                        <div
                            style={{
                                width: `${answeredPct}%`,
                                height: '100%',
                                borderRadius: '999px',
                                backgroundColor: isDark ? 'var(--sph-accent)' : 'var(--sph-accent-mid)',
                                transition: 'width 0.25s ease',
                            }}
                        />
                    </div>
                )}

                {/* Banner de confirmación al salir o entregar incompleto */}
                {(confirmExit || confirmSubmitEarly) && (
                    <div
                        className="exam-player__confirm-bar"
                        style={{
                            backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : 'rgba(245, 158, 11, 0.13)',
                            borderColor: isDark ? 'rgba(251, 191, 36, 0.45)' : 'rgba(217, 119, 6, 0.45)',
                        }}
                    >
                        <div className="exam-player__confirm-text">
                            <AlertTriangle size={16} style={{ color: isDark ? '#fcd34d' : '#92400e', flexShrink: 0 }} />
                            <span>
                                {confirmExit
                                    ? 'Tienes respuestas marcadas en esta sesión. Si sales ahora sin finalizar, no se guardarán.'
                                    : `Aún tienes ${unansweredCount} reactivo(s) sin responder. ¿Deseas finalizar y calificar?`}
                            </span>
                        </div>
                        <div className="exam-player__confirm-actions">
                            <button
                                type="button"
                                className="button button--ghost"
                                style={ui.ghostBtnStyle}
                                onClick={() => {
                                    setConfirmExit(false);
                                    setConfirmSubmitEarly(false);
                                }}
                            >
                                Seguir en examen
                            </button>
                            <button
                                type="button"
                                className="button"
                                onClick={() => (confirmExit ? handleCloseCleanly() : finalizeAndGrade(true))}
                            >
                                {confirmExit ? 'Salir sin guardar' : 'Finalizar y calificar'}
                            </button>
                        </div>
                    </div>
                )}

                {/* CUERPO ACTIVO DEL EXAMEN */}
                {phase === 'active' && (
                    <div className="exam-player__body">
                        {/* Pregunta principal */}
                        <section className="exam-player__question-pane" style={ui.paneStyle}>
                            <div className="exam-player__q-meta">
                                <span
                                    className="exam-player__q-number"
                                    style={{ color: 'var(--sph-primary)' }}
                                >
                                    Reactivo {currentIdx + 1} de {questions.length}
                                </span>
                                <span className="exam-player__q-subject">
                                    {formatQuestionTopicEntry(currentQuestion)}
                                </span>
                            </div>

                            {Boolean(currentQuestion.readingText || currentQuestion.readingTitle) && (() => {
                                const readingCollapseKey =
                                    currentQuestion.readingTitle ||
                                    String(currentQuestion.readingText || '').slice(0, 64) ||
                                    currentQuestion.id;
                                const isReadingCollapsed = Boolean(collapsedReadings[readingCollapseKey]);
                                return (
                                    <div className="exam-player__reading-card">
                                        <div className="exam-player__reading-head">
                                            <span className="exam-player__reading-title">
                                                <BookOpen size={15} />
                                                <span>{currentQuestion.readingTitle || 'Lectura de apoyo'}</span>
                                            </span>
                                            <button
                                                type="button"
                                                className="exam-player__reading-toggle"
                                                onClick={() =>
                                                    setCollapsedReadings((prev) => ({
                                                        ...prev,
                                                        [readingCollapseKey]: !prev[readingCollapseKey],
                                                    }))
                                                }
                                                aria-expanded={!isReadingCollapsed}
                                            >
                                                <span>{isReadingCollapsed ? 'Mostrar lectura' : 'Ocultar lectura'}</span>
                                                {isReadingCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                                            </button>
                                        </div>
                                        {!isReadingCollapsed && currentQuestion.readingText && (
                                            <div className="exam-player__reading-body">
                                                <ExamRichContent
                                                    text={currentQuestion.readingText}
                                                    subjectId={currentQuestion.subjectId}
                                                />
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}

                            {(currentQuestion.stem || !currentQuestion.stemImageUrl) && (
                                <h3 className="exam-player__stem">
                                    <ExamRichContent
                                        text={currentQuestion.stem}
                                        subjectId={currentQuestion.subjectId}
                                    />
                                </h3>
                            )}

                            {currentQuestion.stemImageUrl && (
                                <PrivateExamImage
                                    src={currentQuestion.stemImageUrl}
                                    alt={`Ilustración del reactivo ${currentIdx + 1}`}
                                    variant="stem"
                                />
                            )}

                            <div className="exam-player__options" role="radiogroup" aria-label="Opciones de respuesta">
                                {currentQuestion.options.map((optionText, idx) => {
                                    const isSelected = selectedOption === idx;
                                    const isCorrectOption = idx === currentQuestion.correctIndex;
                                    let statusClass = '';
                                    let cardStyle = ui.optionBase;
                                    let letterStyle = isDark
                                        ? {
                                              backgroundColor: 'rgba(255, 255, 255, 0.08)',
                                              borderColor: ui.strongBorder,
                                              color: '#e5e7eb',
                                          }
                                        : {
                                              backgroundColor: '#E1E2E2',
                                              borderColor: ui.strongBorder,
                                              color: '#1f242b',
                                          };
                                    let statusTag = null;

                                    if (isCurrentRevealed) {
                                        if (isCorrectOption) {
                                            statusClass = 'is-correct';
                                            cardStyle = ui.optionCorrect.card;
                                            letterStyle = ui.optionCorrect.letter;
                                            statusTag = (
                                                <span
                                                    style={{
                                                        marginLeft: 'auto',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '0.3rem',
                                                        fontSize: '0.74rem',
                                                        fontWeight: 800,
                                                        color: ui.optionCorrect.tagColor,
                                                        flexShrink: 0,
                                                        paddingTop: '2px',
                                                    }}
                                                >
                                                    <CheckCircle2 size={16} />
                                                    <span>Correcta</span>
                                                </span>
                                            );
                                        } else if (isSelected && !isCorrectOption) {
                                            statusClass = 'is-wrong';
                                            cardStyle = ui.optionWrong.card;
                                            letterStyle = ui.optionWrong.letter;
                                            statusTag = (
                                                <span
                                                    style={{
                                                        marginLeft: 'auto',
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: '0.3rem',
                                                        fontSize: '0.74rem',
                                                        fontWeight: 800,
                                                        color: ui.optionWrong.tagColor,
                                                        flexShrink: 0,
                                                        paddingTop: '2px',
                                                    }}
                                                >
                                                    <XCircle size={16} />
                                                    <span>Incorrecta</span>
                                                </span>
                                            );
                                        }
                                    } else if (isSelected) {
                                        statusClass = 'is-selected';
                                        cardStyle = ui.optionSelected.card;
                                        letterStyle = ui.optionSelected.letter;
                                    }

                                    const optionImageUrl = Array.isArray(currentQuestion.optionImageUrls)
                                        ? currentQuestion.optionImageUrls[idx]
                                        : null;

                                    return (
                                        <button
                                            key={idx}
                                            type="button"
                                            role="radio"
                                            aria-checked={isSelected}
                                            onClick={() => handleSelectOption(idx)}
                                            className={`exam-player__option ${statusClass}`}
                                            style={cardStyle}
                                        >
                                            <span className="exam-player__option-letter" style={letterStyle}>
                                                {OPTION_LETTERS[idx]}
                                            </span>
                                            <span className="exam-player__option-body">
                                                {optionText ? (
                                                    <span className="exam-player__option-text">
                                                        <ExamRichContent
                                                            text={optionText}
                                                            subjectId={currentQuestion.subjectId}
                                                        />
                                                    </span>
                                                ) : (
                                                    !optionImageUrl && <span className="exam-player__option-text" />
                                                )}
                                                {optionImageUrl && (
                                                    <PrivateExamImage
                                                        src={optionImageUrl}
                                                        alt={`Gráfico de opción ${OPTION_LETTERS[idx]}`}
                                                        variant="option"
                                                    />
                                                )}
                                            </span>
                                            {statusTag}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Explicación inmediata en Diagnóstico / Práctica */}
                            {isCurrentRevealed && (
                                <div
                                    className={`exam-player__feedback ${
                                        selectedOption === currentQuestion.correctIndex ? 'is-ok' : 'is-review'
                                    }`}
                                    style={
                                        selectedOption === currentQuestion.correctIndex
                                            ? {
                                                  backgroundColor: isDark
                                                      ? 'rgba(34, 197, 94, 0.14)'
                                                      : 'rgba(22, 163, 74, 0.1)',
                                                  borderColor: isDark
                                                      ? 'rgba(74, 222, 128, 0.45)'
                                                      : 'rgba(22, 163, 74, 0.38)',
                                              }
                                            : {
                                                  backgroundColor: isDark
                                                      ? 'rgba(245, 158, 11, 0.14)'
                                                      : 'rgba(245, 158, 11, 0.12)',
                                                  borderColor: isDark
                                                      ? 'rgba(251, 191, 36, 0.45)'
                                                      : 'rgba(217, 119, 6, 0.42)',
                                              }
                                    }
                                >
                                    <div className="exam-player__feedback-head">
                                        {selectedOption === currentQuestion.correctIndex ? (
                                            <>
                                                <CheckCircle2
                                                    size={18}
                                                    style={{ color: isDark ? '#4ade80' : '#16a34a', flexShrink: 0 }}
                                                />
                                                <strong>¡Respuesta correcta!</strong>
                                            </>
                                        ) : (
                                            <>
                                                <HelpCircle
                                                    size={18}
                                                    style={{ color: isDark ? '#fcd34d' : '#92400e', flexShrink: 0 }}
                                                />
                                                <strong>
                                                    Respuesta correcta: {OPTION_LETTERS[currentQuestion.correctIndex]}
                                                </strong>
                                            </>
                                        )}
                                    </div>
                                    {currentQuestion.explanation && (
                                        <p>
                                            <ExamRichContent
                                                text={currentQuestion.explanation}
                                                subjectId={currentQuestion.subjectId}
                                            />
                                        </p>
                                    )}
                                    {currentQuestion.explanationImageUrl && (
                                        <PrivateExamImage
                                            src={currentQuestion.explanationImageUrl}
                                            alt="Esquema explicativo del reactivo"
                                            variant="explanation"
                                        />
                                    )}
                                    {cleanQuestionTopic(currentQuestion.topic) &&
                                        cleanQuestionTopic(currentQuestion.topic).toLowerCase() !==
                                            String(
                                                currentQuestion.assignedSubjectName || currentQuestion.subjectName || ''
                                            )
                                                .trim()
                                                .toLowerCase() &&
                                        !String(currentQuestion.explanation || '').includes('Tema evaluado:') && (
                                            <p
                                                style={{
                                                    marginTop: '0.35rem',
                                                    fontSize: '0.78rem',
                                                    opacity: 0.88,
                                                }}
                                            >
                                                <strong>Tema a repasar:</strong>{' '}
                                                {formatQuestionTopicEntry(currentQuestion)}
                                            </p>
                                        )}
                                    {currentPdfInfo && (currentPdfInfo.hasIndividualPdf || currentPdfInfo.hasFallbackGuide) && (
                                        <button
                                            type="button"
                                            className="button button--ghost exam-player__pdf-btn"
                                            style={ui.ghostBtnStyle}
                                            onClick={() => onOpenSubjectPdf(currentQuestion.guideSubjectId)}
                                        >
                                            <FileText size={15} />
                                            <span>
                                                {currentPdfInfo.hasIndividualPdf
                                                    ? 'Repasar este tema en Guía PDF'
                                                    : 'Abrir Guía Completa del área (sin ficha individual)'}
                                            </span>
                                        </button>
                                    )}
                                </div>
                            )}

                            {/* Pie de navegación del reactivo */}
                            <div className="exam-player__q-footer" style={{ borderTopColor: ui.border }}>
                                <div className="exam-player__q-footer-left">
                                    <div className="exam-player__flag-wrap">
                                        <button
                                            type="button"
                                            onClick={handleToggleFlag}
                                            className={`button button--ghost ${flagged[currentQuestion.id] ? 'is-flagged-btn' : ''}`}
                                            style={flagged[currentQuestion.id] ? ui.flaggedBtnStyle : ui.ghostBtnStyle}
                                            aria-describedby="exam-flag-tooltip"
                                        >
                                            <Flag size={15} />
                                            <span>{flagged[currentQuestion.id] ? 'Desmarcar' : 'Marcar duda'}</span>
                                        </button>
                                        <div
                                            id="exam-flag-tooltip"
                                            role="tooltip"
                                            className="exam-player__tooltip"
                                            style={
                                                isDark
                                                    ? {
                                                          backgroundColor: '#0e1116',
                                                          borderColor: 'rgba(255, 255, 255, 0.22)',
                                                          color: '#f5f5f5',
                                                      }
                                                    : {
                                                          backgroundColor: '#1f242b',
                                                          borderColor: 'rgba(31, 36, 43, 0.25)',
                                                          color: '#ffffff',
                                                      }
                                            }
                                        >
                                            Marca esta pregunta para volver a revisarla antes de entregar y no perder tiempo. Además, guarda el tema para repasarlo después en tu Dashboard y en Práctica por Asignatura.
                                        </div>
                                    </div>

                                    {session.instantFeedbackAllowed && !isCurrentRevealed && (
                                        <button
                                            type="button"
                                            disabled={selectedOption === undefined}
                                            onClick={handleRevealCurrent}
                                            className="button button--ghost"
                                            style={{
                                                ...(selectedOption === undefined
                                                    ? ui.ghostBtnStyle
                                                    : {
                                                          color: 'var(--sph-primary)',
                                                          borderColor: 'var(--sph-pill-border)',
                                                          backgroundColor: 'var(--sph-pill-bg)',
                                                      }),
                                                ...(selectedOption === undefined
                                                    ? { opacity: 0.42, cursor: 'not-allowed' }
                                                    : {}),
                                            }}
                                        >
                                            <BookOpen size={15} />
                                            <span>Verificar respuesta</span>
                                        </button>
                                    )}
                                </div>

                                <div className="exam-player__q-footer-right">
                                    <button
                                        type="button"
                                        disabled={currentIdx === 0}
                                        onClick={() => setCurrentIdx((p) => Math.max(0, p - 1))}
                                        className="button button--ghost"
                                        style={{
                                            ...ui.ghostBtnStyle,
                                            ...(currentIdx === 0 ? { opacity: 0.42, cursor: 'not-allowed' } : {}),
                                        }}
                                    >
                                        <ArrowLeft size={15} />
                                        <span>Anterior</span>
                                    </button>
                                    {currentIdx < questions.length - 1 ? (
                                        <button
                                            type="button"
                                            onClick={() => setCurrentIdx((p) => Math.min(questions.length - 1, p + 1))}
                                            className="button"
                                        >
                                            <span>Siguiente</span>
                                            <ArrowRight size={15} />
                                        </button>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => finalizeAndGrade(false)}
                                            className="button"
                                        >
                                            <span>Finalizar y calificar</span>
                                        </button>
                                    )}
                                </div>
                            </div>
                        </section>

                        {/* Navegador de reactivos */}
                        <div className="exam-player__sidebar-col">
                            <aside className="exam-player__sidebar" style={ui.paneStyle}>
                                {flaggedCount > 0 && (
                                    <div className="exam-player__sidebar-stats">
                                        <span>
                                            Dudas:{' '}
                                            <strong style={{ color: isDark ? '#fcd34d' : '#92400e' }}>
                                                {flaggedCount}
                                            </strong>
                                        </span>
                                    </div>
                                )}

                                <div className="exam-player__map-grid" aria-label="Mapa de reactivos">
                                {questions.map((q, idx) => {
                                    const isCurrent = idx === currentIdx;
                                    const isAnswered = answers[q.id] !== undefined;
                                    const isItemRevealed = Boolean(revealed[q.id]);
                                    const isItemCorrect = isItemRevealed && answers[q.id] === q.correctIndex;
                                    const isItemWrong = isItemRevealed && answers[q.id] !== q.correctIndex;
                                    const isFlag = Boolean(flagged[q.id]);

                                    let cellStyle = isDark
                                        ? {
                                              backgroundColor: '#161b22',
                                              borderColor: ui.border,
                                              color: '#d4d6d8',
                                          }
                                        : {
                                              backgroundColor: '#F8F8F8',
                                              borderColor: ui.border,
                                              color: '#4b525e',
                                          };

                                    if (isItemCorrect) {
                                        cellStyle = isDark
                                            ? {
                                                  backgroundColor: 'rgba(34, 197, 94, 0.2)',
                                                  borderColor: 'rgba(74, 222, 128, 0.55)',
                                                  color: '#4ade80',
                                              }
                                            : {
                                                  backgroundColor: 'rgba(22, 163, 74, 0.14)',
                                                  borderColor: 'rgba(22, 163, 74, 0.45)',
                                                  color: '#15803d',
                                              };
                                    } else if (isItemWrong) {
                                        cellStyle = isDark
                                            ? {
                                                  backgroundColor: 'rgba(239, 68, 68, 0.2)',
                                                  borderColor: 'rgba(248, 113, 113, 0.55)',
                                                  color: '#fca5a5',
                                              }
                                            : {
                                                  backgroundColor: 'rgba(220, 38, 38, 0.12)',
                                                  borderColor: 'rgba(220, 38, 38, 0.45)',
                                                  color: '#b91c1c',
                                              };
                                    } else if (isAnswered) {
                                        cellStyle = isDark
                                            ? {
                                                  backgroundColor: 'rgba(255, 255, 255, 0.14)',
                                                  borderColor: 'rgba(255, 255, 255, 0.42)',
                                                  color: '#ffffff',
                                              }
                                            : {
                                                  backgroundColor: '#E1E2E2',
                                                  borderColor: '#4b525e',
                                                  color: '#1f242b',
                                              };
                                    }

                                    if (isCurrent) {
                                        cellStyle = {
                                            ...cellStyle,
                                            outline: '2px solid var(--sph-primary)',
                                            outlineOffset: '1px',
                                        };
                                    }

                                    return (
                                        <button
                                            key={q.id}
                                            type="button"
                                            onClick={() => setCurrentIdx(idx)}
                                            style={cellStyle}
                                            className={`exam-player__map-cell ${isCurrent ? 'is-current' : ''} ${
                                                isAnswered ? 'is-answered' : ''
                                            } ${isFlag ? 'is-flagged' : ''}`}
                                        >
                                            {idx + 1}
                                        </button>
                                    );
                                })}
                            </div>

                            <button
                                type="button"
                                onClick={() => finalizeAndGrade(false)}
                                className="button exam-player__finish-sidebar-btn"
                            >
                                Entregar examen ({answeredCount}/{questions.length})
                            </button>
                            </aside>
                        </div>
                    </div>
                )}

                {/* PANTALLA DE RESULTADOS Y RETROALIMENTACIÓN */}
                {phase === 'results' && resultsSummary && (
                    <div className="exam-player__results">
                        <div className="exam-player__results-hero" style={ui.paneStyle}>
                            <div className="exam-player__score-card">
                                <Award
                                    size={28}
                                    className="exam-player__score-icon"
                                    style={{ color: isDark ? '#fbbf24' : '#b45309' }}
                                />
                                <div>
                                    <span className="exam-player__score-label">Calificación Obtenida</span>
                                    <div className="exam-player__score-values">
                                        <strong>{resultsSummary.scorePercent}%</strong>
                                        <span>
                                            {resultsSummary.correctCount}/{resultsSummary.totalQuestions} aciertos · eq.{' '}
                                            {resultsSummary.equivalent120}/120 · tiempo {formatClock(finalElapsedSeconds)}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="exam-player__results-actions">
                                {isAuthenticated ? (
                                    <>
                                        {onGoToDashboard && (
                                            <button type="button" className="button" onClick={onGoToDashboard}>
                                                <TrendingUp size={16} />
                                                <span>Ver en Dashboard</span>
                                            </button>
                                        )}
                                        {saveState.status === 'error' && (
                                            <button
                                                type="button"
                                                className="button button--ghost"
                                                style={ui.ghostBtnStyle}
                                                onClick={() => persistAttemptToBackend(resultsSummary, finalElapsedSeconds)}
                                            >
                                                Reintentar guardado
                                            </button>
                                        )}
                                    </>
                                ) : (
                                    <button type="button" className="button" onClick={handleGuestLoginClick}>
                                        Inicia sesión para guardar en Dashboard
                                    </button>
                                )}

                                {onRestartSession && (
                                    <button
                                        type="button"
                                        className="button button--ghost"
                                        style={ui.ghostBtnStyle}
                                        onClick={onRestartSession}
                                    >
                                        <RotateCcw size={15} />
                                        <span>Nueva sesión</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        {saveState.message && (saveState.status === 'saving' || saveState.status === 'error') && (
                            <div
                                className={`exam-player__save-banner is-${saveState.status}`}
                                style={ui.saveBanners[saveState.status] || undefined}
                            >
                                {saveState.message}
                            </div>
                        )}

                        <div
                            className={`exam-player__results-grid${
                                resultsSummary.subjectBreakdown.length <= 1 ? ' exam-player__results-grid--single' : ''
                            }`}
                        >
                            {/* Desglose por asignatura (solo cuando hay 2 o más asignaturas) */}
                            {resultsSummary.subjectBreakdown.length > 1 && (
                                <div className="exam-player__panel" style={ui.paneStyle}>
                                    <h3>Desempeño por Asignatura</h3>
                                    <div className="exam-player__subject-bars">
                                        {resultsSummary.subjectBreakdown.map((item) => (
                                            <div key={item.id} className="exam-player__subject-row">
                                                <div className="exam-player__subject-row-head">
                                                    <span>{item.name}</span>
                                                    <strong>
                                                        {item.percent}% ({item.correct}/{item.total})
                                                    </strong>
                                                </div>
                                                <div
                                                    className="exam-player__bar-track"
                                                    style={{
                                                        backgroundColor: isDark ? 'rgba(255, 255, 255, 0.1)' : '#E1E2E2',
                                                    }}
                                                >
                                                    <div
                                                        className={`exam-player__bar-fill ${
                                                            item.percent >= 75 ? 'is-good' : item.percent >= 55 ? 'is-mid' : 'is-low'
                                                        }`}
                                                        style={{
                                                            width: `${item.percent}%`,
                                                            ...(item.percent >= 75
                                                                ? { backgroundColor: isDark ? '#22c55e' : '#16a34a' }
                                                                : {}),
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <WeakTopicsPanel weakTopics={resultsSummary.weakTopics} isDark={isDark} />
                                </div>
                            )}

                            {/* Revisión reactivo por reactivo */}
                            <div className="exam-player__panel" style={ui.paneStyle}>
                                {resultsSummary.subjectBreakdown.length <= 1 && resultsSummary.weakTopics.length > 0 && (
                                    <div style={{ marginBottom: '0.75rem' }}>
                                        <WeakTopicsPanel weakTopics={resultsSummary.weakTopics} isDark={isDark} />
                                    </div>
                                )}
                                <div className="exam-player__review-head">
                                    <h3>Revisión de Reactivos</h3>
                                    <div className="exam-player__review-tabs">
                                        <button
                                            type="button"
                                            className={reviewFilter === 'all' ? 'is-active' : ''}
                                            style={reviewFilter === 'all' ? ui.activeTabStyle : ui.inactiveTabStyle}
                                            onClick={() => setReviewFilter('all')}
                                        >
                                            Todos ({questions.length})
                                        </button>
                                        <button
                                            type="button"
                                            className={reviewFilter === 'incorrect' ? 'is-active' : ''}
                                            style={
                                                reviewFilter === 'incorrect' ? ui.activeTabStyle : ui.inactiveTabStyle
                                            }
                                            onClick={() => setReviewFilter('incorrect')}
                                        >
                                            Fallados ({questions.length - resultsSummary.correctCount})
                                        </button>
                                        <button
                                            type="button"
                                            className={reviewFilter === 'flagged' ? 'is-active' : ''}
                                            style={reviewFilter === 'flagged' ? ui.activeTabStyle : ui.inactiveTabStyle}
                                            onClick={() => setReviewFilter('flagged')}
                                        >
                                            Marcadas / Dudas ({flaggedCount})
                                        </button>
                                    </div>
                                </div>

                                <div className="exam-player__review-list">
                                    {filteredReviewQuestions.length === 0 ? (
                                        <p
                                            className="exam-player__review-empty"
                                            style={{
                                                color:
                                                    reviewFilter === 'flagged'
                                                        ? isDark
                                                            ? '#d4d6d8'
                                                            : '#4b525e'
                                                        : isDark
                                                          ? '#4ade80'
                                                          : '#16a34a',
                                            }}
                                        >
                                            {reviewFilter === 'flagged'
                                                ? 'No marcaste reactivos con duda en esta sesión.'
                                                : '¡Excelente! No hubo reactivos incorrectos en esta sesión.'}
                                        </p>
                                    ) : (
                                        filteredReviewQuestions.map((q) => {
                                            const userChoice = answers[q.id];
                                            const isRight = userChoice === q.correctIndex;
                                            const isFlaggedItem = Boolean(flagged[q.id]);
                                            const reviewPdfInfo =
                                                (!isRight || isFlaggedItem) && onOpenSubjectPdf && q.guideSubjectId
                                                    ? getSubjectPdfInfo
                                                        ? getSubjectPdfInfo(q.guideSubjectId)
                                                        : { hasIndividualPdf: true, hasFallbackGuide: true }
                                                    : null;
                                            return (
                                                <article
                                                    key={q.id}
                                                    className={`exam-player__review-item ${isRight ? 'is-ok' : 'is-err'}`}
                                                    style={{
                                                        backgroundColor: isDark ? '#161b22' : '#F8F8F8',
                                                        borderColor: isRight
                                                            ? ui.border
                                                            : isDark
                                                              ? 'rgba(248, 113, 113, 0.45)'
                                                              : 'rgba(220, 38, 38, 0.35)',
                                                    }}
                                                >
                                                    <div className="exam-player__review-item-head">
                                                        <span className="exam-player__review-subj">
                                                            {isRight ? (
                                                                <CheckCircle2
                                                                    size={15}
                                                                    style={{ color: isDark ? '#4ade80' : '#16a34a' }}
                                                                />
                                                            ) : (
                                                                <XCircle
                                                                    size={15}
                                                                    style={{ color: isDark ? '#f87171' : '#dc2626' }}
                                                                />
                                                            )}
                                                            {formatQuestionTopicEntry(q)}
                                                        </span>
                                                        {(isFlaggedItem ||
                                                            (reviewPdfInfo &&
                                                                (reviewPdfInfo.hasIndividualPdf ||
                                                                    reviewPdfInfo.hasFallbackGuide))) && (
                                                            <div
                                                                style={{
                                                                    display: 'inline-flex',
                                                                    alignItems: 'center',
                                                                    gap: '0.4rem',
                                                                    flexWrap: 'wrap',
                                                                }}
                                                            >
                                                                {isFlaggedItem && (
                                                                    <span
                                                                        style={{
                                                                            display: 'inline-flex',
                                                                            alignItems: 'center',
                                                                            gap: '0.25rem',
                                                                            padding: '0.2rem 0.5rem',
                                                                            borderRadius: '8px',
                                                                            border: isDark
                                                                                ? '1px solid rgba(251, 191, 36, 0.5)'
                                                                                : '1px solid rgba(217, 119, 6, 0.45)',
                                                                            background: isDark
                                                                                ? 'rgba(245, 158, 11, 0.16)'
                                                                                : 'rgba(245, 158, 11, 0.14)',
                                                                            color: isDark ? '#fcd34d' : '#92400e',
                                                                            fontSize: '0.72rem',
                                                                            fontWeight: 700,
                                                                        }}
                                                                    >
                                                                        <Flag size={12} />
                                                                        Duda
                                                                    </span>
                                                                )}
                                                                {reviewPdfInfo &&
                                                                    (reviewPdfInfo.hasIndividualPdf ||
                                                                        reviewPdfInfo.hasFallbackGuide) && (
                                                                        <button
                                                                            type="button"
                                                                            className="exam-player__inline-pdf"
                                                                            style={{
                                                                                backgroundColor: 'var(--sph-pill-bg)',
                                                                                borderColor: 'var(--sph-pill-border)',
                                                                                color: 'var(--sph-primary)',
                                                                            }}
                                                                            title={
                                                                                reviewPdfInfo.hasIndividualPdf
                                                                                    ? 'Abrir ficha PDF de esta asignatura'
                                                                                    : 'Este módulo no tiene ficha PDF individual; se abrirá la Guía Completa de tu plan de acceso.'
                                                                            }
                                                                            onClick={() => onOpenSubjectPdf(q.guideSubjectId)}
                                                                        >
                                                                            <FileText size={13} />
                                                                            {reviewPdfInfo.hasIndividualPdf
                                                                                ? 'Ver guía PDF'
                                                                                : 'Guía Completa'}
                                                                        </button>
                                                                    )}
                                                            </div>
                                                        )}
                                                    </div>
                                                    {q.stem && (
                                                        <p className="exam-player__review-stem">
                                                            <ExamRichContent text={q.stem} subjectId={q.subjectId} />
                                                        </p>
                                                    )}
                                                    {q.stemImageUrl && (
                                                        <PrivateExamImage
                                                            src={q.stemImageUrl}
                                                            alt="Ilustración del reactivo"
                                                            variant="review"
                                                        />
                                                    )}
                                                    <p className="exam-player__review-answers">
                                                        Tu respuesta:{' '}
                                                        <strong>
                                                            {userChoice !== undefined ? (
                                                                <>
                                                                    {OPTION_LETTERS[userChoice]}.{' '}
                                                                    {q.options[userChoice] ? (
                                                                        <ExamRichContent
                                                                            text={q.options[userChoice]}
                                                                            subjectId={q.subjectId}
                                                                        />
                                                                    ) : (
                                                                        'Opción gráfica'
                                                                    )}
                                                                </>
                                                            ) : (
                                                                'Sin responder'
                                                            )}
                                                        </strong>
                                                        {!isRight && (
                                                            <>
                                                                {' '}
                                                                · Correcta:{' '}
                                                                <strong
                                                                    className="is-correct-text"
                                                                    style={{ color: isDark ? '#4ade80' : '#16a34a' }}
                                                                >
                                                                    {OPTION_LETTERS[q.correctIndex]}.{' '}
                                                                    {q.options[q.correctIndex] ? (
                                                                        <ExamRichContent
                                                                            text={q.options[q.correctIndex]}
                                                                            subjectId={q.subjectId}
                                                                        />
                                                                    ) : (
                                                                        'Opción gráfica'
                                                                    )}
                                                                </strong>
                                                            </>
                                                        )}
                                                    </p>
                                                    {Array.isArray(q.optionImageUrls) && q.optionImageUrls[q.correctIndex] && (
                                                        <PrivateExamImage
                                                            src={q.optionImageUrls[q.correctIndex]}
                                                            alt={`Opción correcta ${OPTION_LETTERS[q.correctIndex]}`}
                                                            variant="review-option"
                                                        />
                                                    )}
                                                    {q.explanation && (
                                                        <p className="exam-player__review-exp">
                                                            <ExamRichContent text={q.explanation} subjectId={q.subjectId} />
                                                        </p>
                                                    )}
                                                    {q.explanationImageUrl && (
                                                        <PrivateExamImage
                                                            src={q.explanationImageUrl}
                                                            alt="Esquema explicativo"
                                                            variant="review"
                                                        />
                                                    )}
                                                </article>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

const ExamPlayerModal = (props) => {
    const { session } = props;
    if (!session || !Array.isArray(session.questions) || session.questions.length === 0) {
        return null;
    }
    const sessionKey = session.sessionId ?? 'exam-session';
    return (
        <ExamMediaProvider key={sessionKey} sessionKey={sessionKey}>
            <ExamPlayerContent {...props} />
        </ExamMediaProvider>
    );
};

export default ExamPlayerModal;
