import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import GlowCard from '../components/GlowCard';

const SUPPORT_EMAIL = 'soporte@examinateuni.mx';

const TermsAndConditions = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [copiedEmail, setCopiedEmail] = useState(false);
    const [copyFallback, setCopyFallback] = useState('');
    const copyTimerRef = useRef(null);

    useEffect(() => {
        document.title = `${t('legal_terms_title', 'Términos y Condiciones de Uso')} | UniEXAMínate`;
        return () => {
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        };
    }, [t]);

    const handleCopySupportEmail = async () => {
        try {
            if (!navigator.clipboard?.writeText) {
                throw new Error('Clipboard unavailable');
            }
            await navigator.clipboard.writeText(SUPPORT_EMAIL);
            setCopiedEmail(true);
            setCopyFallback('');
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
            copyTimerRef.current = setTimeout(() => setCopiedEmail(false), 3000);
        } catch {
            setCopyFallback(`Correo de soporte: ${SUPPORT_EMAIL}`);
        }
    };

    const handleInternalLinks = (e) => {
        const anchor = e.target.closest('a');
        if (!anchor) return;
        const href = anchor.getAttribute('href');
        if (href && href.startsWith('/')) {
            e.preventDefault();
            navigate(href);
        }
    };

    return (
        <main className="min-h-screen bg-[var(--sph-bg,#EAEBEB)] dark:bg-[#0e1116] text-[var(--sph-text)] pt-[clamp(2rem,4vw,3rem)] pb-16 px-4 sm:px-6 md:px-12 transition-colors duration-300">
            <section className="propedeutico-hero max-w-4xl mx-auto mb-7">
                <h1 className="propedeutico-hero__title legal-suite-title">
                    {t('legal_terms_title')}
                </h1>
            </section>

            <GlowCard
                data-proximity-glow
                data-proximity-radius="320"
                className="legal-suite-card proximity-border-glow max-w-4xl mx-auto p-6 sm:p-8 md:p-12"
            >
                <div className="legal-fade-in">
                    <p className="text-xs sm:text-sm text-[var(--sph-muted)] mb-8 pb-4 border-b border-[var(--sph-divider)] uppercase tracking-wider font-bold">
                        {t('legal_terms_last_updated')}
                    </p>

                    <div className="space-y-10 text-left md:text-justify text-slate-700 dark:text-slate-300 leading-relaxed text-[0.98rem] md:text-base">
                        <section>
                            <h2 className="text-xl md:text-2xl font-extrabold mb-3 text-slate-900 dark:text-white flex items-center gap-3">
                                {t('legal_terms_intro_title')}
                            </h2>
                            <p>{t('legal_terms_intro_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_terms_def_title')}
                            </h2>
                            <p>{t('legal_terms_def_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_terms_reg_title')}
                            </h2>
                            <p>{t('legal_terms_reg_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_terms_use_title')}
                            </h2>
                            <p>{t('legal_terms_use_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_terms_serv_title')}
                            </h2>
                            <div className="relative bg-[var(--sph-pill-bg)] text-neutral-800 dark:text-neutral-200 p-6 pl-8 rounded-xl border border-[var(--sph-pill-border)]">
                                <span aria-hidden="true" className="absolute left-3.5 top-5 bottom-5 w-1 rounded-full bg-[var(--sph-primary)]" />
                                <p className="italic">{t('legal_terms_serv_body')}</p>
                            </div>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_terms_pay_title')}
                            </h2>
                            <p>{t('legal_terms_pay_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_terms_prop_title')}
                            </h2>
                            <p>{t('legal_terms_prop_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_terms_content_title')}
                            </h2>
                            <p>{t('legal_terms_content_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_terms_data_title')}
                            </h2>
                            <div
                                onClick={handleInternalLinks}
                                className="[&_a]:text-[var(--sph-primary)] [&_a]:underline [&_a]:font-medium hover:[&_a]:opacity-80 transition-colors"
                                dangerouslySetInnerHTML={{ __html: t('legal_terms_data_body') }}
                            />
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_terms_links_title')}
                            </h2>
                            <p>{t('legal_terms_links_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_terms_resp_title')}
                            </h2>
                            <p>{t('legal_terms_resp_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_terms_indem_title')}
                            </h2>
                            <p>{t('legal_terms_indem_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_terms_mod_title')}
                            </h2>
                            <p>{t('legal_terms_mod_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_terms_term_title')}
                            </h2>
                            <p>{t('legal_terms_term_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_terms_law_title')}
                            </h2>
                            <p>{t('legal_terms_law_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-xl md:text-2xl font-extrabold mb-3 text-slate-900 dark:text-white">
                                {t('legal_terms_contact_title')}
                            </h2>
                            <div
                                data-proximity-glow
                                data-proximity-radius="220"
                                className="legal-suite-subcard proximity-border-glow bg-[var(--sph-surface-muted)] dark:bg-[#11161c] border border-[var(--sph-divider)] p-6 rounded-2xl space-y-3"
                            >
                                <div
                                    className="[&_a]:text-[var(--sph-primary)] [&_a]:underline [&_a]:font-medium hover:[&_a]:opacity-80 transition-colors"
                                    dangerouslySetInnerHTML={{ __html: t('legal_terms_contact_body') }}
                                />
                                <div className="flex flex-wrap items-center gap-3 text-sm pt-1">
                                    <button
                                        type="button"
                                        onClick={handleCopySupportEmail}
                                        className="px-3.5 py-2 rounded-xl border border-[var(--sph-divider)] bg-[var(--sph-surface)] dark:bg-[#161b22] text-slate-800 dark:text-slate-100 text-xs font-bold hover:border-[var(--sph-accent)] transition-colors"
                                    >
                                        {copiedEmail ? '¡Correo copiado!' : `Copiar ${SUPPORT_EMAIL}`}
                                    </button>
                                    {copyFallback && (
                                        <span className="text-xs text-slate-600 dark:text-slate-300" role="status" aria-live="polite">
                                            {copyFallback}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </section>
                    </div>

                    <div className="mt-10 pt-6 border-t border-[var(--sph-divider)] flex flex-wrap gap-4 justify-between items-center text-sm">
                        <Link
                            to="/privacidad"
                            className="text-[var(--sph-primary)] font-bold hover:underline"
                        >
                            {t('legal_privacy_title', 'Aviso de Privacidad Integral')}
                        </Link>
                        <Link
                            to="/Contacto_soporte"
                            className="text-[var(--sph-primary)] font-bold hover:underline"
                        >
                            {t('page_support_title', 'Contacto y soporte')}
                        </Link>
                    </div>
                </div>
            </GlowCard>
        </main>
    );
};

export default TermsAndConditions;
