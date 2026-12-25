import { useEffect, useRef, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../services/apiClient';

const ConfirmEmail = () => {
    const { t } = useTranslation();
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token');
    const uid = searchParams.get('uid');
    const hasParams = Boolean(token && uid);
    const attemptedKeyRef = useRef('');

    const [status, setStatus] = useState('loading'); // 'loading', 'success', 'error'
    const [errorMessage, setErrorMessage] = useState('');

    useEffect(() => {
        document.title = `${t('confirm_email_title', 'Confirmar correo')} | UniEXAMínate`;
    }, [t]);

    useEffect(() => {
        if (!hasParams) {
            return;
        }

        const attemptKey = `${uid}:${token}`;
        if (attemptedKeyRef.current === attemptKey) {
            return;
        }
        attemptedKeyRef.current = attemptKey;

        const verifyEmail = async () => {
            try {
                // Post to the backend verification endpoint
                await api.post('/auth/verify-email/', { uid, token });
                setStatus('success');
            } catch (err) {
                setStatus('error');
                // Use specific backend error message if available, otherwise fallback to generic
                const errorDetail = err.response?.data?.detail;
                if (typeof errorDetail === 'string') {
                    setErrorMessage(errorDetail);
                } else if (err.response?.status === 400 || err.response?.status === 401) {
                    setErrorMessage(
                        t(
                            'confirm_email_invalid_link',
                            'El enlace de verificación no es válido, está incompleto o ya fue utilizado.'
                        )
                    );
                } else {
                    setErrorMessage(t('confirm_email_error', '¡Ups! Ocurrió un problema al verificar tu cuenta.'));
                }
            }
        };

        verifyEmail();
    }, [hasParams, token, uid, t]);

    const effectiveStatus = hasParams ? status : 'error';
    const effectiveErrorMessage = hasParams
        ? errorMessage
        : t(
            'confirm_email_invalid_link',
            'El enlace de verificación no es válido, está incompleto o ya fue utilizado.'
        );

    return (
        <div className="min-h-screen bg-[var(--sph-bg,#EAEBEB)] dark:bg-[#0e1116] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 transition-colors duration-300">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-[var(--sph-surface,#F8F8F8)] dark:bg-[#161b22] border border-[var(--sph-divider)] py-8 px-6 shadow-[var(--sph-shadow)] rounded-2xl sm:px-10 text-center relative overflow-hidden">
                    {/* Decorative Background Bubble */}
                    <div className="absolute -top-24 -right-24 w-48 h-48 bg-[var(--sph-pill-bg)] rounded-full blur-2xl pointer-events-none"></div>

                    {effectiveStatus === 'loading' && (
                        <div className="flex flex-col items-center justify-center space-y-4">
                            <div className="w-16 h-16 border-4 border-[var(--sph-primary)] border-t-transparent rounded-full animate-spin"></div>
                            <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                                {t('confirm_email_title', 'Verificando tu correo...')}
                            </h2>
                            <p className="text-sm text-neutral-600 dark:text-neutral-300">
                                {t('confirm_email_loading', 'Por favor espera mientras confirmamos tu cuenta.')}
                            </p>
                        </div>
                    )}

                    {effectiveStatus === 'success' && (
                        <div className="flex flex-col items-center justify-center space-y-4 animate-fade-in-up">
                            <svg className="h-20 w-20 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                                {t('confirm_email_success', '¡Correo verificado con éxito!')}
                            </h2>
                            <p className="text-sm text-slate-600 dark:text-slate-300">
                                {t('confirm_email_success_subtitle', 'Ya puedes iniciar sesión y acceder a toda la plataforma.')}
                            </p>
                            <Link
                                to="/?login=true"
                                className="mt-6 w-full flex justify-center py-2.5 px-4 border border-transparent rounded-xl shadow-sm text-sm font-semibold text-white bg-[var(--sph-button-bg)] hover:bg-[var(--sph-button-hover-bg)] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--sph-accent)] transition-colors"
                            >
                                {t('confirm_email_login_btn', 'Ir a Iniciar Sesión')}
                            </Link>
                        </div>
                    )}

                    {effectiveStatus === 'error' && (
                        <div className="flex flex-col items-center justify-center space-y-4 animate-fade-in-up">
                            <svg className="h-20 w-20 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                                {t('confirm_email_error_title', '¡Ups!')}
                            </h2>
                            <p className="text-base text-red-700 dark:text-red-300 font-medium" role="alert">
                                {effectiveErrorMessage}
                            </p>
                            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
                                {t('confirm_email_error_subtitle', 'No se pudo verificar tu correo. Intenta solicitar un nuevo enlace.')}
                            </p>
                            <Link
                                to="/"
                                className="mt-6 w-full flex justify-center py-2.5 px-4 border border-slate-300 rounded-xl shadow-sm text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 dark:bg-[#11161c] dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-800 transition-colors"
                            >
                                {t('access_denied_secondary_label', 'Volver al inicio')}
                            </Link>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ConfirmEmail;
