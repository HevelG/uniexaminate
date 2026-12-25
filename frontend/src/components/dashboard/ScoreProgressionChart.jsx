import React, { useId, useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import {
    computeEquivalentScore,
    EXAM_MODE_LABELS,
    formatShortDate,
} from '../../data/examDashboardConfig';

const EXAM_ONLY_MODES = new Set([
    'diagnostico_simple',
    'diagnostico_completo',
    'simulador_120',
    'examen_personalizado',
]);

const ScoreProgressionChart = ({ attempts = [], targetScorePct = 80, targetUniversity = 'unam', height = 180 }) => {
    const { theme, palette } = useTheme();
    const rawId = useId();
    const gradientId = `eu-score-gradient-${rawId.replace(/:/g, '')}`;
    const [hoverIdx, setHoverIdx] = useState(null);
    const [selectedIdx, setSelectedIdx] = useState(null);
    const [scopeMode, setScopeMode] = useState('exams'); // 'exams' | 'all'

    const hasExamOnlyAttempts = useMemo(
        () => attempts.some((a) => EXAM_ONLY_MODES.has(a.exam_mode)),
        [attempts]
    );
    const effectiveScope = hasExamOnlyAttempts ? scopeMode : 'all';

    const visibleAttempts = useMemo(() => {
        if (effectiveScope === 'all') return attempts;
        return attempts.filter((a) => EXAM_ONLY_MODES.has(a.exam_mode));
    }, [attempts, effectiveScope]);

    const activeIdx = selectedIdx !== null && selectedIdx < visibleAttempts.length ? selectedIdx : hoverIdx;

    const width = 560;
    const padX = 34;
    const padTop = 18;
    const padBottom = 32;
    const innerWidth = width - padX * 2;
    const innerHeight = height - padTop - padBottom;

    const { points, linePath, areaPath, targetY, gridLines } = useMemo(() => {
        const getX = (idx) => {
            if (visibleAttempts.length <= 1) return width / 2;
            return padX + (idx / (visibleAttempts.length - 1)) * innerWidth;
        };

        const getY = (pct) => {
            const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
            return padTop + innerHeight - (clamped / 100) * innerHeight;
        };

        const pts = visibleAttempts.map((attempt, idx) => ({
            x: getX(idx),
            y: getY(attempt.score_percent),
            data: attempt,
        }));

        const lPath = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
        const aPath =
            pts.length > 1
                ? `${lPath} L ${pts[pts.length - 1].x} ${padTop + innerHeight} L ${pts[0].x} ${padTop + innerHeight} Z`
                : '';

        return {
            points: pts,
            linePath: lPath,
            areaPath: aPath,
            targetY: getY(targetScorePct),
            gridLines: [0, 25, 50, 75, 100].map((val) => ({ val, y: getY(val) })),
        };
    }, [visibleAttempts, targetScorePct, innerWidth, innerHeight]);

    if (!attempts || attempts.length === 0) {
        return (
            <div className="eu-dash-subpanel" data-palette={palette} data-theme={theme}>
                <div className="eu-dash-subpanel__head">
                    <div className="eu-dash-subpanel__title">
                        <TrendingUp size={16} aria-hidden="true" />
                        <span>Evolución de Puntaje</span>
                    </div>
                </div>
                <p className="eu-dash-empty-text">
                    Completa tu primer Diagnóstico o Simulador para ver tu evolución de puntaje real.
                </p>
            </div>
        );
    }

    const handlePointKeyDown = (event, idx) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setSelectedIdx((prev) => {
                if (prev === idx) {
                    setHoverIdx(null);
                    return null;
                }
                return idx;
            });
        } else if (event.key === 'Escape') {
            setSelectedIdx(null);
            setHoverIdx(null);
        }
    };

    const handlePointClick = (idx) => {
        setSelectedIdx((prev) => {
            if (prev === idx) {
                setHoverIdx(null);
                return null;
            }
            return idx;
        });
    };

    const activeAttempt = activeIdx !== null ? points[activeIdx]?.data : null;
    const activeAttemptEq = activeAttempt
        ? computeEquivalentScore(activeAttempt.score_percent, activeAttempt.university_id || targetUniversity)
        : null;
    const activeEquivalentHits = activeAttempt
        ? activeAttempt.official_scale === activeAttemptEq.scale && activeAttempt.equivalent_score != null
            ? activeAttempt.equivalent_score
            : activeAttemptEq.scale === 120 && activeAttempt.equivalent_120 != null
              ? activeAttempt.equivalent_120
              : activeAttemptEq.equivalent
        : 0;

    return (
        <div className="eu-dash-subpanel" data-palette={palette} data-theme={theme}>
            <div className="eu-dash-subpanel__head">
                <div className="eu-dash-subpanel__title">
                    <TrendingUp size={16} aria-hidden="true" />
                    <span>Evolución de Puntaje</span>
                </div>

                <div className="eu-dash-pill-switch" role="group" aria-label="Filtrar sesiones en gráfica">
                    {hasExamOnlyAttempts && (
                        <button
                            type="button"
                            onClick={() => {
                                setScopeMode('exams');
                                setSelectedIdx(null);
                                setHoverIdx(null);
                            }}
                            className={effectiveScope === 'exams' ? 'is-active' : ''}
                        >
                            Exámenes
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => {
                            setScopeMode('all');
                            setSelectedIdx(null);
                            setHoverIdx(null);
                        }}
                        className={effectiveScope === 'all' ? 'is-active' : ''}
                    >
                        Todo
                    </button>
                </div>
            </div>

            <div className="w-full">
                <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
                    <defs>
                        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" style={{ stopColor: 'var(--sph-accent-bright)' }} stopOpacity="0.38" />
                            <stop offset="100%" style={{ stopColor: 'var(--sph-accent-bright)' }} stopOpacity="0.02" />
                        </linearGradient>
                    </defs>

                    {gridLines.map(({ val, y }) => (
                        <g key={val}>
                            <line
                                x1={padX}
                                y1={y}
                                x2={width - padX}
                                y2={y}
                                stroke="var(--sph-divider)"
                                strokeWidth="1"
                            />
                            <text
                                x={padX - 8}
                                y={y + 3}
                                textAnchor="end"
                                className="eu-dash-svg-axis-label"
                            >
                                {val}%
                            </text>
                        </g>
                    ))}

                    <line
                        x1={padX}
                        y1={targetY}
                        x2={width - padX}
                        y2={targetY}
                        stroke="var(--sph-amber-text)"
                        strokeOpacity="0.75"
                        strokeWidth="1.5"
                        strokeDasharray="5 5"
                    />

                    {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}
                    {points.length > 1 && (
                        <path
                            d={linePath}
                            fill="none"
                            stroke="var(--sph-accent-bright)"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    )}

                    {points.map((pt, idx) => {
                        const isActive = activeIdx === idx;
                        return (
                            <g
                                key={pt.data.id || idx}
                                tabIndex={0}
                                role="button"
                                aria-label={`${pt.data.title}: ${pt.data.score_percent}% (${pt.data.correct_answers}/${pt.data.total_questions})`}
                                aria-pressed={selectedIdx === idx}
                                className="cursor-pointer focus:outline-none"
                                onMouseEnter={() => setHoverIdx(idx)}
                                onMouseLeave={() => setHoverIdx((prev) => (prev === idx ? null : prev))}
                                onFocus={() => setHoverIdx(idx)}
                                onBlur={() => setHoverIdx((prev) => (prev === idx ? null : prev))}
                                onClick={() => handlePointClick(idx)}
                                onKeyDown={(e) => handlePointKeyDown(e, idx)}
                            >
                                <circle
                                    cx={pt.x}
                                    cy={pt.y}
                                    r={isActive ? 6 : 4.5}
                                    fill="var(--sph-accent-bright)"
                                    stroke="var(--sph-surface)"
                                    strokeWidth="1.75"
                                />
                                <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                                <text
                                    x={pt.x}
                                    y={height - 10}
                                    textAnchor="middle"
                                    className="eu-dash-svg-axis-label"
                                >
                                    #{idx + 1}
                                </text>
                            </g>
                        );
                    })}
                </svg>
            </div>

            {activeAttempt && (
                <div className="eu-dash-chart-tooltip">
                    <div className="eu-dash-chart-tooltip__title">
                        <strong>{activeAttempt.title}</strong>
                        <span>
                            {EXAM_MODE_LABELS[activeAttempt.exam_mode] || activeAttempt.exam_mode_label} ·{' '}
                            {formatShortDate(activeAttempt.created_at)}
                        </span>
                    </div>
                    <strong className="eu-dash-chart-tooltip__score">
                        {activeAttempt.score_percent}% ({activeAttempt.correct_answers}/{activeAttempt.total_questions} · eq.{' '}
                        {activeEquivalentHits}/{activeAttemptEq.scale})
                    </strong>
                </div>
            )}
        </div>
    );
};

export default ScoreProgressionChart;
