import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Clock, History, BookOpen, Play } from 'lucide-react';
import {
    computeEquivalentScore,
    EXAM_MODE_LABELS,
    formatShortDate,
    formatStudyMinutesLabel,
    resolveUniversityLabel,
} from '../../data/examDashboardConfig';

const REPORT_FILTERS = [
    { id: 'all', label: 'Todos' },
    { id: 'simulador', label: 'Simuladores' },
    { id: 'diagnostico', label: 'Diagnósticos' },
    { id: 'practica', label: 'Prácticas' },
];

const matchesReportFilter = (attempt, filterId) => {
    if (filterId === 'all') return true;
    const mode = attempt.exam_mode || '';
    if (filterId === 'simulador') return mode === 'simulador_120' || mode === 'examen_personalizado';
    if (filterId === 'diagnostico') return mode === 'diagnostico_simple' || mode === 'diagnostico_completo';
    if (filterId === 'practica') return mode === 'practica_asignatura';
    return true;
};

const ExamReportsList = ({
    attemptsHistory = [],
    fallbackUniversity = 'unam',
    onPracticeSubject,
    onOpenGuide,
}) => {
    const [filterId, setFilterId] = useState('all');
    const [expandedAttemptId, setExpandedAttemptId] = useState(null);

    const filteredAttempts = useMemo(
        () => attemptsHistory.filter((attempt) => matchesReportFilter(attempt, filterId)),
        [attemptsHistory, filterId]
    );

    return (
        <div className="eu-dash-reports">
            <div className="eu-dash-reports__head">
                <div>
                    <h2 className="eu-dash-section-title">
                        <History size={18} aria-hidden="true" />
                        <span>Reportes de Exámenes Realizados</span>
                    </h2>
                </div>

                {attemptsHistory.length > 0 && (
                    <div className="eu-dash-pill-switch" role="group" aria-label="Filtrar tipo de evaluación">
                        {REPORT_FILTERS.map((f) => (
                            <button
                                key={f.id}
                                type="button"
                                onClick={() => {
                                    setFilterId(f.id);
                                    setExpandedAttemptId(null);
                                }}
                                className={filterId === f.id ? 'is-active' : ''}
                            >
                                {f.label}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {filteredAttempts.length === 0 ? (
                <div className="eu-dash-empty-box">
                    <p>
                        {attemptsHistory.length === 0
                            ? 'Todavía no tienes evaluaciones guardadas en este plan de acceso.'
                            : 'No hay evaluaciones registradas en esta categoría.'}
                    </p>
                </div>
            ) : (
                <div className="eu-dash-reports__list">
                    {filteredAttempts.map((attempt) => {
                        const eq = computeEquivalentScore(
                            attempt.score_percent,
                            attempt.university_id || fallbackUniversity
                        );
                        const eqValue =
                            attempt.official_scale === eq.scale && attempt.equivalent_score != null
                                ? attempt.equivalent_score
                                : eq.scale === 120 && attempt.equivalent_120 != null
                                  ? attempt.equivalent_120
                                  : eq.equivalent;
                        const isExpanded = expandedAttemptId === attempt.id;
                        const breakdown = attempt.subject_breakdown || [];
                        const attemptWeakTopics = attempt.weak_topics || [];

                        return (
                            <div key={attempt.id} className={`eu-dash-report-card ${isExpanded ? 'is-open' : ''}`}>
                                <button
                                    type="button"
                                    onClick={() => setExpandedAttemptId(isExpanded ? null : attempt.id)}
                                    aria-expanded={isExpanded}
                                    className="eu-dash-report-card__trigger"
                                >
                                    <div className="eu-dash-report-card__main">
                                        <div className="eu-dash-report-card__title-row">
                                            <strong>{attempt.title}</strong>
                                        </div>
                                        <div className="eu-dash-report-card__meta">
                                            <span>{EXAM_MODE_LABELS[attempt.exam_mode] || attempt.exam_mode_label}</span>
                                            <span>· {resolveUniversityLabel(attempt.university_id)}</span>
                                            <span>· {formatShortDate(attempt.created_at)}</span>
                                            <span className="eu-dash-inline-meta">
                                                · <Clock size={12} aria-hidden="true" />
                                                {formatStudyMinutesLabel(attempt.duration_seconds)}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="eu-dash-report-card__right">
                                        <div className="eu-dash-report-card__score">
                                            <strong>{attempt.score_percent}%</strong>
                                            <small>
                                                {attempt.correct_answers}/{attempt.total_questions} · eq. {eqValue}/
                                                {eq.scale}
                                            </small>
                                        </div>
                                        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                    </div>
                                </button>

                                {isExpanded && (
                                    <div className="eu-dash-report-card__detail">
                                        {breakdown.length > 0 ? (
                                            <div className="eu-dash-report-breakdown">
                                                {breakdown.map((row) => {
                                                    const pct = Number(row.percent ?? 0);
                                                    const statusClass =
                                                        pct >= 75 ? 'is-good' : pct >= 55 ? 'is-mid' : 'is-low';
                                                    return (
                                                        <div key={row.id || row.name} className="eu-dash-report-subj">
                                                            <div className="eu-dash-report-subj__head">
                                                                <span>{row.name}</span>
                                                                <div className="eu-dash-report-subj__right">
                                                                    <strong>
                                                                        {pct}% ({row.correct}/{row.total})
                                                                    </strong>
                                                                    {pct < 75 && onOpenGuide && row.id && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => onOpenGuide(row.id)}
                                                                            className="eu-dash-inline-link"
                                                                        >
                                                                            <BookOpen size={11} />
                                                                            <span>Guía</span>
                                                                        </button>
                                                                    )}
                                                                    {pct < 75 && onPracticeSubject && row.id && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => onPracticeSubject(row.id)}
                                                                            className="eu-dash-inline-link is-primary"
                                                                        >
                                                                            <Play size={11} />
                                                                            <span>Practicar</span>
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div className="eu-dash-bar-track">
                                                                <div
                                                                    className={`eu-dash-bar-fill ${statusClass}`}
                                                                    style={{ width: `${Math.min(100, pct)}%` }}
                                                                />
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : (
                                            <p className="eu-dash-section-desc">
                                                Evaluación registrada con calificación global ({attempt.correct_answers}/
                                                {attempt.total_questions} aciertos).
                                            </p>
                                        )}

                                        {attemptWeakTopics.length > 0 && (
                                            <div className="eu-dash-report-topics">
                                                <span>Temas por repasar:</span>
                                                <p className="eu-dash-topic-plain">{attemptWeakTopics.join(' · ')}</p>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default ExamReportsList;
