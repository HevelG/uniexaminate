import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/apiClient';
import { Info, X } from 'lucide-react';

const GOOGLE_GSI_SRC = 'https://accounts.google.com/gsi/client';

const isUnverifiedAccountError = (rawMessage = '') => {
    const msg = String(rawMessage).toLowerCase();
    return (
        msg.includes('not verified') ||
        msg.includes('unverified') ||
        msg.includes('no verificad') ||
        msg.includes('sin verificar') ||
        msg.includes('verificar tu correo') ||
        msg.includes('verifica tu correo') ||
        msg.includes('confirmar tu correo') ||
        msg.includes('confirma tu correo') ||
        msg.includes('check your email') ||
        msg.includes('revisa tu correo para confirmarla')
    );
};

const AuthModalContent = ({ isOpen, onClose }) => {
    const { t } = useTranslation();
    const { login, loginWithGoogle } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [message, setMessage] = useState('');
    const [isSuccess, setIsSuccess] = useState(false);
    const [needsVerification, setNeedsVerification] = useState(false);
    const [isResendingVerification, setIsResendingVerification] = useState(false);
    const [resendFeedback, setResendFeedback] = useState(null);
    const [showInvitePopup, setShowInvitePopup] = useState(false);
    const [view, setView] = useState('login'); // 'login' or 'forgot_password'
    const navigate = useNavigate();
    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    const hasGoogleClientId = Boolean(googleClientId && googleClientId !== 'placeholder');

    const performPostLoginRedirect = useCallback(() => {
        try {
            const target = window.sessionStorage.getItem('eu:post-login-redirect') || '/simulador';
            window.sessionStorage.removeItem('eu:post-login-redirect');
            navigate(target);
        } catch (err) {
            console.error('[Auth] Post-login redirect error:', err);
            navigate('/simulador');
        }
    }, [navigate]);

    const isMounted = useRef(true);
    const redirectTimerRef = useRef(null);

    useEffect(() => {
        isMounted.current = true;
        return () => {
            isMounted.current = false;
            if (redirectTimerRef.current) {
                clearTimeout(redirectTimerRef.current);
                redirectTimerRef.current = null;
            }
        };
    }, []);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                if (showInvitePopup) {
                    setShowInvitePopup(false);
                } else {
                    onClose();
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [showInvitePopup, onClose]);

    useEffect(() => {
        if (!isOpen || view !== 'login' || !hasGoogleClientId) {
            return undefined;
        }

        let isActive = true;
        let renderTimer = null;
        let attachedScript = null;

        const initGoogle = () => {
            if (!isActive || !isMounted.current || !window.google?.accounts?.id) {
                return;
            }
            const btnContainer = document.getElementById('google-signin-btn');
            if (!btnContainer) return;

            window.google.accounts.id.initialize({
                client_id: googleClientId,
                callback: async (response) => {
                    if (!isMounted.current) return;
                    try {
                        await loginWithGoogle(response.credential);
                        if (!isMounted.current) return;
                        setIsSuccess(true);
                        setNeedsVerification(false);
                        setResendFeedback(null);
                        setMessage(t('auth_modal_login_success', '¡Inicio de sesión con éxito!'));
                        if (redirectTimerRef.current) {
                            clearTimeout(redirectTimerRef.current);
                        }
                        redirectTimerRef.current = setTimeout(() => {
                            if (!isMounted.current) return;
                            onClose();
                            performPostLoginRedirect();
                            setMessage('');
                            setIsSuccess(false);
                        }, 1500);
                    } catch (error) {
                        if (isMounted.current) {
                            const errorMsg = (error.message || '').toLowerCase();
                            if (errorMsg.includes('authorized') || errorMsg.includes('autorizado') || errorMsg.includes('whitelist') || errorMsg.includes('invitation')) {
                                setShowInvitePopup(true);
                                setNeedsVerification(false);
                                setResendFeedback(null);
                                setMessage('');
                            } else {
                                setShowInvitePopup(false);
                                setNeedsVerification(isUnverifiedAccountError(error.message));
                                setResendFeedback(null);
                                setMessage(error.message);
                            }
                            setIsSuccess(false);
                        }
                    }
                }
            });

            const availableWidth = btnContainer.parentElement?.clientWidth || Math.max(240, window.innerWidth - 64);
            const buttonWidth = Math.max(240, Math.min(350, Math.floor(availableWidth)));
            btnContainer.innerHTML = '';
            window.google.accounts.id.renderButton(
                btnContainer,
                {
                    theme: 'outline',
                    size: 'large',
                    width: String(buttonWidth),
                    shape: 'pill',
                    text: 'signin_with',
                    logo_alignment: 'left'
                }
            );
        };

        const handleScriptLoad = () => {
            if (!isActive) return;
            renderTimer = setTimeout(initGoogle, 50);
        };

        if (window.google?.accounts?.id) {
            renderTimer = setTimeout(initGoogle, 50);
        } else if (!window.google?.accounts) {
            const existingScript =
                document.head?.querySelector(`script[src="${GOOGLE_GSI_SRC}"]`) ||
                document.querySelector(`script[src="${GOOGLE_GSI_SRC}"]`);

            if (existingScript) {
                attachedScript = existingScript;
                existingScript.addEventListener('load', handleScriptLoad);
                if (window.google?.accounts?.id) {
                    renderTimer = setTimeout(initGoogle, 50);
                }
            } else {
                const script = document.createElement('script');
                script.src = GOOGLE_GSI_SRC;
                script.async = true;
                script.defer = true;
                attachedScript = script;
                script.addEventListener('load', handleScriptLoad);
                (document.head || document.body).appendChild(script);
            }
        }

        return () => {
            isActive = false;
            if (renderTimer) {
                clearTimeout(renderTimer);
            }
            if (attachedScript) {
                attachedScript.removeEventListener('load', handleScriptLoad);
            }
        };
    }, [isOpen, view, googleClientId, hasGoogleClientId, loginWithGoogle, t, onClose, performPostLoginRedirect]);

    const handleLoginSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        setMessage('');
        setIsSuccess(false);
        setNeedsVerification(false);
        setResendFeedback(null);

        try {
            await login(email.trim(), password);
            if (!isMounted.current) return;
            setIsSuccess(true);
            setMessage(t('auth_modal_login_success', '¡Inicio de sesión con éxito!'));
            if (redirectTimerRef.current) {
                clearTimeout(redirectTimerRef.current);
            }
            redirectTimerRef.current = setTimeout(() => {
                if (!isMounted.current) return;
                onClose();
                performPostLoginRedirect();
                setMessage('');
                setIsSuccess(false);
            }, 1500);
        } catch (error) {
            if (!isMounted.current) return;
            const errorMsg = (error.message || '').toLowerCase();
            if (errorMsg.includes('authorized') || errorMsg.includes('autorizado') || errorMsg.includes('whitelist') || errorMsg.includes('invitation')) {
                setShowInvitePopup(true);
                setNeedsVerification(false);
                setMessage('');
            } else {
                setShowInvitePopup(false);
                setNeedsVerification(isUnverifiedAccountError(error.message));
                setMessage(error.message);
            }
            setIsSuccess(false);
        } finally {
            if (isMounted.current) {
                setIsSubmitting(false);
            }
        }
    };

    const handleResendVerification = async () => {
        const trimmedEmail = email.trim();
        if (!trimmedEmail) {
            setResendFeedback({
                type: 'error',
                text: 'Ingresa tu correo electrónico para reenviar el enlace de verificación.'
            });
            document.getElementById('auth-email')?.focus();
            return;
        }

        setIsResendingVerification(true);
        setResendFeedback(null);

        try {
            const res = await api.post('/auth/resend-verification/', { email: trimmedEmail });
            if (!isMounted.current) return;
            setResendFeedback({
                type: 'success',
                text: res?.data?.detail || 'Te enviamos un nuevo correo de verificación. Revisa tu bandeja de entrada o spam.'
            });
        } catch (error) {
            if (!isMounted.current) return;
            const status = error?.response?.status;
            const detail = error?.response?.data?.detail;
            let errorText = 'No se pudo reenviar el correo de verificación. Intenta de nuevo más tarde.';
            if (status === 404) {
                errorText = 'El reenvío automático aún no está disponible. Escríbenos desde Contacto y soporte para verificar tu cuenta.';
            } else if (status === 429) {
                errorText = 'Solicitaste varios envíos seguidos. Espera unos minutos antes de volver a intentar.';
            } else if (typeof detail === 'string' && detail.trim()) {
                errorText = detail;
            }
            setResendFeedback({ type: 'error', text: errorText });
        } finally {
            if (isMounted.current) {
                setIsResendingVerification(false);
            }
        }
    };

    const handleForgotPasswordSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        setMessage('');
        setIsSuccess(false);

        try {
            const res = await api.post('/auth/password/reset/', { email: email.trim() });
            if (!isMounted.current) return;
            setIsSuccess(true);
            setMessage(res.data.detail || t('auth_modal_reset_success', 'Si el correo existe, recibirás instrucciones.'));
        } catch {
            if (!isMounted.current) return;
            setMessage(t('auth_modal_reset_error', 'Ocurrió un error al procesar la solicitud.'));
            setIsSuccess(false);
        } finally {
            if (isMounted.current) {
                setIsSubmitting(false);
            }
        }
    };

    return (
        <>
            <div className="auth-modal is-open" id="auth-modal">
            <div className="auth-modal__backdrop" onClick={onClose}></div>
            <div
                className="auth-modal__dialog border border-[var(--sph-divider)]"
                role="dialog"
                aria-modal="true"
                aria-labelledby="auth-modal-title"
            >
                <button
                    className="auth-modal__close focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sph-accent)]"
                    type="button"
                    aria-label="Cerrar"
                    onClick={onClose}
                >&times;</button>

                {view === 'login' ? (
                    <>
                        <h2 id="auth-modal-title" className="auth-modal__title">{t('auth_modal_title', 'Inicia sesión')}</h2>
                        <p className="auth-modal__subtitle">
                            {t('auth_modal_subtitle', 'Ingresa tu correo y contraseña para continuar con UniEXAMínate.')}
                        </p>

                        <form className="auth-modal__form" onSubmit={handleLoginSubmit}>
                            <label htmlFor="auth-email">{t('auth_modal_email_label', 'Correo electrónico')}</label>
                            <input
                                type="email"
                                id="auth-email"
                                value={email}
                                onChange={(e) => {
                                    setEmail(e.target.value);
                                    if (needsVerification) setNeedsVerification(false);
                                    if (resendFeedback) setResendFeedback(null);
                                }}
                                placeholder={t('auth_modal_email_placeholder', 'nombre@ejemplo.com')}
                                autoComplete="email"
                                className="!bg-white !text-neutral-900 !border-black/15 placeholder:!text-neutral-400 focus:!border-[var(--sph-accent)] dark:!bg-[#11161c] dark:!text-neutral-100 dark:!border-white/20 dark:placeholder:!text-neutral-500"
                                required
                            />

                            <label htmlFor="auth-password">{t('auth_modal_password_label', 'Contraseña')}</label>
                            <input
                                type="password"
                                id="auth-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="********"
                                autoComplete="current-password"
                                className="!bg-white !text-neutral-900 !border-black/15 placeholder:!text-neutral-400 focus:!border-[var(--sph-accent)] dark:!bg-[#11161c] dark:!text-neutral-100 dark:!border-white/20 dark:placeholder:!text-neutral-500"
                                required
                            />

                            <div className="flex justify-end w-full -mt-4 mb-8">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setView('forgot_password');
                                        setMessage('');
                                        setNeedsVerification(false);
                                        setResendFeedback(null);
                                    }}
                                    className="text-xs [color:var(--sph-primary)] font-semibold hover:underline transition-colors"
                                >
                                    {t('auth_modal_forgot_password', '¿Olvidaste tu contraseña?')}
                                </button>
                            </div>

                            <div className="auth-modal__actions">
                                <button
                                    type="submit"
                                    className="button button--full"
                                    disabled={isSubmitting}
                                >
                                    {isSubmitting ? t('auth_modal_signing_in', 'Ingresando...') : t('auth_modal_submit', 'Entrar')}
                                </button>
                            </div>

                            {hasGoogleClientId && (
                                <>
                                    <div className="my-8 flex items-center gap-4">
                                        <div className="h-px flex-1 bg-black/10 dark:bg-white/15" aria-hidden="true" />
                                        <span className="text-xs font-bold uppercase tracking-widest text-neutral-500 dark:text-neutral-400">
                                            {t('auth_divider_or', 'O')}
                                        </span>
                                        <div className="h-px flex-1 bg-black/10 dark:bg-white/15" aria-hidden="true" />
                                    </div>

                                    <div className="google-signin-row">
                                        <div id="google-signin-btn" style={{ maxWidth: '100%' }}></div>
                                    </div>
                                </>
                            )}
                        </form>

                        {message && (
                            <p
                                className={`auth-modal__message auth-modal__message--visible border ${
                                    isSuccess
                                        ? 'auth-modal__message--success !bg-green-50 !text-green-800 border-green-200 dark:!bg-green-950/40 dark:!text-green-300 dark:border-green-500/30'
                                        : 'auth-modal__message--error !text-red-700 border-red-200 dark:!bg-red-950/40 dark:!text-red-300 dark:border-red-500/30'
                                }`}
                                role={isSuccess ? 'status' : 'alert'}
                                aria-live="polite"
                            >
                                {message}
                            </p>
                        )}

                        {needsVerification && (
                            <div className="mt-3 flex flex-col items-center gap-2 text-center">
                                <button
                                    type="button"
                                    onClick={handleResendVerification}
                                    disabled={isResendingVerification}
                                    className="text-sm font-semibold [color:var(--sph-primary)] hover:underline disabled:opacity-60 disabled:cursor-not-allowed transition-opacity"
                                >
                                    {isResendingVerification
                                        ? 'Reenviando correo de verificación...'
                                        : 'Reenviar correo de verificación'}
                                </button>
                                {resendFeedback && (
                                    <p
                                        role={resendFeedback.type === 'error' ? 'alert' : 'status'}
                                        aria-live="polite"
                                        className={`text-xs font-medium ${
                                            resendFeedback.type === 'error'
                                                ? 'text-red-700 dark:text-red-300'
                                                : 'text-green-800 dark:text-green-300'
                                        }`}
                                    >
                                        {resendFeedback.text}
                                    </p>
                                )}
                            </div>
                        )}

                        <p className="auth-modal__footer text-neutral-600 dark:!text-neutral-300">
                            <span>{t('auth_modal_footer_prompt', '¿No tienes cuenta?')}</span>
                            <Link to="/register" className="auth-modal__link" onClick={onClose}>
                                {t('auth_modal_footer_link', 'Regístrate aquí')}
                            </Link>
                        </p>
                    </>
                ) : (
                    <>
                        <h2 id="auth-modal-title" className="auth-modal__title">{t('auth_modal_reset_title', 'Recuperar Contraseña')}</h2>
                        <p className="auth-modal__subtitle">
                            {t('auth_modal_reset_subtitle', 'Ingresa el correo con el que te registraste y te enviaremos un enlace para recuperarla.')}
                        </p>

                        <form className="auth-modal__form" onSubmit={handleForgotPasswordSubmit}>
                            <label htmlFor="auth-email-reset">{t('auth_modal_email_label', 'Correo electrónico')}</label>
                            <input
                                type="email"
                                id="auth-email-reset"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder={t('auth_modal_email_placeholder', 'nombre@ejemplo.com')}
                                autoComplete="email"
                                className="!bg-white !text-neutral-900 !border-black/15 placeholder:!text-neutral-400 focus:!border-[var(--sph-accent)] dark:!bg-[#11161c] dark:!text-neutral-100 dark:!border-white/15 dark:placeholder:!text-neutral-500"
                                required
                            />

                            <div className="auth-modal__actions mt-4">
                                <button
                                    type="submit"
                                    className="button button--full"
                                    disabled={isSubmitting}
                                >
                                    {isSubmitting ? t('auth_modal_sending', 'Enviando...') : t('auth_modal_reset_btn', 'Enviar Enlace')}
                                </button>
                            </div>

                            <div className="auth-modal__actions mt-2 text-center">
                                <button
                                    type="button"
                                    className="text-sm font-medium text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white transition-colors"
                                    onClick={() => {
                                        setView('login');
                                        setMessage('');
                                        setNeedsVerification(false);
                                        setResendFeedback(null);
                                    }}
                                >
                                    {t('auth_modal_back_to_login', 'Volver a Iniciar Sesión')}
                                </button>
                            </div>
                        </form>

                        {message && (
                            <p
                                className={`auth-modal__message auth-modal__message--visible border ${
                                    isSuccess
                                        ? 'auth-modal__message--success !bg-green-50 !text-green-800 border-green-200 dark:!bg-green-950/40 dark:!text-green-300 dark:border-green-500/30'
                                        : 'auth-modal__message--error !text-red-700 border-red-200 dark:!bg-red-950/40 dark:!text-red-300 dark:border-red-500/30'
                                }`}
                                role={isSuccess ? 'status' : 'alert'}
                                aria-live="polite"
                            >
                                {message}
                            </p>
                        )}
                    </>
                )}
            </div>
        </div>

        {showInvitePopup && (
            <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
                <div
                    className="relative w-full max-w-md p-6 bg-[#F8F8F8] dark:bg-[#161b22] border border-black/15 dark:border-white/15 rounded-2xl shadow-2xl transition-all animate-scale-in"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Aviso de acceso por invitación"
                >
                    <button
                        type="button"
                        onClick={() => setShowInvitePopup(false)}
                        className="absolute top-4 right-4 text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200 transition-colors"
                        aria-label="Cerrar"
                    >
                        <X className="w-5 h-5" />
                    </button>
                    <div className="flex flex-col items-center text-center">
                        <div className="p-3 mb-4 bg-[var(--sph-pill-bg)] border border-[var(--sph-pill-border)] [color:var(--sph-primary)] rounded-full">
                            <Info className="w-8 h-8" aria-hidden="true" />
                        </div>
                        <p className="text-neutral-700 dark:text-neutral-200 text-base md:text-lg font-medium leading-relaxed mb-6">
                            Se requiere invitación para Iniciar Sesión. Por favor contáctanos{' '}
                            <Link
                                to="/Contacto_soporte?ref=invite_request"
                                onClick={() => {
                                    setShowInvitePopup(false);
                                    onClose();
                                }}
                                className="underline font-bold [color:var(--sph-primary)]"
                            >
                                aquí
                            </Link>
                        </p>
                        <button
                            type="button"
                            onClick={() => setShowInvitePopup(false)}
                            className="w-full py-2.5 px-4 bg-[#E1E2E2] hover:bg-neutral-300/80 dark:bg-white/10 dark:hover:bg-white/15 border border-black/15 dark:border-white/15 text-neutral-800 dark:text-neutral-100 font-medium rounded-xl transition-all"
                        >
                            Cerrar
                        </button>
                    </div>
                </div>
            </div>
        )}
        </>
    );
};

const AuthModal = ({ isOpen, onClose }) => {
    if (!isOpen) return null;
    return <AuthModalContent isOpen={isOpen} onClose={onClose} />;
};

export default AuthModal;
