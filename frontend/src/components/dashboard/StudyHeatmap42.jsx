import React, { useMemo, useState } from 'react';
import { Calendar } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const WEEKDAY_HEADERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const getHeatmapCellStyle = (level, isSelected) => {
    const selectedRing = isSelected ? { outline: '2px solid var(--sph-primary)', outlineOffset: '1px' } : {};
    if (level === 3) {
        return {
            backgroundColor: 'var(--sph-button-bg)',
            borderColor: 'var(--sph-accent-bright)',
            ...selectedRing,
        };
    }
    if (level === 2) {
        return {
            backgroundColor: 'rgba(var(--sph-primary-rgb), 0.48)',
            borderColor: 'rgba(var(--sph-primary-rgb), 0.65)',
            ...selectedRing,
        };
    }
    if (level === 1) {
        return {
            backgroundColor: 'rgba(var(--sph-primary-rgb), 0.20)',
            borderColor: 'rgba(var(--sph-primary-rgb), 0.35)',
            ...selectedRing,
        };
    }
    return {
        backgroundColor: 'var(--sph-surface)',
        borderColor: 'var(--sph-divider)',
        ...selectedRing,
    };
};

const sliceRecentSixCalendarWeeks = (items) => {
    if (!Array.isArray(items) || items.length === 0) return [];
    const lastIso = items[items.length - 1]?.date;
    if (lastIso) {
        const parsed = new Date(`${lastIso}T12:00:00`);
        if (!Number.isNaN(parsed.getTime())) {
            const lastWeekDays = ((parsed.getDay() + 6) % 7) + 1; // 1 (Lun) .. 7 (Dom)
            return items.slice(-(35 + lastWeekDays));
        }
    }
    return items.slice(-42);
};

const StudyHeatmap42 = ({ engagementHistory }) => {
    const { theme, palette } = useTheme();
    const [hoverDate, setHoverDate] = useState(null);
    const [selectedDate, setSelectedDate] = useState(null);

    const recentSlice = useMemo(() => sliceRecentSixCalendarWeeks(engagementHistory?.history), [engagementHistory]);

    const calendarCells = useMemo(() => {
        if (!recentSlice.length) return [];
        const firstIso = recentSlice[0]?.date;
        let leadingEmpty = 0;
        if (firstIso) {
            const parsed = new Date(`${firstIso}T12:00:00`);
            if (!Number.isNaN(parsed.getTime())) {
                leadingEmpty = (parsed.getDay() + 6) % 7; // 0 = Lunes .. 6 = Domingo
            }
        }
        return [
            ...Array.from({ length: leadingEmpty }, (_, idx) => ({ isPad: true, key: `pad-${idx}` })),
            ...recentSlice.map((cell) => ({ isPad: false, key: cell.date, ...cell })),
        ];
    }, [recentSlice]);

    const activeDate = selectedDate ?? hoverDate;
    const activeCell = useMemo(
        () => recentSlice.find((cell) => cell.date === activeDate) || null,
        [recentSlice, activeDate]
    );

    const activeDaysCount = useMemo(
        () => recentSlice.filter((cell) => (cell.attempts_count || 0) > 0 || (cell.study_events_count || 0) > 0).length,
        [recentSlice]
    );

    const handleCellClick = (date) => {
        setSelectedDate((prev) => {
            if (prev === date) {
                setHoverDate(null);
                return null;
            }
            return date;
        });
    };

    const handleCellKeyDown = (event) => {
        if (event.key === 'Escape') {
            setSelectedDate(null);
            setHoverDate(null);
        }
    };

    return (
        <div className="eu-dash-subpanel" data-palette={palette} data-theme={theme}>
            <div className="eu-dash-subpanel__head">
                <div className="eu-dash-subpanel__title">
                    <Calendar size={16} aria-hidden="true" />
                    <span>Constancia · Últimas 6 semanas</span>
                </div>
                <span className="eu-dash-heatmap-stat">
                    {activeDaysCount} de {recentSlice.length || 42} días activos
                </span>
            </div>

            {recentSlice.length === 0 ? (
                <p className="eu-dash-empty-text">Sin actividad registrada todavía.</p>
            ) : (
                <div className="eu-dash-heatmap-grid-wrap">
                    <div className="eu-dash-heatmap-weekdays" aria-hidden="true">
                        {WEEKDAY_HEADERS.map((d) => (
                            <span key={d}>{d}</span>
                        ))}
                    </div>
                    <div className="eu-dash-heatmap-grid" role="grid" aria-label="Actividad de estudio de los últimos 42 días">
                        {calendarCells.map((cell) => {
                            if (cell.isPad) {
                                return <span key={cell.key} className="eu-dash-heatmap-pad" aria-hidden="true" />;
                            }
                            const hasStudyWork = (cell.attempts_count || 0) > 0 || (cell.study_events_count || 0) > 0;
                            const cellLevel = !hasStudyWork ? 0 : [0, 1, 2, 3].includes(cell.level) ? cell.level : 0;
                            const isSelected = selectedDate === cell.date;
                            const summaryText = `${cell.date_label}: ${cell.attempts_count} evaluaciones · ${cell.study_events_count} guías (${cell.study_minutes} min)`;
                            return (
                                <button
                                    key={cell.key}
                                    type="button"
                                    onMouseEnter={() => setHoverDate(cell.date)}
                                    onMouseLeave={() => setHoverDate((prev) => (prev === cell.date ? null : prev))}
                                    onFocus={() => setHoverDate(cell.date)}
                                    onBlur={() => setHoverDate((prev) => (prev === cell.date ? null : prev))}
                                    onClick={() => handleCellClick(cell.date)}
                                    onKeyDown={handleCellKeyDown}
                                    aria-pressed={isSelected}
                                    aria-label={summaryText}
                                    title={summaryText}
                                    style={getHeatmapCellStyle(cellLevel, isSelected)}
                                    className="eu-dash-heatmap-cell"
                                />
                            );
                        })}
                    </div>
                </div>
            )}

            <div className="eu-dash-heatmap-foot">
                <span className="eu-dash-heatmap-foot__detail">
                    {activeCell
                        ? `${activeCell.date_label}: ${activeCell.attempts_count} eval. · ${activeCell.study_events_count} guías · ${activeCell.study_minutes} min`
                        : 'Selecciona un día para ver el detalle.'}
                </span>
                <div className="eu-dash-heatmap-legend" aria-hidden="true">
                    <span>Menos</span>
                    {[0, 1, 2, 3].map((lvl) => (
                        <span key={lvl} className="eu-dash-heatmap-legend__box" style={getHeatmapCellStyle(lvl, false)} />
                    ))}
                    <span>Más</span>
                </div>
            </div>
        </div>
    );
};

export default StudyHeatmap42;
