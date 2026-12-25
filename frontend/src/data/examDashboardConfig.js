import { getGuideCatalogForUniversity } from './knowledgeAreas';

export const DASHBOARD_UNIVERSITIES = [
    { id: 'unam', label: 'UNAM (Licenciatura)', shortLabel: 'UNAM' },
    { id: 'ipn', label: 'IPN (Nivel Superior)', shortLabel: 'IPN' },
    { id: 'exani2', label: 'EXANI-II (CENEVAL)', shortLabel: 'EXANI-II' },
    { id: 'other', label: 'Otra Universidad', shortLabel: 'Otra' },
];

export const OFFICIAL_QUESTION_SCALE_BY_UNIVERSITY = {
    unam: 120,
    ipn: 140,
    exani2: 138,
};

export const getOfficialQuestionScale = (universityId) => {
    const normalized = String(universityId || 'unam').trim().toLowerCase();
    return OFFICIAL_QUESTION_SCALE_BY_UNIVERSITY[normalized] || 120;
};

export const computeEquivalentScore = (scorePct = 0, universityId = 'unam') => {
    const scale = getOfficialQuestionScale(universityId);
    const pct = Math.max(0, Math.min(100, Number(scorePct) || 0));
    return {
        equivalent: Math.round((pct / 100) * scale),
        scale,
    };
};

export const extractApiErrorMessage = (err, fallbackMessage, preferredFields = []) => {
    const data = err?.response?.data;
    if (!data) return fallbackMessage;
    if (typeof data === 'string' && data.trim()) return data;
    if (typeof data.detail === 'string' && data.detail.trim()) return data.detail;
    if (typeof data === 'object') {
        for (const key of preferredFields) {
            const val = data[key];
            if (Array.isArray(val) && val[0]) return String(val[0]);
            if (typeof val === 'string' && val.trim()) return val;
        }
        for (const val of Object.values(data)) {
            if (Array.isArray(val) && val[0]) return String(val[0]);
            if (typeof val === 'string' && val.trim()) return val;
        }
    }
    return fallbackMessage;
};

export const EXAM_MODE_LABELS = {
    diagnostico_simple: 'Diagnóstico',
    diagnostico_completo: 'Diagnóstico',
    simulador_120: 'Simulador',
    examen_personalizado: 'Simulador',
    practica_asignatura: 'Práctica por Asignatura',
};

export const buildSimulatorPath = ({ university, area, subject, mode, tab } = {}) => {
    const params = new URLSearchParams();
    if (university) params.set('university', university);
    if (area) params.set('area', area);
    if (tab) params.set('tab', tab);
    if (subject) params.set('subject', subject);
    if (mode) params.set('mode', mode);
    const qs = params.toString();
    return qs ? `/simulador?${qs}` : '/simulador';
};

export const getAreasForGoalUniversity = (universityId) => {
    const normalized = universityId === 'ipn' || universityId === 'exani2' ? universityId : 'unam';
    return getGuideCatalogForUniversity(normalized).map((item) => ({
        id: item.id,
        label: item.shortBadge ? `${item.shortBadge} · ${item.shortTitle}` : item.title,
        shortTitle: item.shortTitle,
    }));
};

export const resolveGoalAreaLabel = (universityId, areaId) => {
    const areas = getAreasForGoalUniversity(universityId);
    const match = areas.find((item) => item.id === areaId);
    if (match) return match.label;
    return areas[0]?.label || areaId || 'Área I';
};

export const resolveUniversityLabel = (universityId) => {
    const match = DASHBOARD_UNIVERSITIES.find((item) => item.id === universityId);
    return match ? match.shortLabel : (universityId || 'UNAM').toUpperCase();
};

export const formatStudyMinutesLabel = (seconds = 0) => {
    const mins = Math.round((Number(seconds) || 0) / 60);
    if (mins < 60) return `${mins} min`;
    const hours = Math.floor(mins / 60);
    const rem = mins % 60;
    return rem > 0 ? `${hours} h ${rem} min` : `${hours} h`;
};

export const formatShortDate = (isoString) => {
    if (!isoString) return 'Sin registro';
    const dt = new Date(isoString);
    if (Number.isNaN(dt.getTime())) return 'Sin registro';
    return dt.toLocaleDateString('es-MX', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

export const buildCsvAndDownload = (filename, headers, rows) => {
    const escapeCell = (value) => {
        let text = String(value ?? '');
        if (/^[=+\-@\t\r]/.test(text)) {
            text = `'${text}`;
        }
        if (/[",\n\r]/.test(text)) {
            return `"${text.replace(/"/g, '""')}"`;
        }
        return text;
    };
    const csvLines = [
        headers.map(escapeCell).join(','),
        ...rows.map((row) => row.map(escapeCell).join(',')),
    ];
    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
};
