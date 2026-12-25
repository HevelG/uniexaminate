import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import GlowCard from '../components/GlowCard';
import './Contacto_soporte.css';

const SUPPORT_EMAIL = 'soporte@examinateuni.mx';

const Contacto_soporte = () => {
    const { t, i18n } = useTranslation();
    const [searchParams] = useSearchParams();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [status, setStatus] = useState({ type: '', message: '' });
    const [lastMailtoUrl, setLastMailtoUrl] = useState('');
    const [copied, setCopied] = useState(false);
    const [formData, setFormData] = useState({
        category: '',
        subject: '',
        message: ''
    });

    const hasUserEditedRef = useRef(false);
    const statusTimerRef = useRef(null);
    const copyTimerRef = useRef(null);

    useEffect(() => {
        document.title = `${t('page_support_title')} | UniEXAMínate`;
    }, [t]);

    useEffect(() => {
        return () => {
            if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        };
    }, []);

    useEffect(() => {
        const ref = searchParams.get('ref');
        if (ref !== 'invite_request' || hasUserEditedRef.current) return;

        const isEn = i18n.language?.startsWith('en');
        setFormData((prev) => {
            if (prev.category || prev.subject || prev.message) {
                return prev;
            }
            return {
                category: 'registration',
                subject: isEn ? 'New Student' : 'Nuevo Alumno',
                message: isEn
                    ? 'I request access to the platform and its simulators...'
                    : 'Solicito acceso a la plataforma y sus simuladores...'
            };
        });
    }, [searchParams, i18n.language]);

    const handleChange = (e) => {
        hasUserEditedRef.current = true;
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleCopyEmail = async () => {
        try {
            if (!navigator.clipboard?.writeText) {
                throw new Error('Clipboard unavailable');
            }
            await navigator.clipboard.writeText(SUPPORT_EMAIL);
            setCopied(true);
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
            copyTimerRef.current = setTimeout(() => setCopied(false), 3000);
        } catch {
            setStatus({
                type: 'info',
                message: `Correo de soporte: ${SUPPORT_EMAIL}`
            });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // --- CONFIGURACIÓN DE INTEGRACIÓN ---
        // Cambia USE_BACKEND a true cuando el endpoint esté listo en el servidor
        const USE_BACKEND = false;
        const BACKEND_URL = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1'}/support/`;
        // ------------------------------------

        if (USE_BACKEND) {
            setIsSubmitting(true);
            setStatus({ type: 'info', message: t('support_submit_opening', 'Enviando mensaje...') });

            try {
                const response = await fetch(BACKEND_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(formData)
                });

                if (response.ok) {
                    setStatus({ type: 'success', message: t('support_status_success') });
                    hasUserEditedRef.current = false;
                    setFormData({ category: '', subject: '', message: '' });
                } else {
                    throw new Error('Server error');
                }
            } catch {
                setStatus({ type: 'error', message: t('support_status_error') });
            } finally {
                setIsSubmitting(false);
            }
        } else {
            // Lógica mailto: con fallback para reenviar o copiar correo sin perder lo escrito
            const categoryLabel = formData.category ? t(`support_category_${formData.category.replace('-', '_')}`) : '';
            const bodyLines = [];

            if (categoryLabel) {
                bodyLines.push(`${t('support_category_label', 'Categoría')}: ${categoryLabel}`);
            }
            if (formData.message) {
                bodyLines.push('', formData.message);
            }

            const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(formData.subject)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
            setLastMailtoUrl(mailto);

            setStatus({
                type: 'info',
                message: t('support_submit_opening', 'Abriendo tu correo...')
            });

            window.location.href = mailto;

            if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
            statusTimerRef.current = setTimeout(() => setStatus({ type: '', message: '' }), 6000);
        }
    };

    return (
        <main className="static-page support-page">
            <section className="propedeutico-hero support-hero">
                <h1 className="propedeutico-hero__title">{t('page_support_heading')}</h1>
                <p className="propedeutico-hero__subtitle">{t('support_greeting')}</p>
            </section>

            <GlowCard
                tagName="section"
                data-proximity-glow
                data-proximity-radius="320"
                className="support-card proximity-border-glow"
            >
                <form className="support-form" id="support-form" onSubmit={handleSubmit}>
                    <div className="support-field">
                        <label htmlFor="support-category">{t('support_category_label')}</label>
                        <select
                            id="support-category"
                            name="category"
                            required
                            value={formData.category}
                            onChange={handleChange}
                            data-proximity-glow
                            data-proximity-radius="180"
                            className="proximity-input-glow"
                        >
                            <option value="" disabled hidden>{t('support_category_placeholder')}</option>
                            <option value="registration">{t('support_category_registration')}</option>
                            <option value="course-request">{t('support_category_course_request')}</option>
                            <option value="account">{t('support_category_account')}</option>
                            <option value="payments">{t('support_category_payments')}</option>
                            <option value="custom-plans">{t('support_category_custom_plans')}</option>
                            <option value="technical">{t('support_category_technical')}</option>
                            <option value="courses">{t('support_category_courses')}</option>
                            <option value="security">{t('support_category_security')}</option>
                            <option value="other">{t('support_category_other')}</option>
                        </select>
                    </div>

                    <div className="support-field">
                        <label htmlFor="support-subject">{t('support_subject_label')}</label>
                        <input
                            type="text"
                            id="support-subject"
                            name="subject"
                            required
                            placeholder={t('support_subject_placeholder')}
                            value={formData.subject}
                            onChange={handleChange}
                            data-proximity-glow
                            data-proximity-radius="180"
                            className="proximity-input-glow"
                        />
                    </div>

                    <div className="support-field">
                        <label htmlFor="support-message">{t('support_message_label')}</label>
                        <textarea
                            id="support-message"
                            name="message"
                            rows="5"
                            required
                            placeholder={t('support_message_placeholder')}
                            value={formData.message}
                            onChange={handleChange}
                            data-proximity-glow
                            data-proximity-radius="180"
                            className="proximity-input-glow"
                        ></textarea>
                        <p className="support-hint">{t('support_message_hint')}</p>
                    </div>

                    <div className="support-actions">
                        <button
                            type="submit"
                            className="button primary-button"
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? '...' : t('support_submit_label')}
                        </button>
                    </div>

                    {status.message && (
                        <p
                            className={`support-status ${status.type}`}
                            role={status.type === 'error' ? 'alert' : 'status'}
                            aria-live="polite"
                        >
                            {status.message}
                        </p>
                    )}

                    <div className="mt-2 pt-4 border-t border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-center gap-3 text-sm">
                        <span className="text-slate-700 dark:text-slate-300">
                            Correo directo: <strong className="text-slate-900 dark:text-white">{SUPPORT_EMAIL}</strong>
                        </span>
                        <button
                            type="button"
                            onClick={handleCopyEmail}
                            className="px-3.5 py-2 rounded-xl border border-[var(--sph-divider)] bg-[var(--sph-surface-muted)] dark:bg-[#11161c] text-slate-800 dark:text-slate-100 text-xs font-bold hover:border-[var(--sph-accent)] transition-colors"
                        >
                            {copied ? '¡Correo copiado!' : 'Copiar correo'}
                        </button>
                        {lastMailtoUrl && (
                            <a
                                href={lastMailtoUrl}
                                className="px-3.5 py-2 rounded-xl bg-[var(--sph-button-bg)] hover:bg-[var(--sph-button-hover-bg)] text-white text-xs font-bold transition-colors"
                            >
                                Volver a abrir correo
                            </a>
                        )}
                    </div>
                </form>
            </GlowCard>
        </main>
    );
};

export default Contacto_soporte;
