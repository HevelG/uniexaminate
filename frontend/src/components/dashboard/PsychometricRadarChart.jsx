import React, { useId, useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, CheckCircle2, Play } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const DEFAULT_AXES = [
    { id: 'matematicas', label: 'Matemáticas', short_label: 'Matemáticas', score_pct: 0, answered_questions: 0, correct_questions: 0, is_evaluated: false },
    { id: 'comunicacion', label: 'Lectura y Redacción', short_label: 'Lectura', score_pct: 0, answered_questions: 0, correct_questions: 0, is_evaluated: false },
    { id: 'ciencias_exp', label: 'Ciencias Exp.', short_label: 'Ciencias Exp.', score_pct: 0, answered_questions: 0, correct_questions: 0, is_evaluated: false },
    { id: 'sociales', label: 'Sociales e Historia', short_label: 'Sociales', score_pct: 0, answered_questions: 0, correct_questions: 0, is_evaluated: false },
    { id: 'humanidades', label: 'Humanidades e Inglés', short_label: 'Humanidades', score_pct: 0, answered_questions: 0, correct_questions: 0, is_evaluated: false },
];

const LEVELS = [25, 50, 75, 100];

const PsychometricRadarChart = ({
    radar,
    weakTopics = [],
    targetScorePct = 80,
    compact = false,
    onPracticeSubject,
    onOpenGuide,
}) => {
    const { theme, palette } = useTheme();
    const rawId = useId();
    const gradientId = `eu-radar-fill-${rawId.replace(/:/g, '')}`;

    const examStructure = radar?.exam_structure || null;
    const diagnosticSubjects = examStructure?.diagnostic_subjects || [];
    const officialScale = examStructure?.official_scale || 120;

    // Si existe exam_structure de la Ruta activa, la telaraña usa exactamente sus asignaturas oficiales
    const spiderAxes = useMemo(() => {
        const structSubjects = examStructure?.subjects || [];
        if (structSubjects.length >= 3) {
            return structSubjects.map((s) => ({
                id: s.id,
                label: s.name,
                short_label: s.short_label || s.name,
                score_pct: s.is_evaluated ? Number(s.accuracy_pct || 0) : 0,
                answered_questions: s.answered || 0,
                correct_questions: s.correct || 0,
                official_questions: s.official_questions || 0,
                expected_hits: s.expected_hits,
                is_evaluated: Boolean(s.is_evaluated),
                section: s.section || 'tronco',
            }));
        }
        const fallbackAxes = radar?.axes?.length >= 3 ? radar.axes : DEFAULT_AXES;
        return fallbackAxes.map((a) => ({
            ...a,
            short_label: a.short_label || a.label,
            is_evaluated: (a.answered_questions || 0) > 0,
        }));
    }, [examStructure, radar]);

    const prioritySubjects = useMemo(() => {
        if (examStructure?.subjects_by_priority?.length) {
            return examStructure.subjects_by_priority;
        }
        return (radar?.subjects || []).map((s) => ({
            id: s.id,
            name: s.name,
            section: 'tronco',
            section_label: s.domain_label || '',
            official_questions: 0,
            weight_pct: 0,
            answered: s.answered || 0,
            correct: s.correct || 0,
            accuracy_pct: s.accuracy_pct ?? 0,
            is_evaluated: (s.answered || 0) > 0,
            expected_hits: null,
            lost_hits: null,
            weak_topics: [],
        }));
    }, [examStructure, radar]);

    const [hoverIndex, setHoverIndex] = useState(null);
    const [selectedIndex, setSelectedIndex] = useState(null);
    const [expandedTopicsSubjectId, setExpandedTopicsSubjectId] = useState(null);
    const activeIndex = selectedIndex !== null && selectedIndex < spiderAxes.length ? selectedIndex : hoverIndex;

    const size = compact ? 250 : 280;
    const center = size / 2;
    const radius = compact ? 74 : 86;
    const vbPadX = compact ? 84 : 96;
    const vbPadY = compact ? 28 : 34;

    const geometry = useMemo(() => {
        const count = spiderAxes.length || 5;
        const getAngle = (index) => (Math.PI * 2 * index) / count - Math.PI / 2;
        const getPoint = (index, pct) => {
            const angle = getAngle(index);
            const r = (Math.max(0, Math.min(100, pct)) / 100) * radius;
            return {
                x: center + r * Math.cos(angle),
                y: center + r * Math.sin(angle),
            };
        };

        const dataPoints = spiderAxes.map((axis, idx) => getPoint(idx, axis.is_evaluated ? axis.score_pct : 0));
        const polygonString = dataPoints.map((pt) => `${pt.x},${pt.y}`).join(' ');
        const targetPolygonString = spiderAxes
            .map((_, idx) => {
                const pt = getPoint(idx, targetScorePct);
                return `${pt.x},${pt.y}`;
            })
            .join(' ');
        const ringPolygons = LEVELS.map((lvl) => ({
            lvl,
            points: spiderAxes
                .map((_, idx) => {
                    const pt = getPoint(idx, lvl);
                    return `${pt.x},${pt.y}`;
                })
                .join(' '),
        }));
        const axisVisuals = spiderAxes.map((axis, idx) => {
            const angle = getAngle(idx);
            const cosA = Math.cos(angle);
            const sinA = Math.sin(angle);
            const anchor = cosA > 0.22 ? 'start' : cosA < -0.22 ? 'end' : 'middle';
            const labelPt = getPoint(idx, 118);
            const dy = sinA < -0.82 ? -3 : sinA > 0.82 ? 4 : 0;
            return {
                axis,
                pt: dataPoints[idx],
                outer: getPoint(idx, 100),
                labelPt,
                anchor,
                dy,
            };
        });

        return { polygonString, targetPolygonString, ringPolygons, axisVisuals };
    }, [spiderAxes, targetScorePct, center, radius]);

    const evaluatedAxes = useMemo(
        () => spiderAxes.filter((a) => a.is_evaluated),
        [spiderAxes]
    );
    const hasAnyData = evaluatedAxes.length > 0;
    const avgAxisScore = useMemo(() => {
        if (!evaluatedAxes.length) return 0;
        return Math.round(evaluatedAxes.reduce((sum, a) => sum + (a.score_pct || 0), 0) / evaluatedAxes.length);
    }, [evaluatedAxes]);

    const handlePointKeyDown = (event, idx) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setSelectedIndex((prev) => {
                if (prev === idx) {
                    setHoverIndex(null);
                    return null;
                }
                return idx;
            });
        } else if (event.key === 'Escape') {
            setSelectedIndex(null);
            setHoverIndex(null);
        }
    };

    const handlePointClick = (idx) => {
        setSelectedIndex((prev) => {
            if (prev === idx) {
                setHoverIndex(null);
                return null;
            }
            return idx;
        });
    };

    const activeAxis = activeIndex !== null ? spiderAxes[activeIndex] : null;
    const unmatchedTopics = examStructure?.unmatched_weak_topics || (!examStructure ? weakTopics : []);

    return (
        <div className="eu-dash-radar-layout" data-palette={palette} data-theme={theme}>
            {/* Columna Izquierda: Telaraña Oficial de la Ruta */}
            <div className="eu-dash-subpanel eu-dash-radar-panel">
                <div className="eu-dash-subpanel__head">
                    <span className="eu-dash-subpanel__label">
                        {examStructure ? 'Telaraña de dominio' : 'Dominio por Ejes'}
                    </span>
                </div>

                <div className="eu-dash-radar-svg-wrap">
                    <svg
                        viewBox={`${-vbPadX} ${-vbPadY} ${size + vbPadX * 2} ${size + vbPadY * 2}`}
                        className="eu-dash-radar-svg"
                        role="img"
                        aria-label="Gráfica de telaraña de dominio por asignatura del examen"
                    >
                        <defs>
                            <radialGradient id={gradientId} cx="50%" cy="50%" r="55%">
                                <stop offset="0%" style={{ stopColor: 'var(--sph-accent-bright)' }} stopOpacity="0.42" />
                                <stop offset="100%" style={{ stopColor: 'var(--sph-accent-soft)' }} stopOpacity="0.14" />
                            </radialGradient>
                        </defs>

                        {geometry.ringPolygons.map(({ lvl, points }) => (
                            <polygon
                                key={lvl}
                                points={points}
                                fill="none"
                                stroke="var(--sph-divider)"
                                strokeWidth="1"
                            />
                        ))}

                        {geometry.axisVisuals.map(({ axis, outer }) => (
                            <line
                                key={axis.id}
                                x1={center}
                                y1={center}
                                x2={outer.x}
                                y2={outer.y}
                                stroke="var(--sph-divider)"
                                strokeWidth="1"
                            />
                        ))}

                        {/* Polígono meta */}
                        <polygon
                            points={geometry.targetPolygonString}
                            fill="none"
                            stroke="var(--sph-amber-text)"
                            strokeOpacity="0.7"
                            strokeWidth="1.25"
                            strokeDasharray="4 4"
                        />

                        {/* Polígono del estudiante */}
                        {hasAnyData && (
                            <polygon
                                points={geometry.polygonString}
                                fill={`url(#${gradientId})`}
                                stroke="var(--sph-accent-bright)"
                                strokeWidth="2.4"
                                strokeLinejoin="round"
                            />
                        )}

                        {geometry.axisVisuals.map(({ axis, pt, labelPt, anchor, dy }, idx) => {
                            const isActive = activeIndex === idx;
                            const isAboveTarget = axis.is_evaluated && axis.score_pct >= targetScorePct;
                            const dotFill = !axis.is_evaluated
                                ? 'var(--sph-surface)'
                                : isAboveTarget
                                  ? 'var(--sph-semantic-success)'
                                  : 'var(--sph-amber-text)';
                            const dotStroke = !axis.is_evaluated ? 'var(--sph-text-secondary)' : 'var(--sph-surface)';

                            return (
                                <g
                                    key={axis.id}
                                    tabIndex={0}
                                    role="button"
                                    aria-label={
                                        axis.is_evaluated
                                            ? `${axis.label}: ${axis.score_pct}% (${axis.correct_questions}/${axis.answered_questions})`
                                            : `${axis.label}: Sin evaluar (${axis.official_questions || 0} reactivos en examen)`
                                    }
                                    aria-pressed={selectedIndex === idx}
                                    className="cursor-pointer focus:outline-none"
                                    onMouseEnter={() => setHoverIndex(idx)}
                                    onMouseLeave={() => setHoverIndex((prev) => (prev === idx ? null : prev))}
                                    onFocus={() => setHoverIndex(idx)}
                                    onBlur={() => setHoverIndex((prev) => (prev === idx ? null : prev))}
                                    onClick={() => handlePointClick(idx)}
                                    onKeyDown={(e) => handlePointKeyDown(e, idx)}
                                >
                                    <circle
                                        cx={pt.x}
                                        cy={pt.y}
                                        r={isActive ? 6 : 4.25}
                                        fill={dotFill}
                                        stroke={dotStroke}
                                        strokeWidth="1.6"
                                    />
                                    <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />

                                    <text
                                        x={labelPt.x}
                                        y={labelPt.y + dy}
                                        textAnchor={anchor}
                                        dominantBaseline="middle"
                                        className={`eu-dash-radar-axis-label ${axis.is_evaluated ? '' : 'is-pending'}`}
                                    >
                                        {axis.short_label}
                                    </text>
                                </g>
                            );
                        })}
                    </svg>

                    {activeAxis && (
                        <div className="eu-dash-radar-tooltip">
                            <strong>{activeAxis.label}:</strong>{' '}
                            {activeAxis.is_evaluated ? (
                                <>
                                    <span>{activeAxis.score_pct}%</span> ({activeAxis.correct_questions}/
                                    {activeAxis.answered_questions})
                                    {activeAxis.official_questions > 0 && activeAxis.expected_hits != null
                                        ? ` · ~${activeAxis.expected_hits}/${activeAxis.official_questions} en examen`
                                        : ''}
                                </>
                            ) : (
                                <span>
                                    Sin evaluar
                                    {activeAxis.official_questions > 0
                                        ? ` · Peso: ${activeAxis.official_questions}/${officialScale} reactivos`
                                        : ''}
                                </span>
                            )}
                        </div>
                    )}
                </div>

                <div className="eu-dash-radar-foot">
                    <span>
                        {hasAnyData ? (
                            <>
                                Media en ejes evaluados: <strong>{avgAxisScore}%</strong>
                            </>
                        ) : (
                            'Completa un diagnóstico o práctica para trazar tu nivel'
                        )}
                    </span>
                    <span className="eu-dash-radar-legend">
                        <span className="eu-dash-radar-legend__line" />
                        <span>Meta {targetScorePct}%</span>
                    </span>
                </div>
            </div>

            {/* Columna Derecha: Asignaturas por Prioridad + Temas a Repasar */}
            <div className="eu-dash-subjects-col">
                <div className="eu-dash-subjects-col__head">
                    <h3>Asignaturas por prioridad ({officialScale} react.)</h3>
                    {examStructure && (
                        <span className="eu-dash-inline-stat">
                            {examStructure.evaluated_subjects_count}/{examStructure.total_subjects_count} evaluadas
                        </span>
                    )}
                </div>

                {prioritySubjects.length === 0 ? (
                    <div className="eu-dash-empty-box">
                        <BookOpen size={22} aria-hidden="true" />
                        <p>Aún no registras reactivos evaluados en este plan de acceso.</p>
                    </div>
                ) : (
                    <div className="eu-dash-subjects-list">
                        {prioritySubjects.map((subj) => {
                            const isEvaluated = Boolean(subj.is_evaluated);
                            const pct = isEvaluated ? Number(subj.accuracy_pct || 0) : 0;
                            const isGood = isEvaluated && pct >= targetScorePct;
                            const isWarn = isEvaluated && pct < 65;
                            const subjTopics = subj.weak_topics || [];
                            const isTopicsExpanded = expandedTopicsSubjectId === subj.id;
                            const visibleTopics = isTopicsExpanded ? subjTopics : subjTopics.slice(0, 3);

                            return (
                                <article
                                    key={subj.id}
                                    className={`eu-dash-subject-row ${isWarn ? 'is-priority' : ''}`}
                                >
                                    <div className="eu-dash-subject-row__head">
                                        <div className="eu-dash-subject-row__title">
                                            {isGood && (
                                                <CheckCircle2
                                                    size={14}
                                                    style={{ color: 'var(--sph-semantic-success)', flexShrink: 0 }}
                                                    aria-hidden="true"
                                                />
                                            )}
                                            <strong>{subj.name}</strong>
                                            {subj.official_questions > 0 && (
                                                <span className="eu-dash-subject-weight-text">
                                                    · {subj.official_questions} react.
                                                </span>
                                            )}
                                        </div>

                                        <div className="eu-dash-subject-row__score">
                                            {isEvaluated ? (
                                                <>
                                                    <span
                                                        className={`eu-dash-pct-text ${
                                                            isGood ? 'is-good' : isWarn ? 'is-low' : 'is-mid'
                                                        }`}
                                                    >
                                                        {pct}%
                                                    </span>
                                                    <small>
                                                        {subj.correct}/{subj.answered}
                                                        {subj.expected_hits != null && subj.official_questions > 0
                                                            ? ` (~${subj.expected_hits}/${subj.official_questions})`
                                                            : ''}
                                                    </small>
                                                </>
                                            ) : (
                                                <span className="eu-dash-pct-pending">Pendiente</span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="eu-dash-bar-track">
                                        <div
                                            className={`eu-dash-bar-fill ${
                                                !isEvaluated
                                                    ? 'is-pending'
                                                    : isGood
                                                      ? 'is-good'
                                                      : isWarn
                                                        ? 'is-low'
                                                        : 'is-mid'
                                            }`}
                                            style={{ width: `${isEvaluated ? Math.min(100, pct) : 0}%` }}
                                        />
                                    </div>

                                    {(subjTopics.length > 0 || onPracticeSubject || onOpenGuide) && (
                                        <div className="eu-dash-subject-row__footer">
                                            {subjTopics.length > 0 ? (
                                                <div className="eu-dash-topic-list">
                                                    <span>
                                                        Repasar:{' '}
                                                        {visibleTopics
                                                            .map((item) =>
                                                                item.count > 1 ? `${item.topic} (${item.count}×)` : item.topic
                                                            )
                                                            .join(' · ')}
                                                    </span>
                                                    {subjTopics.length > 3 && (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setExpandedTopicsSubjectId(isTopicsExpanded ? null : subj.id)
                                                            }
                                                            className="eu-dash-topic-more"
                                                        >
                                                            {isTopicsExpanded ? 'Ver menos' : `+${subjTopics.length - 3} más`}
                                                        </button>
                                                    )}
                                                </div>
                                            ) : (
                                                <span />
                                            )}

                                            {(onPracticeSubject || onOpenGuide) && (
                                                <div className="eu-dash-subject-actions">
                                                    {onOpenGuide && (
                                                        <button
                                                            type="button"
                                                            onClick={() => onOpenGuide(subj.id)}
                                                            className="eu-dash-inline-link"
                                                        >
                                                            <BookOpen size={12} />
                                                            <span>Ficha PDF</span>
                                                        </button>
                                                    )}
                                                    {onPracticeSubject && (
                                                        <button
                                                            type="button"
                                                            onClick={() => onPracticeSubject(subj.id)}
                                                            className="eu-dash-inline-link is-primary"
                                                        >
                                                            <Play size={12} />
                                                            <span>Practicar</span>
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </article>
                            );
                        })}

                        {diagnosticSubjects.map((diag) => (
                            <article key={diag.id} className="eu-dash-subject-row is-diagnostic">
                                <div className="eu-dash-subject-row__head">
                                    <div className="eu-dash-subject-row__title">
                                        <strong>{diag.name}</strong>
                                        <span className="eu-dash-subject-weight-text">· Diagnóstico B1</span>
                                    </div>
                                    <div className="eu-dash-subject-row__score">
                                        <span className="eu-dash-pct-text is-mid">{diag.accuracy_pct}%</span>
                                        <small>
                                            {diag.correct}/{diag.answered}
                                        </small>
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}

                {unmatchedTopics && unmatchedTopics.length > 0 && (
                    <div className="eu-dash-unmatched-topics">
                        <div className="eu-dash-unmatched-topics__head">
                            <AlertTriangle size={14} aria-hidden="true" />
                            <span>Otros temas para repaso ({unmatchedTopics.length})</span>
                        </div>
                        <p className="eu-dash-topic-plain">
                            {unmatchedTopics
                                .map((item) => (item.count > 1 ? `${item.topic} (${item.count}×)` : item.topic))
                                .join(' · ')}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default PsychometricRadarChart;
