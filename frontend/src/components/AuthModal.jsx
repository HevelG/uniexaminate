import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Info, X } from 'lucide-react';

const GOOGLE_GSI_SRC = 'https://accounts.google.com/gsi/client';

const AuthModalContent = ({ isOpen, onClose }) => {
    const { t } = useTranslation();
    const { loginWithGoogle } = useAuth();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [message, setMessage] = useState('');
    const [isSuccess, setIsSuccess] = useState(false);
    const [showInvitePopup, setShowInvitePopup] = useState(false);
    const [pendingGoogleCredential, setPendingGoogleCredential] = useState('');
    const [acceptTerms, setAcceptTerms] = useState(false);
    const acceptTermsRef = useRef(false);
    const navigate = useNavigate();
    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    const hasGoogleClientId = Boolean(googleClientId && googleClientId !== 'placeholder');

    useEffect(() => {
        acceptTermsRef.current = acceptTerms;
    }, [acceptTerms]);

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

    const completeGoogleSignIn = useCallback(
        async (credential, shouldAcceptTerms) => {
            if (!isMounted.current) return;
            setIsSubmitting(true);
            setMessage('');
            setIsSuccess(false);
            try {
                await loginWithGoogle(credential, { acceptTerms: shouldAcceptTerms });
                if (!isMounted.current) return;
                setPendingGoogleCredential('');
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
                }, 1200);
            } catch (error) {
                if (!isMounted.current) return;
                if (error?.code === 'terms_required') {
                    setPendingGoogleCredential(credential);
                    setIsSuccess(false);
                    setMessage('');
                    return;
                }
                const errorMsg = (error.message || '').toLowerCase();
                if (
                    errorMsg.includes('authorized') ||
                    errorMsg.includes('autorizado') ||
                    errorMsg.includes('whitelist') ||
                    errorMsg.includes('invitation')
                ) {
                    setShowInvitePopup(true);
                    setMessage('');
                } else {
                    setShowInvitePopup(false);
                    setMessage(error.message || 'No fue posible iniciar sesión con Google.');
                }
                setIsSuccess(false);
            } finally {
                if (isMounted.current) {
                    setIsSubmitting(false);
                }
            }
        },
        [loginWithGoogle, onClose, performPostLoginRedirect, t]
    );

    useEffect(() => {
        if (!isOpen || !hasGoogleClientId || pendingGoogleCredential) {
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
                    if (!response?.credential) return;
                    await completeGoogleSignIn(response.credential, acceptTermsRef.current);
                },
            });

            const availableWidth = btnContainer.parentElement?.clientWidth || Math.max(240, window.innerWidth - 64);
            const buttonWidth = Math.max(240, Math.min(360, Math.floor(availableWidth)));
            btnContainer.innerHTML = '';
            window.google.accounts.id.renderButton(btnContainer, {
                theme: 'outline',
                size: 'large',
                width: String(buttonWidth),
                shape: 'pill',
                text: 'continue_with',
                logo_alignment: 'left',
            });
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
                script.addEventListener('load', handleScriptLoad);
                document.head.appendChild(script);
                attachedScript = script;
            }
        }

        return () => {
            isActive = false;
            if (renderTimer) clearTimeout(renderTimer);
            if (attachedScript) {
                attachedScript.removeEventListener('load', handleScriptLoad);
            }
        };
    }, [isOpen, hasGoogleClientId, googleClientId, pendingGoogleCredential, completeGoogleSignIn]);

    const handleConfirmNewAccountTerms = async (e) => {
        e.preventDefault();
        if (!acceptTerms) {
            setIsSuccess(false);
            setMessage('Debes aceptar los términos y condiciones y el aviso de privacidad para continuar.');
            return;
        }
        await completeGoogleSignIn(pendingGoogleCredential, true);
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
                    >
                        &times;
                    </button>

                    <h2 id="auth-modal-title" className="auth-modal__title">
                        {pendingGoogleCredential
                            ? 'Completa tu registro'
                            : t('auth_modal_title', 'Accede con tu cuenta Google')}
                    </h2>
                    <p className="auth-modal__subtitle">
                        {pendingGoogleCredential
                            ? 'Es tu primer ingreso en UniEXAMínate. Acepta los documentos legales para crear tu cuenta.'
                            : 'Ingresa o regístrate en un solo paso usando tu correo de Gmail o Google.'}
                    </p>

                    {pendingGoogleCredential ? (
                        <form className="auth-modal__form" onSubmit={handleConfirmNewAccountTerms}>
                            <label className="flex items-start gap-2.5 text-sm text-neutral-700 dark:text-neutral-200 cursor-pointer my-2">
                                <input
                                    type="checkbox"
                                    checked={acceptTerms}
                                    onChange={(e) => setAcceptTerms(e.target.checked)}
                                    className="mt-1 h-4 w-4 accent-[var(--sph-primary)]"
                                />
                                <span>
                                    Acepto los{' '}
                                    <Link to="/terminos" target="_blank" rel="noopener noreferrer" className="underline font-semibold [color:var(--sph-primary)]">
                                        términos y condiciones
                                    </Link>{' '}
                                    y el{' '}
                                    <Link to="/privacidad" target="_blank" rel="noopener noreferrer" className="underline font-semibold [color:var(--sph-primary)]">
                                        aviso de privacidad
                                    </Link>
                                    .
                                </span>
                            </label>

                            <div className="auth-modal__actions mt-4 flex flex-col gap-2">
                                <button
                                    type="submit"
                                    className="button button--full"
                                    disabled={isSubmitting}
                                >
                                    {isSubmitting ? 'Creando cuenta...' : 'Aceptar y entrar a UniEXAMínate'}
                                </button>
                                <button
                                    type="button"
                                    className="text-xs font-medium text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-white py-1.5"
                                    onClick={() => {
                                        setPendingGoogleCredential('');
                                        setMessage('');
                                    }}
                                >
                                    Elegir otra cuenta de Google
                                </button>
                            </div>
                        </form>
                    ) : hasGoogleClientId ? (
                        <div className="mt-2">
                            <div className="google-signin-row flex justify-center py-2">
                                <div id="google-signin-btn" style={{ maxWidth: '100%' }}></div>
                            </div>

                            <label className="flex items-start gap-2.5 text-xs text-neutral-600 dark:text-neutral-300 cursor-pointer mt-5 px-1">
                                <input
                                    type="checkbox"
                                    checked={acceptTerms}
                                    onChange={(e) => setAcceptTerms(e.target.checked)}
                                    className="mt-0.5 h-3.5 w-3.5 accent-[var(--sph-primary)]"
                                />
                                <span>
                                    Si es tu primera vez aquí, aceptas nuestros{' '}
                                    <Link to="/terminos" target="_blank" rel="noopener noreferrer" className="underline font-semibold [color:var(--sph-primary)]">
                                        términos y condiciones
                                    </Link>{' '}
                                    y{' '}
                                    <Link to="/privacidad" target="_blank" rel="noopener noreferrer" className="underline font-semibold [color:var(--sph-primary)]">
                                        aviso de privacidad
                                    </Link>
                                    .
                                </span>
                            </label>
                        </div>
                    ) : (
                        <p className="auth-modal__message auth-modal__message--visible auth-modal__message--error border !text-red-700 border-red-200 dark:!bg-red-950/40 dark:!text-red-300 dark:border-red-500/30">
                            Falta configurar VITE_GOOGLE_CLIENT_ID para habilitar el acceso con Google.
                        </p>
                    )}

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
                                Tu correo requiere autorización para acceder. Por favor contáctanos{' '}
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
