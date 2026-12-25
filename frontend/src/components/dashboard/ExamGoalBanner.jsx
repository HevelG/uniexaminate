import React, { useMemo, useState } from 'react';
import {
    AlertCircle,
    BookOpen,
    Check,
    Compass,
    Edit3,
    Play,
    X,
} from 'lucide-react';
import GlowCard from '../GlowCard';
import {
    computeEquivalentScore,
    extractApiErrorMessage,
    getOfficialQuestionScale,
} from '../../data/examDashboardConfig';

const getTodayLocalIso = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const buildFormStateFromGoal = (goal) => ({
    target_university: goal?.target_university || 'unam',
    target_area_id: goal?.target_area_id || 'area-1',
    target_career: goal?.target_career || '',
    exam_date: goal?.exam_date || '',
    target_score_pct: goal?.target_score_pct || 80,
    daily_study_minutes: goal?.daily_study_minutes || 60,
});

const ExamGoalBanner = ({
    student,
    goal,
    summary,
    examStructure,
    suggestedAction,
    ui,
    onSaveGoal,
    savingGoal,
    onLaunchSuggestedAction,
    onOpenSuggestedGuide,
}) => {
    const [isEditing, setIsEditing] = useState(false);
    const [goalError, setGoalError] = useState('');
    const [formState, setFormState] = useState(() => buildFormStateFromGoal(goal));

    const todayIso = getTodayLocalIso();
    const activeUni = goal?.target_university || 'unam';
    const officialScale =
        examStructure?.official_scale || summary?.official_scale || getOfficialQuestionScale(activeUni);

    const displayedPct = Math.max(
        0,
        Math.min(100, Number(summary?.projected_pct ?? summary?.average_score_pct ?? 0))
    );
    const targetPct = Math.max(40, Math.min(100, Number(goal?.target_score_pct || 80)));

    const projectedScore =
        summary?.total_attempts > 0
            ? Number.isFinite(summary?.projected_score)
                ? summary.projected_score
                : computeEquivalentScore(displayedPct, activeUni).equivalent
            : 0;
    const targetScore = computeEquivalentScore(targetPct, activeUni).equivalent;

    const ringGeometry = useMemo(() => {
        const circleRadius = 42;
        const circumference = 2 * Math.PI * circleRadius;
        const strokeDashoffset = circumference - (displayedPct / 100) * circumference;
        const trackPath = `M 50, 50 m -${circleRadius}, 0 a ${circleRadius},${circleRadius} 0 1,0 ${circleRadius * 2},0 a ${circleRadius},${circleRadius} 0 1,0 -${circleRadius * 2},0`;
        return { circleRadius, circumference, strokeDashoffset, trackPath };
    }, [displayedPct]);

    const hasExamDate = goal?.days_remaining !== null && goal?.days_remaining !== undefined;
    const countdownLabel = !hasExamDate
        ? null
        : goal.days_remaining <= 0
          ? 'Fecha alcanzada'
          : goal.days_remaining === 1
            ? 'Falta 1 día'
            : `Faltan ${goal.days_remaining} días`;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setGoalError('');
        const nextTargetScore = Number(formState.target_score_pct);
        const dailyMinutes = Number(formState.daily_study_minutes);
        if (!Number.isFinite(nextTargetScore) || nextTargetScore < 40 || nextTargetScore > 100) {
            setGoalError('La meta de puntaje debe estar entre 40% y 100%.');
            return;
        }
        if (!Number.isFinite(dailyMinutes) || dailyMinutes < 10 || dailyMinutes > 600) {
            setGoalError('Los minutos diarios de estudio deben estar entre 10 y 600.');
            return;
        }

        const payload = {
            ...formState,
            target_university: goal?.target_university || formState.target_university || 'unam',
            target_area_id: goal?.target_area_id || formState.target_area_id || 'area-1',
            exam_date: formState.exam_date ? formState.exam_date : null,
            target_score_pct: Math.round(nextTargetScore),
            daily_study_minutes: Math.round(dailyMinutes),
        };
        const result = await onSaveGoal(payload);
        const ok = result === true || result?.ok === true;
        if (ok) {
            setGoalError('');
            setIsEditing(false);
        } else {
            setGoalError(
                extractApiErrorMessage(
                    { response: { data: { detail: result?.error } } },
                    'No se pudo guardar tu meta. Revisa los datos e inténtalo de nuevo.'
                )
            );
        }
    };

    const simsCount = summary?.completed_full_simulators ?? summary?.completed_simulators_120 ?? 0;
    const diagCount = summary?.completed_diagnostics ?? 0;

    return (
        <GlowCard
            data-proximity-glow
            data-proximity-radius="320"
            className="propedeutico-detail__card proximity-border-glow"
            style={{ '--sph-divider': ui.cardBorder }}
        >
            <div className="eu-dash-hero">
                {/* Columna Izquierda: Identidad + Meta + Ciclo de Estudio */}
                <div className="eu-dash-hero__main">
                    <div className="eu-dash-hero__top">
                        <div>
                            <h2 className="eu-dash-hero__greeting">
                                Hola, {student?.full_name || 'Aspirante'}
                            </h2>
                            <p className="eu-dash-hero__subtitle">
                                {goal?.target_career ? `${goal.target_career} · ` : ''}
                                {goal?.daily_study_minutes || 60} min/día
                                {countdownLabel ? ` · ${countdownLabel}` : ''}
                                {' · '}Racha: {summary?.streak_days || 0} días
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setGoalError('');
                                if (!isEditing) {
                                    setFormState(buildFormStateFromGoal(goal));
                                }
                                setIsEditing((prev) => !prev);
                            }}
                            className="button button--ghost eu-dash-config-btn"
                            style={ui.ghostButtonStyle}
                        >
                            <Edit3 size={14} />
                            <span>{isEditing ? 'Cerrar' : 'Configurar meta'}</span>
                        </button>
                    </div>

                    {suggestedAction && (
                        <div
                            data-proximity-glow
                            data-proximity-radius="220"
                            className="eu-dash-next-step proximity-border-glow"
                            style={ui.highlightModeBoxStyle}
                        >
                            <div className="eu-dash-next-step__body">
                                <div className="eu-dash-next-step__eyebrow">
                                    <Compass size={14} aria-hidden="true" />
                                    <span>{suggestedAction.step_badge || 'Siguiente Paso Sugerido'}</span>
                                </div>
                                <h3>{suggestedAction.title}</h3>
                                <p>{suggestedAction.description}</p>
                            </div>
                            <div className="eu-dash-next-step__actions">
                                {suggestedAction.subject_id && onOpenSuggestedGuide && (
                                    <button
                                        type="button"
                                        onClick={() => onOpenSuggestedGuide(suggestedAction)}
                                        className="button button--ghost eu-dash-btn-sm"
                                        style={ui.ghostButtonStyle}
                                    >
                                        <BookOpen size={14} />
                                        <span>{suggestedAction.guide_cta_label || 'Abrir Ficha PDF'}</span>
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => onLaunchSuggestedAction?.(suggestedAction)}
                                    className="button eu-dash-btn-sm"
                                >
                                    <Play size={14} />
                                    <span>{suggestedAction.cta_label || 'Continuar'}</span>
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Columna Derecha: Puntaje Proyectado Real vs Meta */}
                <aside className="eu-dash-score-panel" style={ui.modeBoxStyle}>
                    <div className="eu-dash-ring-wrap">
                        <svg className="eu-dash-ring" viewBox="0 0 100 100" aria-hidden="true">
                            <path
                                d={ringGeometry.trackPath}
                                fill="none"
                                stroke="var(--sph-divider)"
                                strokeWidth="8"
                            />
                            <circle
                                cx="50"
                                cy="50"
                                r={ringGeometry.circleRadius}
                                fill="none"
                                stroke="var(--sph-accent-bright)"
                                strokeWidth="8"
                                strokeLinecap="round"
                                strokeDasharray={ringGeometry.circumference}
                                strokeDashoffset={ringGeometry.strokeDashoffset}
                            />
                        </svg>
                        <div className="eu-dash-ring__center">
                            <strong>{summary?.total_attempts > 0 ? `${projectedScore}/${officialScale}` : '--'}</strong>
                            <span>{summary?.total_attempts > 0 ? `${displayedPct}% est.` : 'Sin datos'}</span>
                        </div>
                    </div>

                    <div className="eu-dash-score-kpis">
                        <div className="eu-dash-score-kpis__row">
                            <span>Meta</span>
                            <strong>
                                {targetPct}% ({targetScore}/{officialScale})
                            </strong>
                        </div>
                        <div className="eu-dash-score-kpis__row">
                            <span>Mejor puntaje</span>
                            <strong>{summary?.total_attempts > 0 ? `${summary?.best_score_pct || 0}%` : '—'}</strong>
                        </div>
                        <div className="eu-dash-score-kpis__row">
                            <span>Exámenes</span>
                            <strong>
                                {simsCount} sim. · {diagCount} diag.
                            </strong>
                        </div>
                        <div className="eu-dash-score-kpis__row">
                            <span>Práctica acumulada</span>
                            <strong>
                                {summary?.total_study_hours || 0} h ({summary?.total_questions_answered || 0} react.)
                            </strong>
                        </div>
                    </div>
                </aside>
            </div>

            {isEditing && (
                <form onSubmit={handleSubmit} className="eu-dash-goal-form" style={{ borderTopColor: ui.cardBorder }}>
                    <div className="eu-dash-goal-form__grid">
                        <label className="eu-dash-field eu-dash-field--wide">
                            <span>Carrera objetivo (opcional)</span>
                            <input
                                type="text"
                                maxLength={120}
                                value={formState.target_career}
                                onChange={(e) => setFormState((prev) => ({ ...prev, target_career: e.target.value }))}
                                placeholder="Ej. Médico Cirujano"
                            />
                        </label>

                        <label className="eu-dash-field">
                            <span>Fecha de examen</span>
                            <input
                                type="date"
                                value={formState.exam_date || ''}
                                onChange={(e) => setFormState((prev) => ({ ...prev, exam_date: e.target.value }))}
                            />
                        </label>

                        <div className="eu-dash-field-pair">
                            <label className="eu-dash-field">
                                <span>Meta %</span>
                                <input
                                    type="number"
                                    min={40}
                                    max={100}
                                    value={formState.target_score_pct}
                                    onChange={(e) =>
                                        setFormState((prev) => ({ ...prev, target_score_pct: e.target.value }))
                                    }
                                />
                            </label>
                            <label className="eu-dash-field">
                                <span>Min/día</span>
                                <input
                                    type="number"
                                    min={10}
                                    max={600}
                                    step={5}
                                    value={formState.daily_study_minutes}
                                    onChange={(e) =>
                                        setFormState((prev) => ({ ...prev, daily_study_minutes: e.target.value }))
                                    }
                                />
                            </label>
                        </div>
                    </div>

                    {formState.exam_date && formState.exam_date < todayIso && (
                        <p className="eu-dash-goal-warn">
                            La fecha seleccionada ya pasó; actualízala si ya conoces tu próxima convocatoria.
                        </p>
                    )}

                    {goalError && (
                        <div role="alert" className="eu-dash-goal-error">
                            <AlertCircle size={15} />
                            <span>{goalError}</span>
                        </div>
                    )}

                    <div className="eu-dash-goal-form__actions">
                        <button
                            type="button"
                            onClick={() => {
                                setGoalError('');
                                setIsEditing(false);
                            }}
                            className="button button--ghost eu-dash-btn-sm"
                            style={ui.ghostButtonStyle}
                        >
                            <X size={14} />
                            <span>Cancelar</span>
                        </button>
                        <button type="submit" disabled={savingGoal} className="button eu-dash-btn-sm">
                            <Check size={14} />
                            <span>{savingGoal ? 'Guardando...' : 'Guardar meta'}</span>
                        </button>
                    </div>
                </form>
            )}
        </GlowCard>
    );
};

export default ExamGoalBanner;
