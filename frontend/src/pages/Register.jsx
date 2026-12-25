import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const GOOGLE_GSI_SRC = 'https://accounts.google.com/gsi/client';

const Register = () => {
    const navigate = useNavigate();
    const { isAuthenticated, loginWithGoogle } = useAuth();
    const redirectTimerRef = useRef(null);
    const isMountedRef = useRef(true);
    const [acceptedTerms, setAcceptedTerms] = useState(false);
    const acceptedTermsRef = useRef(false);
    const [pendingCredential, setPendingCredential] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [status, setStatus] = useState({ message: '', isError: false });

    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    const hasGoogleClientId = Boolean(googleClientId && googleClientId !== 'placeholder');

    useEffect(() => {
        acceptedTermsRef.current = acceptedTerms;
    }, [acceptedTerms]);

    useEffect(() => {
        isMountedRef.current = true;
        document.title = 'Acceso con Google | UniEXAMínate';
        return () => {
            isMountedRef.current = false;
            if (redirectTimerRef.current) {
                clearTimeout(redirectTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (isAuthenticated) {
            navigate('/simulador', { replace: true });
        }
    }, [isAuthenticated, navigate]);

    const handleGoogleAuth = useCallback(
        async (credential, shouldAcceptTerms) => {
            if (!isMountedRef.current) return;
            setIsSubmitting(true);
            setStatus({ message: '', isError: false });
            try {
                await loginWithGoogle(credential, { acceptTerms: shouldAcceptTerms });
                if (!isMountedRef.current) return;
                setPendingCredential('');
                setStatus({ message: '¡Cuenta lista! Redirigiendo al simulador...', isError: false });

                let targetPath = '/simulador';
                try {
                    const storedRedirect = window.sessionStorage.getItem('eu:post-login-redirect');
                    if (storedRedirect) {
                        window.sessionStorage.removeItem('eu:post-login-redirect');
                        targetPath = storedRedirect;
                    }
                } catch {
                    targetPath = '/simulador';
                }

                if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
                redirectTimerRef.current = setTimeout(() => {
                    if (!isMountedRef.current) return;
                    navigate(targetPath, { replace: true });
                }, 700);
            } catch (error) {
                if (!isMountedRef.current) return;
                if (error?.code === 'terms_required') {
                    setPendingCredential(credential);
                    setStatus({
                        message: 'Marca la casilla de términos y privacidad y pulsa "Aceptar y continuar".',
                        isError: false,
                    });
                    return;
                }
                setStatus({
                    message: error?.message || 'No se pudo completar el acceso con Google.',
                    isError: true,
                });
            } finally {
                if (isMountedRef.current) {
                    setIsSubmitting(false);
                }
            }
        },
        [loginWithGoogle, navigate]
    );

    useEffect(() => {
        if (!hasGoogleClientId || pendingCredential) return undefined;

        let isActive = true;
        let renderTimer = null;
        let attachedScript = null;

        const initGoogle = () => {
            if (!isActive || !isMountedRef.current || !window.google?.accounts?.id) return;
            const btnContainer = document.getElementById('register-google-signin-btn');
            if (!btnContainer) return;

            window.google.accounts.id.initialize({
                client_id: googleClientId,
                callback: async (response) => {
                    if (!response?.credential) return;
                    await handleGoogleAuth(response.credential, acceptedTermsRef.current);
                },
            });

            const availableWidth = btnContainer.parentElement?.clientWidth || 320;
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
            if (attachedScript) attachedScript.removeEventListener('load', handleScriptLoad);
        };
    }, [hasGoogleClientId, googleClientId, pendingCredential, handleGoogleAuth]);

    return (
        <div className="registration-page !bg-[var(--sph-bg,#EAEBEB)] dark:!bg-[#0e1116]">
            <section className="registration-hero">
                <h1>Acceso con Google</h1>
                <p className="mt-2 text-sm text-[var(--sph-muted)]">
                    Entra o crea tu cuenta en UniEXAMínate usando únicamente tu cuenta Gmail o Google.
                </p>
            </section>

            <section
                data-proximity-glow
                data-proximity-radius="320"
                className="registration-form-section proximity-border-glow !bg-[var(--sph-surface,#F8F8F8)] dark:!bg-[#161b22] !border-slate-200 dark:!border-slate-700/80 max-w-lg mx-auto"
            >
                <div className="flex flex-col gap-5 py-2">
                    <label htmlFor="reg-terms" className="registration-checkbox">
                        <input
                            id="reg-terms"
                            type="checkbox"
                            checked={acceptedTerms}
                            onChange={(e) => setAcceptedTerms(e.target.checked)}
                        />
                        <span>
                            Acepto los{' '}
                            <Link to="/terminos" target="_blank" rel="noopener noreferrer">
                                términos y condiciones
                            </Link>{' '}
                            y el{' '}
                            <Link to="/privacidad" target="_blank" rel="noopener noreferrer">
                                aviso de privacidad
                            </Link>
                            .
                        </span>
                    </label>

                    {pendingCredential ? (
                        <div className="flex flex-col gap-2">
                            <button
                                type="button"
                                className="button button--full"
                                disabled={isSubmitting || !acceptedTerms}
                                onClick={() => handleGoogleAuth(pendingCredential, true)}
                            >
                                {isSubmitting ? 'Creando cuenta...' : 'Aceptar y continuar'}
                            </button>
                            <button
                                type="button"
                                className="text-xs text-center text-neutral-500 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-white py-1"
                                onClick={() => {
                                    setPendingCredential('');
                                    setStatus({ message: '', isError: false });
                                }}
                            >
                                Usar otra cuenta de Google
                            </button>
                        </div>
                    ) : hasGoogleClientId ? (
                        <div className="flex justify-center py-2">
                            <div id="register-google-signin-btn" style={{ maxWidth: '100%' }}></div>
                        </div>
                    ) : (
                        <p className="status-message status-message--error">
                            Falta configurar VITE_GOOGLE_CLIENT_ID para habilitar el acceso con Google.
                        </p>
                    )}

                    {status.message && (
                        <p
                            className={`status-message ${
                                status.isError
                                    ? 'status-message--error !text-red-700 dark:!bg-red-950/40 dark:!text-red-300 dark:!border-red-500/30'
                                    : 'status-message--success !bg-green-50 !text-green-800 !border-green-200 dark:!bg-green-950/40 dark:!text-green-300 dark:!border-green-500/30'
                            }`}
                            role={status.isError ? 'alert' : 'status'}
                            aria-live="polite"
                        >
                            {status.message}
                        </p>
                    )}
                </div>
            </section>
        </div>
    );
};

export default Register;
