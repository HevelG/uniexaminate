import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../services/apiClient';

const extractResetError = (data, fallback) => {
    if (!data) return fallback;
    if (typeof data === 'string') return data;
    if (typeof data.detail === 'string') return data.detail;

    const priorityKeys = ['new_password', 'confirm_password', 'non_field_errors', 'token', 'uid'];
    for (const key of priorityKeys) {
        const val = data[key];
        if (Array.isArray(val) && val.length > 0) return String(val[0]);
        if (typeof val === 'string' && val.trim()) return val;
    }

    for (const val of Object.values(data)) {
        if (Array.isArray(val) && val.length > 0) return String(val[0]);
        if (typeof val === 'string' && val.trim()) return val;
    }

    return fallback;
};

const ResetPassword = () => {
    const { t } = useTranslation();
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token');
    const uid = searchParams.get('uid');
    const hasValidParams = Boolean(token && uid);

    const [status, setStatus] = useState('form'); // 'form', 'loading', 'success', 'error'
    const [errorMessage, setErrorMessage] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    useEffect(() => {
        document.title = `${t('auth_modal_choose_new_password', 'Restablecer contraseña')} | UniEXAMínate`;
    }, [t]);

    const effectiveStatus = hasValidParams ? status : 'error';
    const effectiveErrorMessage = hasValidParams
        ? errorMessage
        : t('auth_modal_invalid_rest_link', 'El enlace de recuperación no es válido o está incompleto.');

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!hasValidParams) {
            setStatus('error');
            setErrorMessage(t('auth_modal_invalid_rest_link', 'El enlace de recuperación no es válido o está incompleto.'));
            return;
        }

        if (newPassword.length < 8) {
            setErrorMessage(t('registration_password_length', 'La contraseña debe tener al menos 8 caracteres.'));
            return;
        }

        if (newPassword !== confirmPassword) {
            setErrorMessage(t('auth_modal_password_mismatch', 'Las contraseñas no coinciden.'));
            return;
        }

        setStatus('loading');
        setErrorMessage('');

        try {
            await api.post('/auth/password/reset/confirm/', {
                uid,
                token,
                new_password: newPassword,
                confirm_password: confirmPassword
            });
            setStatus('success');
        } catch (err) {
            setStatus('error');
            const fallback = t('auth_modal_reset_confirm_error', 'Ocurrió un error al restablecer la contraseña.');
            setErrorMessage(extractResetError(err.response?.data, fallback));
        }
    };

    return (
        <div className="min-h-screen bg-[var(--sph-bg,#EAEBEB)] dark:bg-[#0e1116] flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 transition-colors duration-300">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-[var(--sph-surface,#F8F8F8)] dark:bg-[#161b22] border border-[var(--sph-divider)] py-8 px-6 shadow-[var(--sph-shadow)] rounded-2xl sm:px-10 relative overflow-hidden">
                    {/* Decorative Background Bubble */}
                    <div className="absolute -top-24 -left-24 w-48 h-48 bg-[var(--sph-pill-bg)] rounded-full blur-2xl pointer-events-none"></div>

                    {effectiveStatus === 'form' && (
                        <div className="animate-fade-in-up">
                            <div className="text-center mb-6">
                                <svg className="mx-auto h-12 w-12 text-[var(--sph-primary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                                </svg>
                                <h2 className="mt-4 text-2xl font-bold text-neutral-900 dark:text-white">
                                    {t('auth_modal_choose_new_password', 'Elige una nueva contraseña')}
                                </h2>
                                <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300">
                                    {t('auth_modal_choose_new_password_subtitle', 'Tu nueva contraseña debe tener al menos 8 caracteres.')}
                                </p>
                            </div>

                            <form className="space-y-6" onSubmit={handleSubmit}>
                                <div>
                                    <label htmlFor="reset-new-password" className="block text-sm font-medium text-neutral-700 dark:text-neutral-200">
                                        {t('auth_modal_new_password_label', 'Nueva Contraseña')}
                                    </label>
                                    <div className="mt-1">
                                        <input
                                            id="reset-new-password"
                                            name="new_password"
                                            type="password"
                                            value={newPassword}
                                            onChange={(e) => setNewPassword(e.target.value)}
                                            minLength={8}
                                            autoComplete="new-password"
                                            required
                                            className="appearance-none block w-full px-3 py-2.5 border border-black/15 dark:border-white/15 rounded-xl shadow-sm bg-white dark:bg-[#11161c] text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-[var(--sph-accent)]/30 focus:border-[var(--sph-accent)] sm:text-sm transition-all"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="reset-confirm-password" className="block text-sm font-medium text-neutral-700 dark:text-neutral-200">
                                        {t('auth_modal_confirm_password_label', 'Confirmar Contraseña')}
                                    </label>
                                    <div className="mt-1">
                                        <input
                                            id="reset-confirm-password"
                                            name="confirm_password"
                                            type="password"
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            minLength={8}
                                            autoComplete="new-password"
                                            required
                                            className="appearance-none block w-full px-3 py-2.5 border border-black/15 dark:border-white/15 rounded-xl shadow-sm bg-white dark:bg-[#11161c] text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-[var(--sph-accent)]/30 focus:border-[var(--sph-accent)] sm:text-sm transition-all"
                                        />
                                    </div>
                                </div>

                                {effectiveErrorMessage && (
                                    <p className="text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/30 rounded-xl px-3 py-2 text-center font-medium" role="alert">
                                        {effectiveErrorMessage}
                                    </p>
                                )}

                                <div>
                                    <button
                                        type="submit"
                                        className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-xl shadow-sm text-sm font-semibold text-white bg-[var(--sph-button-bg)] hover:bg-[var(--sph-button-hover-bg)] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--sph-accent)] transition-colors"
                                    >
                                        {t('auth_modal_reset_confirm_btn', 'Restablecer Contraseña')}
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {effectiveStatus === 'loading' && (
                        <div className="flex flex-col items-center justify-center space-y-4 py-8" role="status" aria-live="polite">
                            <div className="w-16 h-16 border-4 border-[var(--sph-primary)] border-t-transparent rounded-full animate-spin"></div>
                            <h2 className="text-xl font-bold text-neutral-900 dark:text-white">
                                {t('auth_modal_resetting', 'Actualizando...')}
                            </h2>
                        </div>
                    )}

                    {effectiveStatus === 'success' && (
                        <div className="flex flex-col items-center justify-center space-y-4 py-8 animate-fade-in-up text-center">
                            <svg className="h-20 w-20 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                                {t('auth_modal_reset_success_title', '¡Contraseña Actualizada!')}
                            </h2>
                            <p className="text-sm text-slate-600 dark:text-slate-300">
                                {t('auth_modal_reset_success_subtitle', 'Tu contraseña ha sido cambiada con éxito.')}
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
                        <div className="flex flex-col items-center justify-center space-y-4 py-8 animate-fade-in-up text-center">
                            <svg className="h-20 w-20 text-red-600 dark:text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                                {t('confirm_email_error_title', '¡Ups!')}
                            </h2>
                            <p className="text-base text-red-700 dark:text-red-300 font-medium" role="alert">
                                {effectiveErrorMessage}
                            </p>
                            {hasValidParams && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setErrorMessage('');
                                        setStatus('form');
                                    }}
                                    className="mt-6 w-full flex justify-center py-2.5 px-4 border border-slate-300 rounded-xl shadow-sm text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 dark:bg-[#11161c] dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-white transition-colors"
                                >
                                    {t('auth_modal_try_again', 'Intentar de nuevo')}
                                </button>
                            )}
                            <Link
                                to="/"
                                className={`${hasValidParams ? 'mt-2' : 'mt-6'} w-full flex justify-center py-2.5 px-4 border border-slate-300 rounded-xl shadow-sm text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 dark:bg-[#11161c] dark:text-slate-200 dark:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-white transition-colors`}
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

export default ResetPassword;
