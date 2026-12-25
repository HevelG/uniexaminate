import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import GlowCard from '../components/GlowCard';
import './Suggestions.css';

const SUGGESTIONS_EMAIL = 'sugerencias@examinateuni.mx';

const Suggestions = () => {
    const { t } = useTranslation();
    const { user } = useAuth();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [status, setStatus] = useState({ type: '', message: '' });
    const [lastMailtoUrl, setLastMailtoUrl] = useState('');
    const [copied, setCopied] = useState(false);
    const [formData, setFormData] = useState({
        type: '',
        subject: '',
        message: ''
    });

    const statusTimerRef = useRef(null);
    const copyTimerRef = useRef(null);

    useEffect(() => {
        document.title = `${t('page_feedback_title')} | UniEXAMínate`;
    }, [t]);

    useEffect(() => {
        return () => {
            if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        };
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleCopyEmail = async () => {
        try {
            if (!navigator.clipboard?.writeText) {
                throw new Error('Clipboard unavailable');
            }
            await navigator.clipboard.writeText(SUGGESTIONS_EMAIL);
            setCopied(true);
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
            copyTimerRef.current = setTimeout(() => setCopied(false), 3000);
        } catch {
            setStatus({
                type: 'info',
                message: `Correo de sugerencias: ${SUGGESTIONS_EMAIL}`
            });
        }
    };

    const handleResetForm = () => {
        setFormData({ type: '', subject: '', message: '' });
        setLastMailtoUrl('');
        setStatus({ type: '', message: '' });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // --- CONFIGURACIÓN DE INTEGRACIÓN ---
        // Cambia USE_BACKEND a true cuando el endpoint esté listo en el servidor
        const USE_BACKEND = false;
        const BACKEND_URL = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'}/suggestions/`;
        // ------------------------------------

        if (USE_BACKEND) {
            setIsSubmitting(true);
            setStatus({ type: 'info', message: t('support_submit_opening', 'Enviando...') });

            try {
                const response = await fetch(BACKEND_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(formData)
                });

                if (response.ok) {
                    try {
                        localStorage.setItem(`eu_${user?.id || 'guest'}_sugerencia_enviada`, 'true');
                    } catch {
                        // Ignorar errores de acceso a localStorage
                    }
                    setStatus({ type: 'success', message: t('support_status_success') });
                    setFormData({ type: '', subject: '', message: '' });
                } else {
                    throw new Error('Server error');
                }
            } catch {
                setStatus({ type: 'error', message: t('support_status_error') });
            } finally {
                setIsSubmitting(false);
            }
        } else {
            // Fallback mailto: sin bloquear como enviado en localStorage ni perder lo escrito
            const typeLabel = formData.type ? t(`feedback_type_${formData.type}`) : '';
            const bodyLines = [];

            if (typeLabel) {
                bodyLines.push(`${t('feedback_type_label')}: ${typeLabel}`);
            }
            if (formData.message) {
                bodyLines.push('', formData.message);
            }

            const mailto = `mailto:${SUGGESTIONS_EMAIL}?subject=${encodeURIComponent(`[Sugerencia] ${formData.subject}`)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
            setLastMailtoUrl(mailto);

            setStatus({
                type: 'info',
                message: t('support_submit_opening', 'Abriendo correo...')
            });

            window.location.href = mailto;

            if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
            statusTimerRef.current = setTimeout(() => setStatus({ type: '', message: '' }), 6000);
        }
    };

    return (
        <main className="static-page suggestions-page">
            <section className="propedeutico-hero suggestions-hero">
                <h1 className="propedeutico-hero__title">{t('page_feedback_heading')}</h1>
                <p className="propedeutico-hero__subtitle">{t('feedback_intro')}</p>
            </section>

            <GlowCard
                tagName="section"
                data-proximity-glow
                data-proximity-radius="320"
                className="suggestions-card proximity-border-glow"
            >
                <form className="suggestions-form" onSubmit={handleSubmit}>
                    <div className="suggestions-field">
                        <label htmlFor="feedback-type">{t('feedback_type_label')}</label>
                        <select
                            id="feedback-type"
                            name="type"
                            required
                            value={formData.type}
                            onChange={handleChange}
                            data-proximity-glow
                            data-proximity-radius="180"
                            className="proximity-input-glow"
                        >
                            <option value="" disabled hidden>{t('feedback_type_placeholder')}</option>
                            <option value="feature">{t('feedback_type_feature')}</option>
                            <option value="content">{t('feedback_type_content')}</option>
                            <option value="usability">{t('feedback_type_usability')}</option>
                            <option value="bug">{t('feedback_type_bug')}</option>
                            <option value="other">{t('feedback_type_other')}</option>
                        </select>
                    </div>

                    <div className="suggestions-field">
                        <label htmlFor="suggestions-subject">{t('feedback_subject_label')}</label>
                        <input
                            type="text"
                            id="suggestions-subject"
                            name="subject"
                            required
                            placeholder={t('feedback_subject_placeholder')}
                            value={formData.subject}
                            onChange={handleChange}
                            data-proximity-glow
                            data-proximity-radius="180"
                            className="proximity-input-glow"
                        />
                    </div>

                    <div className="suggestions-field">
                        <label htmlFor="suggestions-message">{t('feedback_message_label')}</label>
                        <textarea
                            id="suggestions-message"
                            name="message"
                            rows="5"
                            required
                            placeholder={t('feedback_message_placeholder')}
                            value={formData.message}
                            onChange={handleChange}
                            data-proximity-glow
                            data-proximity-radius="180"
                            className="proximity-input-glow"
                        ></textarea>
                        <p className="suggestions-hint">{t('feedback_message_hint')}</p>
                    </div>

                    <div className="suggestions-actions">
                        <button
                            type="submit"
                            className="button primary-button"
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? '...' : t('feedback_submit_label')}
                        </button>
                    </div>

                    {status.message && (
                        <p
                            className={`suggestions-status ${status.type}`}
                            role={status.type === 'error' ? 'alert' : 'status'}
                            aria-live="polite"
                        >
                            {status.message}
                        </p>
                    )}

                    <div className="mt-2 pt-4 border-t border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-center gap-3 text-sm">
                        <span className="text-slate-700 dark:text-slate-300">
                            Correo directo: <strong className="text-slate-900 dark:text-white">{SUGGESTIONS_EMAIL}</strong>
                        </span>
                        <button
                            type="button"
                            onClick={handleCopyEmail}
                            className="px-3.5 py-2 rounded-xl border border-[var(--sph-divider)] bg-[var(--sph-surface-muted)] dark:bg-[#11161c] text-slate-800 dark:text-slate-100 text-xs font-bold hover:border-[var(--sph-accent)] transition-colors"
                        >
                            {copied ? '¡Correo copiado!' : 'Copiar correo'}
                        </button>
                        {lastMailtoUrl && (
                            <>
                                <a
                                    href={lastMailtoUrl}
                                    className="px-3.5 py-2 rounded-xl bg-[var(--sph-button-bg)] hover:bg-[var(--sph-button-hover-bg)] text-white text-xs font-bold transition-colors"
                                >
                                    Reenviar por correo
                                </a>
                                <button
                                    type="button"
                                    onClick={handleResetForm}
                                    className="px-3.5 py-2 rounded-xl border border-[var(--sph-divider)] bg-[var(--sph-surface-muted)] dark:bg-[#11161c] text-slate-800 dark:text-slate-100 text-xs font-bold hover:border-[var(--sph-accent)] transition-colors"
                                >
                                    Limpiar formulario
                                </button>
                            </>
                        )}
                    </div>
                </form>
            </GlowCard>
        </main>
    );
};

export default Suggestions;
