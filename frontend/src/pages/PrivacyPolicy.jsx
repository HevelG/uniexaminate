import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import GlowCard from '../components/GlowCard';

const SUPPORT_EMAIL = 'soporte@examinateuni.mx';

const PrivacyPolicy = () => {
    const { t } = useTranslation();
    const [copiedEmail, setCopiedEmail] = useState(false);
    const [copyFallback, setCopyFallback] = useState('');
    const copyTimerRef = useRef(null);

    useEffect(() => {
        document.title = `${t('legal_privacy_title', 'Aviso de Privacidad Integral')} | UniEXAMínate`;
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

    return (
        <main className="min-h-screen bg-[var(--sph-bg,#EAEBEB)] dark:bg-[#0e1116] text-[var(--sph-text)] pt-[clamp(2rem,4vw,3rem)] pb-16 px-4 sm:px-6 md:px-12 transition-colors duration-300">
            <section className="propedeutico-hero max-w-4xl mx-auto mb-7">
                <h1 className="propedeutico-hero__title legal-suite-title">
                    {t('legal_privacy_title')}
                </h1>
            </section>

            <GlowCard
                data-proximity-glow
                data-proximity-radius="320"
                className="legal-suite-card proximity-border-glow max-w-4xl mx-auto p-6 sm:p-8 md:p-12"
            >
                <div className="legal-fade-in">
                    <p className="text-xs sm:text-sm text-[var(--sph-muted)] mb-8 pb-4 border-b border-[var(--sph-divider)] uppercase tracking-wider font-bold">
                        {t('legal_privacy_last_updated')}
                    </p>

                    <div className="space-y-10 text-left md:text-justify text-slate-700 dark:text-slate-300 leading-relaxed text-[0.98rem] md:text-base">
                        <section>
                            <h2 className="text-xl md:text-2xl font-extrabold mb-3 text-slate-900 dark:text-white">
                                {t('legal_privacy_responsible_title')}
                            </h2>
                            <div
                                className="[&_strong]:text-slate-900 dark:[&_strong]:text-white [&_strong]:font-semibold"
                                dangerouslySetInnerHTML={{ __html: t('legal_privacy_responsible_body') }}
                            />
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_privacy_collected_title')}
                            </h2>
                            <p>{t('legal_privacy_collected_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_privacy_purposes_title')}
                            </h2>
                            <p className="mb-4">{t('legal_privacy_purposes_body1')}</p>
                            <p className="relative bg-[var(--sph-pill-bg)] text-neutral-800 dark:text-neutral-200 p-4 pl-6 rounded-lg border border-[var(--sph-pill-border)] text-sm md:text-base">
                                <span aria-hidden="true" className="absolute left-2.5 top-3.5 bottom-3.5 w-1 rounded-full bg-[var(--sph-primary)]" />
                                {t('legal_privacy_purposes_body2')}
                            </p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_privacy_legal_title')}
                            </h2>
                            <p>{t('legal_privacy_legal_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_privacy_transfers_title')}
                            </h2>
                            <p>{t('legal_privacy_transfers_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_privacy_retention_title')}
                            </h2>
                            <p>{t('legal_privacy_retention_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_privacy_rights_title')}
                            </h2>
                            <div
                                className="[&_a]:text-[var(--sph-primary)] [&_a]:underline [&_a]:font-medium hover:[&_a]:opacity-80 transition-colors"
                                dangerouslySetInnerHTML={{ __html: t('legal_privacy_rights_body') }}
                            />
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_privacy_limit_title')}
                            </h2>
                            <div
                                className="[&_a]:text-[var(--sph-primary)] [&_a]:underline [&_a]:font-medium hover:[&_a]:opacity-80 transition-colors"
                                dangerouslySetInnerHTML={{ __html: t('legal_privacy_limit_body') }}
                            />
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_privacy_cookies_title')}
                            </h2>
                            <p>{t('legal_privacy_cookies_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_privacy_security_title')}
                            </h2>
                            <p>{t('legal_privacy_security_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-2xl font-bold mb-4 text-slate-900 dark:text-white">
                                {t('legal_privacy_changes_title')}
                            </h2>
                            <p>{t('legal_privacy_changes_body')}</p>
                        </section>

                        <section>
                            <h2 className="text-xl md:text-2xl font-extrabold mb-3 text-slate-900 dark:text-white">
                                {t('legal_privacy_contact_title')}
                            </h2>
                            <div
                                data-proximity-glow
                                data-proximity-radius="220"
                                className="legal-suite-subcard proximity-border-glow bg-[var(--sph-surface-muted)] dark:bg-[#11161c] border border-[var(--sph-divider)] p-6 rounded-2xl space-y-3"
                            >
                                <div
                                    className="[&_a]:text-[var(--sph-primary)] [&_a]:underline [&_a]:font-medium hover:[&_a]:opacity-80 transition-colors"
                                    dangerouslySetInnerHTML={{ __html: t('legal_privacy_contact_body') }}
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
                            to="/terminos"
                            className="text-[var(--sph-primary)] font-bold hover:underline"
                        >
                            {t('legal_terms_title', 'Términos y Condiciones de Uso')}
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

export default PrivacyPolicy;
