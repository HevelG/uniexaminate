import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/apiClient';

const INITIAL_FORM_DATA = {
    first_name: '',
    last_name: '',
    email: '',
    personal_email: '',
    phone: '',
    password: '',
    confirm_password: '',
    terms: false
};

const extractErrorMessage = (err, fallback) => {
    const data = err?.response?.data;
    if (!data) return fallback;
    if (typeof data.detail === 'string') return data.detail;
    if (typeof data === 'string') return data;
    for (const value of Object.values(data)) {
        if (Array.isArray(value) && value.length > 0) return String(value[0]);
        if (typeof value === 'string') return value;
    }
    return fallback;
};

const INPUT_GLOW_PROPS = {
    'data-proximity-glow': true,
    'data-proximity-radius': '170',
    className: 'proximity-input-glow !border-slate-300 dark:!border-slate-700 focus:!border-[var(--sph-accent)]',
};

const Register = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { establishSessionFromTokens } = useAuth();
    const redirectTimerRef = useRef(null);
    const isMountedRef = useRef(true);
    const [formData, setFormData] = useState(INITIAL_FORM_DATA);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [status, setStatus] = useState({ message: '', isError: false });

    useEffect(() => {
        isMountedRef.current = true;
        document.title = 'Registro | UniEXAMínate';
        return () => {
            isMountedRef.current = false;
            if (redirectTimerRef.current) {
                clearTimeout(redirectTimerRef.current);
            }
        };
    }, []);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setStatus({ message: '', isError: false });

        const first_name = formData.first_name.trim();
        const last_name = formData.last_name.trim();

        if (!first_name) {
            setStatus({
                message: t('registration_first_name_required', 'Ingresa tu nombre.'),
                isError: true
            });
            return;
        }

        if (!last_name) {
            setStatus({
                message: t('registration_last_name_required', 'Ingresa tus apellidos.'),
                isError: true
            });
            return;
        }

        if (formData.password.length < 8) {
            setStatus({
                message: t('registration_password_length', 'La contraseña debe tener al menos 8 caracteres.'),
                isError: true
            });
            return;
        }

        if (formData.password !== formData.confirm_password) {
            setStatus({
                message: t('registration_password_mismatch', 'Las contraseñas no coinciden.'),
                isError: true
            });
            return;
        }

        if (!formData.terms) {
            setStatus({
                message: t('registration_terms_required', 'Debes aceptar los términos y condiciones y el aviso de privacidad.'),
                isError: true
            });
            return;
        }

        const payload = {
            email: formData.email.trim(),
            first_name,
            last_name,
            phone_number: formData.phone.trim(),
            preferred_language: 'es',
            password: formData.password,
            consents: ['tos:v1']
        };

        if (formData.personal_email.trim()) {
            payload.personal_email = formData.personal_email.trim();
        }

        setIsSubmitting(true);
        try {
            const response = await api.post('/auth/register/', payload);
            if (!isMountedRef.current) return;
            const data = response.data || {};
            if (data.auto_login && data.access) {
                await establishSessionFromTokens({
                    access: data.access,
                    refresh: data.refresh,
                    user: data.user,
                });
                if (!isMountedRef.current) return;
                setStatus({
                    message: t('registration_status_success_auto', '¡Registro exitoso! Iniciando sesión...'),
                    isError: false
                });
                setFormData(INITIAL_FORM_DATA);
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
                if (redirectTimerRef.current) {
                    clearTimeout(redirectTimerRef.current);
                }
                redirectTimerRef.current = setTimeout(() => {
                    if (!isMountedRef.current) return;
                    navigate(targetPath, { replace: true });
                }, 800);
            } else {
                setStatus({
                    message: data.detail || t('registration_success', 'Cuenta creada correctamente. Revisa tu correo para confirmarla.'),
                    isError: false
                });
                setFormData(INITIAL_FORM_DATA);
            }
        } catch (err) {
            if (!isMountedRef.current) return;
            setStatus({
                message: extractErrorMessage(err, t('server_error_generic', 'Ocurrió un error al procesar tu registro.')),
                isError: true
            });
        } finally {
            if (isMountedRef.current) {
                setIsSubmitting(false);
            }
        }
    };

    return (
        <div className="registration-page !bg-[var(--sph-bg,#EAEBEB)] dark:!bg-[#0e1116]">
            <section className="registration-hero">
                <h1>{t('registration_title', 'Registro')}</h1>
            </section>

            <section
                data-proximity-glow
                data-proximity-radius="320"
                className="registration-form-section proximity-border-glow !bg-[var(--sph-surface,#F8F8F8)] dark:!bg-[#161b22] !border-slate-200 dark:!border-slate-700/80"
            >
                <form className="registration-form" onSubmit={handleSubmit}>
                    <fieldset className="registration-fieldset">
                        <legend>{t('registration_contact_heading', 'Datos de contacto')}</legend>

                        <label htmlFor="reg-first-name">{t('registration_first_name_label', 'Nombre(s)')}</label>
                        <input
                            type="text"
                            id="reg-first-name"
                            name="first_name"
                            value={formData.first_name}
                            onChange={handleChange}
                            placeholder={t('registration_first_name_placeholder', 'Tu nombre')}
                            autoComplete="given-name"
                            {...INPUT_GLOW_PROPS}
                            required
                        />

                        <label htmlFor="reg-last-name">{t('registration_last_name_label', 'Apellido(s)')}</label>
                        <input
                            type="text"
                            id="reg-last-name"
                            name="last_name"
                            value={formData.last_name}
                            onChange={handleChange}
                            placeholder={t('registration_last_name_placeholder', 'Tus apellidos')}
                            autoComplete="family-name"
                            {...INPUT_GLOW_PROPS}
                            required
                        />

                        <label htmlFor="reg-email">{t('registration_contact_email_label', 'Correo electrónico')}</label>
                        <input
                            type="email"
                            id="reg-email"
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            placeholder={t('registration_placeholder_email', 'nombre@ejemplo.com')}
                            autoComplete="email"
                            {...INPUT_GLOW_PROPS}
                            required
                        />

                        <label htmlFor="reg-email-personal">{t('registration_personal_email_label', 'Correo personal')}</label>
                        <input
                            type="email"
                            id="reg-email-personal"
                            name="personal_email"
                            value={formData.personal_email}
                            onChange={handleChange}
                            placeholder={t('registration_personal_email_placeholder', 'correo@personal.com')}
                            autoComplete="email"
                            aria-describedby="reg-personal-email-hint"
                            {...INPUT_GLOW_PROPS}
                        />
                        <p id="reg-personal-email-hint" className="registration-hint dark:!text-slate-300">
                            {t('registration_personal_email_optional', 'Este correo es opcional.')}
                        </p>

                        <label htmlFor="reg-phone">{t('registration_contact_phone_label', 'Teléfono de contacto')}</label>
                        <input
                            type="tel"
                            id="reg-phone"
                            name="phone"
                            value={formData.phone}
                            onChange={handleChange}
                            placeholder={t('registration_placeholder_phone', '+52 55 5555 5555')}
                            autoComplete="tel"
                            {...INPUT_GLOW_PROPS}
                        />
                    </fieldset>

                    <fieldset className="registration-fieldset">
                        <legend>{t('registration_access_heading', 'Acceso y seguridad')}</legend>

                        <label htmlFor="reg-password">{t('registration_password_label', 'Contraseña')}</label>
                        <input
                            type="password"
                            id="reg-password"
                            name="password"
                            value={formData.password}
                            onChange={handleChange}
                            placeholder={t('registration_placeholder_password', 'Mínimo 8 caracteres')}
                            autoComplete="new-password"
                            minLength={8}
                            {...INPUT_GLOW_PROPS}
                            required
                        />

                        <label htmlFor="reg-confirm-password">{t('registration_access_confirm_label', 'Confirmar contraseña')}</label>
                        <input
                            type="password"
                            id="reg-confirm-password"
                            name="confirm_password"
                            value={formData.confirm_password}
                            onChange={handleChange}
                            placeholder={t('registration_placeholder_confirm', 'Repite la contraseña')}
                            autoComplete="new-password"
                            minLength={8}
                            {...INPUT_GLOW_PROPS}
                            required
                        />

                        <label htmlFor="reg-terms" className="registration-checkbox">
                            <input
                                id="reg-terms"
                                type="checkbox"
                                name="terms"
                                checked={formData.terms}
                                onChange={handleChange}
                                required
                            />
                            <span>
                                {t('registration_terms_prefix', 'Acepto los')}{' '}
                                <Link to="/terminos" target="_blank" rel="noopener noreferrer">
                                    {t('registration_terms_link', 'términos y condiciones')}
                                </Link>{' '}
                                {t('registration_terms_and', 'y el')}{' '}
                                <Link to="/privacidad" target="_blank" rel="noopener noreferrer">
                                    {t('registration_privacy_link', 'aviso de privacidad')}
                                </Link>
                                {t('registration_terms_suffix', '.')}
                            </span>
                        </label>
                    </fieldset>

                    <div className="registration-actions">
                        <button
                            type="submit"
                            data-proximity-glow
                            data-proximity-radius="220"
                            className="button proximity-border-glow"
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? t('registration_creating_account', 'Creando cuenta...') : t('registration_create_account_btn', 'Crear cuenta')}
                        </button>
                    </div>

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

                    <p className="text-sm text-center text-neutral-600 dark:text-neutral-300 mt-1">
                        ¿Ya tienes cuenta?{' '}
                        <Link
                            to="/?login=true"
                            className="font-semibold text-[var(--sph-primary)] underline hover:opacity-80 transition-colors"
                        >
                            Inicia sesión aquí
                        </Link>
                    </p>
                </form>
            </section>
        </div>
    );
};

export default Register;
