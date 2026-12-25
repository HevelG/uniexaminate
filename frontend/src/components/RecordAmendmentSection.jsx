import React, { useState, useEffect } from 'react';
import GlowCard from './GlowCard';
import api from '../services/apiClient';

const RECORD_TYPE_OPTIONS = [
    { value: 'Resultados / Simuladores', es: 'Resultados / Simuladores', en: 'Results / Simulators' },
    { value: 'Metas y Perfil', es: 'Metas y Perfil', en: 'Goals & Profile' },
    { value: 'Racha y Actividad', es: 'Racha y Actividad', en: 'Streak & Activity' },
    { value: 'Datos Personales', es: 'Datos Personales', en: 'Personal Details' },
    { value: 'Otro', es: 'Otro', en: 'Other' },
];

const LEGACY_RECORD_TYPE_LABELS = {
    'Grades': { es: 'Calificaciones (histórico)', en: 'Grades (legacy)' },
    'Attendance': { es: 'Asistencia (histórico)', en: 'Attendance (legacy)' },
    'Personal Details': { es: 'Datos Personales', en: 'Personal Details' },
    'Other': { es: 'Otro', en: 'Other' },
};

const RECORD_TYPE_LABEL_MAP = RECORD_TYPE_OPTIONS.reduce((acc, opt) => {
    acc[opt.value] = { es: opt.es, en: opt.en };
    return acc;
}, { ...LEGACY_RECORD_TYPE_LABELS });

const DEFAULT_RECORD_TYPE = RECORD_TYPE_OPTIONS[0].value;

const RecordAmendmentSection = ({ currentLang = 'es' }) => {
    const langKey = currentLang === 'en' ? 'en' : 'es';
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        record_type: DEFAULT_RECORD_TYPE,
        description: ''
    });
    const [feedback, setFeedback] = useState(null);

    const rootBaseUrl = (api.defaults.baseURL || 'http://localhost:8000/api/v1').replace(/\/api\/v1\/?$/, '');

    useEffect(() => {
        let active = true;
        const loadRequests = async () => {
            try {
                const response = await api.get('/api/amendments/', { baseURL: rootBaseUrl });
                if (active) {
                    setRequests(Array.isArray(response.data) ? response.data : []);
                }
            } catch (error) {
                console.error('Error fetching amendment requests:', error);
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        };
        loadRequests();
        return () => {
            active = false;
        };
    }, [rootBaseUrl]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setFeedback(null);
        try {
            const response = await api.post('/api/amendments/', formData, { baseURL: rootBaseUrl });
            setRequests((prev) => [response.data, ...prev]);
            setFormData({ record_type: DEFAULT_RECORD_TYPE, description: '' });
            setFeedback({
                type: 'success',
                text: langKey === 'es' ? 'Solicitud enviada correctamente.' : 'Request submitted successfully.'
            });
        } catch (error) {
            console.error('Error submitting amendment request:', error);
            setFeedback({
                type: 'error',
                text: langKey === 'es' ? 'Error al enviar la solicitud.' : 'Failed to submit request.'
            });
        } finally {
            setSubmitting(false);
        }
    };

    const translateRecordType = (recordType) => {
        const entry = RECORD_TYPE_LABEL_MAP[recordType];
        return entry ? entry[langKey] : recordType;
    };

    const translateStatus = (status) => {
        const statuses = {
            'pending': langKey === 'es' ? 'Pendiente' : 'Pending',
            'approved': langKey === 'es' ? 'Aprobada' : 'Approved',
            'rejected': langKey === 'es' ? 'Rechazada' : 'Rejected'
        };
        return statuses[status] || status;
    };

    return (
        <GlowCard className="p-6 md:p-8 backdrop-blur-md bg-[#F8F8F8] dark:bg-[#161b22] border border-[var(--sph-divider)] shadow-sm dark:shadow-none rounded-2xl flex flex-col gap-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-xl font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--sph-primary)] shrink-0" aria-hidden="true">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                        </svg>
                        {langKey === 'es' ? 'Solicitud de Enmienda de Expediente' : 'Record Amendment Request'}
                    </h2>
                    <p className="text-sm text-neutral-600 dark:text-neutral-300 mt-1 max-w-2xl">
                        {langKey === 'es'
                            ? 'Si consideras que algún registro de tu cuenta (como resultados en simuladores, metas, racha o datos personales) es inexacto, puedes solicitar una enmienda oficial aquí.'
                            : 'If you believe any account record (such as simulator results, goals, streak, or personal details) is inaccurate, you can request an official amendment here.'}
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Form to submit a new request */}
                <form onSubmit={handleSubmit} className="flex flex-col gap-4 bg-white dark:bg-[#11161c] p-5 rounded-2xl border border-[var(--sph-divider)] shadow-sm dark:shadow-none">
                    <h3 className="text-sm font-bold text-neutral-700 dark:text-neutral-200 uppercase tracking-widest">
                        {langKey === 'es' ? 'Nueva Solicitud' : 'New Request'}
                    </h3>

                    {feedback && (
                        <div
                            role={feedback.type === 'error' ? 'alert' : 'status'}
                            aria-live="polite"
                            className={`text-xs font-semibold px-3 py-2 rounded-lg border ${
                                feedback.type === 'error'
                                    ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30'
                                    : 'bg-green-50 dark:bg-green-500/15 text-green-800 dark:text-green-300 border-green-200 dark:border-green-500/30'
                            }`}
                        >
                            {feedback.text}
                        </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="amendment-record-type" className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                            {langKey === 'es' ? 'Tipo de Registro' : 'Record Type'}
                        </label>
                        <select
                            id="amendment-record-type"
                            name="record_type"
                            value={formData.record_type}
                            onChange={handleChange}
                            className="bg-[#F8F8F8] dark:bg-[#161b22] border border-black/15 dark:border-white/15 rounded-xl px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-[var(--sph-accent)] focus:ring-1 focus:ring-[var(--sph-accent)] transition-all"
                            required
                        >
                            {RECORD_TYPE_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value} className="bg-white dark:bg-[#161b22] text-neutral-900 dark:text-neutral-100">
                                    {option[langKey]}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label htmlFor="amendment-description" className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                            {langKey === 'es' ? 'Descripción de la Inexactitud' : 'Description of Inaccuracy'}
                        </label>
                        <textarea
                            id="amendment-description"
                            name="description"
                            value={formData.description}
                            onChange={handleChange}
                            placeholder={langKey === 'es' ? 'Describe detalladamente qué está mal y cuál debería ser la corrección...' : 'Describe in detail what is wrong and what the correction should be...'}
                            className="bg-[#F8F8F8] dark:bg-[#161b22] border border-black/15 dark:border-white/15 rounded-xl px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-[var(--sph-accent)] focus:ring-1 focus:ring-[var(--sph-accent)] transition-all min-h-[100px] resize-y"
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={submitting}
                        className={`mt-2 py-2.5 px-4 rounded-xl text-sm font-bold text-white transition-all flex items-center justify-center gap-2 ${
                            submitting
                                ? 'bg-[var(--sph-button-bg)] opacity-55 cursor-not-allowed'
                                : 'bg-[var(--sph-button-bg)] hover:bg-[var(--sph-button-hover-bg)] active:scale-[0.98]'
                        }`}
                    >
                        {submitting
                            ? (langKey === 'es' ? 'Enviando...' : 'Submitting...')
                            : (langKey === 'es' ? 'Enviar Solicitud' : 'Submit Request')
                        }
                    </button>
                </form>

                {/* History of requests */}
                <div className="flex flex-col gap-4 bg-white dark:bg-[#11161c] p-5 rounded-2xl border border-[var(--sph-divider)] shadow-sm dark:shadow-none">
                    <h3 className="text-sm font-bold text-neutral-700 dark:text-neutral-200 uppercase tracking-widest">
                        {langKey === 'es' ? 'Historial de Solicitudes' : 'Requests History'}
                    </h3>

                    {loading ? (
                        <div className="text-xs text-neutral-600 dark:text-neutral-400 text-center py-8">
                            {langKey === 'es' ? 'Cargando historial...' : 'Loading history...'}
                        </div>
                    ) : requests.length === 0 ? (
                        <div className="text-xs text-neutral-600 dark:text-neutral-400 text-center py-8 italic border border-dashed border-black/15 dark:border-white/15 rounded-xl">
                            {langKey === 'es' ? 'No tienes solicitudes de enmienda previas.' : 'You have no previous amendment requests.'}
                        </div>
                    ) : (
                        <div className="flex-1 overflow-y-auto max-h-[300px] space-y-3 pr-1 scrollbar-thin">
                            {requests.map(req => (
                                <div key={req.id} className="p-3.5 bg-[#F8F8F8] dark:bg-[#161b22] border border-[var(--sph-divider)] rounded-xl flex flex-col gap-2">
                                    <div className="flex justify-between items-center gap-2">
                                        <span className="text-xs font-bold text-neutral-900 dark:text-white">
                                            {translateRecordType(req.record_type)}
                                        </span>
                                        <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full shrink-0 ${
                                            req.status === 'pending' ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30' :
                                            req.status === 'approved' ? 'bg-green-50 dark:bg-green-500/15 text-green-800 dark:text-green-300 border border-green-200 dark:border-green-500/30' :
                                            'bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30'
                                        }`}>
                                            {translateStatus(req.status)}
                                        </span>
                                    </div>
                                    <p className="text-xs text-neutral-700 dark:text-neutral-300">
                                        {req.description}
                                    </p>
                                    <div className="flex justify-between items-center mt-1">
                                        <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                            {new Date(req.requested_at).toLocaleDateString()}
                                        </span>
                                        {req.resolved_at && (
                                            <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                                {langKey === 'es' ? 'Resuelta:' : 'Resolved:'}{' '}
                                                {new Date(req.resolved_at).toLocaleDateString()}
                                            </span>
                                        )}
                                    </div>
                                    {req.resolution_notes && (
                                        <div className="mt-1 p-2.5 rounded-lg bg-[var(--sph-pill-bg)] border border-[var(--sph-pill-border)] text-xs text-neutral-700 dark:text-neutral-200">
                                            <span className="font-semibold text-[var(--sph-primary)]">
                                                {langKey === 'es' ? 'Notas de resolución: ' : 'Resolution notes: '}
                                            </span>
                                            <span>{req.resolution_notes}</span>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </GlowCard>
    );
};

export default RecordAmendmentSection;
