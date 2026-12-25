import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/apiClient';
import { getProfileImageUrl } from '../utils/urlUtils';
import GlowCard from '../components/GlowCard';
import PrivacySettings from '../components/PrivacySettings';

const extractApiError = (error, fallback) => {
    const data = error?.response?.data;
    if (!data) return fallback;
    if (typeof data === 'string') return data;
    if (typeof data.detail === 'string') return data.detail;
    for (const value of Object.values(data)) {
        if (Array.isArray(value) && value.length > 0) return String(value[0]);
        if (typeof value === 'string' && value.trim()) return value;
    }
    return fallback;
};

const AccountPage = () => {
    const { t } = useTranslation();
    const { user, isAuthenticated, updateUser, refreshUser } = useAuth();
    const navigate = useNavigate();
    const fileInputRef = useRef(null);
    const statusTimersRef = useRef({});

    const [drafts, setDrafts] = useState({});

    const formData = {
        full_name: drafts.full_name ?? (user?.full_name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim()),
        email: user?.email || '',
        personal_email: drafts.personal_email ?? (user?.personal_email || ''),
        phone: drafts.phone ?? (user?.phone ?? user?.phone_number ?? ''),
        user_id: user?.public_id || user?.user_id || 'EU-0001'
    };

    const [passwordForm, setPasswordForm] = useState({
        current_password: '',
        new_password: '',
        confirm_password: ''
    });
    const [isSavingPassword, setIsSavingPassword] = useState(false);
    const [passwordStatus, setPasswordStatus] = useState(null);

    const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
    const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
    const [isPasswordSectionOpen, setIsPasswordSectionOpen] = useState(false);
    const [statusMessages, setStatusMessages] = useState({});
    const [passwordVisibility, setPasswordVisibility] = useState({
        current: false,
        new: false,
        confirm: false
    });

    const setFieldStatus = useCallback((key, statusObj, autoClearMs = 0) => {
        if (statusTimersRef.current[key]) {
            clearTimeout(statusTimersRef.current[key]);
            delete statusTimersRef.current[key];
        }
        setStatusMessages(prev => ({ ...prev, [key]: statusObj }));
        if (autoClearMs > 0) {
            statusTimersRef.current[key] = setTimeout(() => {
                setStatusMessages(prev => {
                    const next = { ...prev };
                    delete next[key];
                    return next;
                });
                delete statusTimersRef.current[key];
            }, autoClearMs);
        }
    }, []);

    useEffect(() => {
        document.title = `${t('page_account_title', 'Mi Cuenta')} | UniEXAMínate`;
    }, [t]);

    useEffect(() => {
        const timers = statusTimersRef.current;
        return () => {
            Object.values(timers).forEach(clearTimeout);
        };
    }, []);

    useEffect(() => {
        if (!isAvatarModalOpen) return undefined;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && !isUploadingAvatar) {
                setIsAvatarModalOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isAvatarModalOpen, isUploadingAvatar]);

    const togglePasswordVisibility = (field) => {
        setPasswordVisibility(prev => ({ ...prev, [field]: !prev[field] }));
    };

    useEffect(() => {
        if (!isAuthenticated) {
            navigate('/');
        }
    }, [isAuthenticated, navigate]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setDrafts(prev => ({ ...prev, [name]: value }));
    };

    const handlePasswordInputChange = (e) => {
        const { name, value } = e.target;
        setPasswordForm(prev => ({ ...prev, [name]: value }));
    };

    const handleSaveField = async (field) => {
        let payload = null;

        if (field === 'full_name') {
            const trimmed = (formData.full_name || '').trim();
            if (!trimmed) {
                setFieldStatus('full_name', { type: 'error', text: 'Ingresa tu nombre completo.' });
                return;
            }
            const parts = trimmed.split(/\s+/).filter(Boolean);
            payload = {
                first_name: parts[0] || '',
                last_name: parts.slice(1).join(' ')
            };
        } else if (field === 'personal_email') {
            const trimmed = (formData.personal_email || '').trim();
            if (trimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
                setFieldStatus('personal_email', { type: 'error', text: 'Ingresa un correo personal válido.' });
                return;
            }
            payload = { personal_email: trimmed };
        } else if (field === 'phone') {
            payload = { phone_number: (formData.phone || '').trim() };
        } else {
            return;
        }

        setFieldStatus(field, { type: 'saving', text: 'Guardando...' });

        try {
            const response = await api.patch('/auth/me/', payload);
            if (response?.data) {
                updateUser(response.data);
            } else {
                await refreshUser();
            }
            setDrafts(prev => {
                const next = { ...prev };
                delete next[field];
                return next;
            });
            setFieldStatus(field, { type: 'success', text: 'Guardado' }, 3000);
        } catch (error) {
            console.error(`[Account] Error saving ${field}:`, error);
            setFieldStatus(field, {
                type: 'error',
                text: extractApiError(error, 'No se pudo guardar el cambio. Intenta de nuevo.')
            });
        }
    };

    const handlePasswordSubmit = async (e) => {
        e.preventDefault();
        setPasswordStatus(null);

        if (!passwordForm.current_password) {
            setPasswordStatus({ type: 'error', text: 'Ingresa tu contraseña actual.' });
            return;
        }
        if (passwordForm.new_password.length < 8) {
            setPasswordStatus({ type: 'error', text: 'La nueva contraseña debe tener al menos 8 caracteres.' });
            return;
        }
        if (passwordForm.new_password !== passwordForm.confirm_password) {
            setPasswordStatus({ type: 'error', text: 'Las contraseñas no coinciden.' });
            return;
        }

        setIsSavingPassword(true);
        try {
            await api.post('/auth/password/change/', {
                current_password: passwordForm.current_password,
                new_password: passwordForm.new_password,
                confirm_password: passwordForm.confirm_password
            });
            setPasswordForm({
                current_password: '',
                new_password: '',
                confirm_password: ''
            });
            setPasswordStatus({ type: 'success', text: 'Contraseña actualizada correctamente.' });
        } catch (error) {
            console.error('[Account] Error changing password:', error);
            setPasswordStatus({
                type: 'error',
                text: extractApiError(error, 'No se pudo actualizar la contraseña. Verifica tus datos.')
            });
        } finally {
            setIsSavingPassword(false);
        }
    };

    const avatarOptions = [
        '/Images/Perfil_MasGris.png',
        '/Images/Perfil_MasAzul.png',
        '/Images/Perfil_MasVerde.png',
        '/Images/Perfil_FemGris.png',
        '/Images/Perfil_FemAzul.png',
        '/Images/Perfil_FemVerde.png'
    ];

    const handleSelectAvatar = async (src) => {
        if (isUploadingAvatar) return;
        setIsUploadingAvatar(true);
        try {
            const response = await fetch(src);
            if (!response.ok) {
                throw new Error('No se pudo cargar el avatar seleccionado.');
            }
            const blob = await response.blob();
            const fileName = src.split('/').pop() || 'avatar.png';
            const mimeType = blob.type && ['image/png', 'image/jpeg'].includes(blob.type) ? blob.type : 'image/png';
            const file = new File([blob], fileName, { type: mimeType });

            const uploadPayload = new FormData();
            uploadPayload.append('profile_image', file);

            const uploadResponse = await api.post('/auth/me/avatar/', uploadPayload, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            if (uploadResponse?.data) {
                updateUser(uploadResponse.data);
            } else {
                await refreshUser();
            }
            setIsAvatarModalOpen(false);
            setFieldStatus('avatar', { type: 'success', text: t('account_avatar_saved', 'Avatar actualizado.') }, 4000);
        } catch (error) {
            console.error('[Avatar] Upload error:', error);
            setFieldStatus('avatar', {
                type: 'error',
                text: extractApiError(error, t('account_avatar_upload_error', 'No se pudo actualizar el avatar.'))
            });
        } finally {
            setIsUploadingAvatar(false);
        }
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;

        // Validation: Standard JPG/PNG formats
        const validMimeTypes = ['image/jpeg', 'image/jpg', 'image/pjpeg', 'image/png', 'image/x-png'];
        const normalizedMime = (file.type || '').toLowerCase();
        const hasValidExtension = /\.(jpe?g|png)$/i.test(file.name || '');

        if ((normalizedMime && !validMimeTypes.includes(normalizedMime)) || !hasValidExtension) {
            setFieldStatus('avatar', {
                type: 'error',
                text: t('account_avatar_upload_error_type', 'Solo se permiten imágenes JPG o PNG.')
            });
            return;
        }

        // Validation: Size (2MB)
        const maxSize = 2 * 1024 * 1024;
        if (file.size > maxSize) {
            setFieldStatus('avatar', {
                type: 'error',
                text: t('account_avatar_upload_error_size', 'El archivo es demasiado grande (máx 2MB).')
            });
            return;
        }

        setIsUploadingAvatar(true);
        try {
            const uploadPayload = new FormData();
            uploadPayload.append('profile_image', file);

            const uploadResponse = await api.post('/auth/me/avatar/', uploadPayload, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            if (uploadResponse?.data) {
                updateUser(uploadResponse.data);
            } else {
                await refreshUser();
            }
            setIsAvatarModalOpen(false);
            setFieldStatus('avatar', { type: 'success', text: t('account_avatar_saved', 'Avatar actualizado.') }, 4000);
        } catch (error) {
            console.error('[Avatar] File upload error:', error);
            setFieldStatus('avatar', {
                type: 'error',
                text: extractApiError(error, t('account_avatar_upload_error', 'No se pudo actualizar el avatar.'))
            });
        } finally {
            setIsUploadingAvatar(false);
        }
    };

    const triggerFileInput = () => {
        fileInputRef.current?.click();
    };

    if (!isAuthenticated || !user) return null;

    const getStatusClass = (type) =>
        type === 'success'
            ? 'is-success !text-green-700 dark:!text-green-400'
            : type === 'error'
                ? 'is-error dark:!text-red-400'
                : '';

    const saveBtnDarkClasses =
        'dark:!bg-[#1c2128] dark:!text-[#f5f5f5] dark:!border-white/20 dark:hover:!bg-[var(--sph-button-bg)] dark:hover:!text-white';

    return (
        <main className="account-page">
            <section className="propedeutico-hero mb-7">
                <h1 className="propedeutico-hero__title">{t('page_account_heading', 'Mi Cuenta')}</h1>
            </section>

            <GlowCard
                tagName="section"
                data-proximity-glow
                data-proximity-radius="320"
                className="account-card proximity-border-glow"
            >
                <div className="account-header">
                    <button
                        type="button"
                        className="account-avatar"
                        onClick={() => setIsAvatarModalOpen(true)}
                        aria-label={t('account_avatar_upload_label', 'Cambiar foto de perfil')}
                    >
                        <img src={getProfileImageUrl(user.profile_image, user.full_name)} alt="Foto de perfil" />
                        <div className="account-avatar__overlay" aria-hidden="true">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M12 16V8"></path>
                                <path d="M8.5 11.5L12 8l3.5 3.5"></path>
                                <path d="M20 16.5a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 16.5"></path>
                            </svg>
                        </div>
                    </button>
                    <div className="account-identity">
                        <p className="account-identity__eyebrow">{t('page_account_heading', 'Mi Cuenta')}</p>
                        <h2 className="account-identity__name">{user.full_name}</h2>
                        {statusMessages.avatar && (
                            <p
                                className={`account-avatar__status ${getStatusClass(statusMessages.avatar.type)}`}
                                role={statusMessages.avatar.type === 'error' ? 'alert' : 'status'}
                                aria-live="polite"
                            >
                                {statusMessages.avatar.text}
                            </p>
                        )}
                    </div>
                </div>

                <form className="account-form" onSubmit={(e) => e.preventDefault()}>
                    <div className="account-field">
                        <label htmlFor="account-full-name">{t('account_full_name_label', 'Usuario')}</label>
                        <div className="account-field__row">
                            <input
                                type="text"
                                id="account-full-name"
                                name="full_name"
                                value={formData.full_name}
                                onChange={handleInputChange}
                                autoComplete="name"
                                placeholder={t('account_full_name_placeholder', 'Nombre y apellido')}
                                data-proximity-glow
                                data-proximity-radius="180"
                                className="proximity-input-glow"
                            />
                            <button
                                type="button"
                                className={`account-field__save ${saveBtnDarkClasses}`}
                                onClick={() => handleSaveField('full_name')}
                                disabled={statusMessages.full_name?.type === 'saving'}
                            >
                                {statusMessages.full_name?.type === 'saving' ? 'Guardando...' : t('account_save_action', 'Guardar')}
                            </button>
                        </div>
                        {statusMessages.full_name && statusMessages.full_name.type !== 'saving' && (
                            <p
                                className={`account-field__status ${getStatusClass(statusMessages.full_name.type)}`}
                                role={statusMessages.full_name.type === 'error' ? 'alert' : 'status'}
                                aria-live="polite"
                            >
                                {statusMessages.full_name.text}
                            </p>
                        )}
                    </div>

                    <div className="account-field">
                        <label htmlFor="account-email-primary">{t('account_email_primary_label', 'Correo electrónico')}</label>
                        <div className="account-field__row">
                            <input
                                type="email"
                                id="account-email-primary"
                                name="email"
                                value={formData.email}
                                readOnly
                                aria-describedby="account-email-primary-note"
                                className="dark:!border-white/15 dark:!text-neutral-300"
                            />
                        </div>
                        <p id="account-email-primary-note" className="account-field__status">
                            Por seguridad, el correo principal es de solo lectura. Si necesitas actualizarlo, contáctanos en{' '}
                            <Link to="/Contacto_soporte" className="underline font-semibold text-[var(--sph-primary)] hover:opacity-80">
                                Contacto y soporte
                            </Link>.
                        </p>
                    </div>

                    <div className={`account-field ${!formData.personal_email ? 'needs-attention' : ''}`}>
                        <label htmlFor="personal_email">{t('account_email_personal_label', 'Correo personal')}</label>
                        <div className="account-field__row">
                            <input
                                type="email"
                                id="personal_email"
                                name="personal_email"
                                value={formData.personal_email}
                                onChange={handleInputChange}
                                autoComplete="email"
                                placeholder={t('account_email_personal_placeholder', 'correo@personal.com')}
                                data-proximity-glow
                                data-proximity-radius="180"
                                className="proximity-input-glow"
                            />
                            <button
                                type="button"
                                className={`account-field__save ${saveBtnDarkClasses}`}
                                onClick={() => handleSaveField('personal_email')}
                                disabled={statusMessages.personal_email?.type === 'saving'}
                            >
                                {statusMessages.personal_email?.type === 'saving' ? 'Guardando...' : t('account_save_action', 'Guardar')}
                            </button>
                        </div>
                        {statusMessages.personal_email && statusMessages.personal_email.type !== 'saving' && (
                            <p
                                className={`account-field__status ${getStatusClass(statusMessages.personal_email.type)}`}
                                role={statusMessages.personal_email.type === 'error' ? 'alert' : 'status'}
                                aria-live="polite"
                            >
                                {statusMessages.personal_email.text}
                            </p>
                        )}
                    </div>

                    <div className={`account-field ${!formData.phone ? 'needs-attention' : ''}`}>
                        <label htmlFor="phone">{t('account_phone_label', 'Teléfono de contacto')}</label>
                        <div className="account-field__row">
                            <input
                                type="tel"
                                id="phone"
                                name="phone"
                                value={formData.phone}
                                onChange={handleInputChange}
                                autoComplete="tel"
                                placeholder={t('account_phone_placeholder', '+52 55 1234 5678')}
                                data-proximity-glow
                                data-proximity-radius="180"
                                className="proximity-input-glow"
                            />
                            <button
                                type="button"
                                className={`account-field__save ${saveBtnDarkClasses}`}
                                onClick={() => handleSaveField('phone')}
                                disabled={statusMessages.phone?.type === 'saving'}
                            >
                                {statusMessages.phone?.type === 'saving' ? 'Guardando...' : t('account_save_action', 'Guardar')}
                            </button>
                        </div>
                        {statusMessages.phone && statusMessages.phone.type !== 'saving' && (
                            <p
                                className={`account-field__status ${getStatusClass(statusMessages.phone.type)}`}
                                role={statusMessages.phone.type === 'error' ? 'alert' : 'status'}
                                aria-live="polite"
                            >
                                {statusMessages.phone.text}
                            </p>
                        )}
                    </div>

                    <div className="account-field">
                        <label htmlFor="account-user-id">{t('account_user_id_label', 'User ID')}</label>
                        <div className="account-field__row">
                            <input
                                type="text"
                                id="account-user-id"
                                name="user_id"
                                value={formData.user_id}
                                readOnly
                                className="dark:!border-slate-700 dark:!text-slate-300"
                            />
                        </div>
                    </div>
                </form>

                {user?.has_usable_password === true && (
                <div
                    data-proximity-glow
                    data-proximity-radius="220"
                    className="account-password-card proximity-border-glow"
                >
                    <div className="account-password-card__header" onClick={() => setIsPasswordSectionOpen(!isPasswordSectionOpen)}>
                        <h2 className="account-password-card__title">{t('account_password_section_title', 'Cambiar contraseña')}</h2>
                        <button
                            type="button"
                            className={`account-password-card__toggle dark:!bg-[#11161c] dark:!border-white/20 dark:hover:!bg-[#1c2128] ${isPasswordSectionOpen ? 'is-active' : ''}`}
                            aria-expanded={isPasswordSectionOpen}
                            aria-controls="account-password-form"
                            aria-label={t('account_password_section_title', 'Cambiar contraseña')}
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="dark:!stroke-[var(--sph-accent)]" aria-hidden="true">
                                <path d="M6 9l6 6 6-6"></path>
                            </svg>
                        </button>
                    </div>
                    {isPasswordSectionOpen && (
                        <form id="account-password-form" className="account-password-details" onSubmit={handlePasswordSubmit}>
                            <div className="account-field">
                                <label htmlFor="account-password-current">{t('account_password_current_label', 'Contraseña actual')}</label>
                                <div className="account-field__row">
                                    <input
                                        type={passwordVisibility.current ? "text" : "password"}
                                        id="account-password-current"
                                        name="current_password"
                                        value={passwordForm.current_password}
                                        onChange={handlePasswordInputChange}
                                        autoComplete="current-password"
                                        required
                                        placeholder={t('account_password_current_placeholder', 'Escribe tu contraseña actual')}
                                        className="dark:!border-white/15 focus:!border-[var(--sph-accent)]"
                                    />
                                    <button
                                        type="button"
                                        className="password-toggle-btn dark:text-neutral-300 dark:hover:text-[var(--sph-accent)]"
                                        onClick={() => togglePasswordVisibility('current')}
                                        aria-label={passwordVisibility.current ? 'Ocultar contraseña actual' : 'Mostrar contraseña actual'}
                                    >
                                        {passwordVisibility.current ? (
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                                        ) : (
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                                        )}
                                    </button>
                                </div>
                            </div>
                            <div className="account-field">
                                <label htmlFor="account-password-new">{t('account_password_new_label', 'Nueva contraseña')}</label>
                                <div className="account-field__row">
                                    <input
                                        type={passwordVisibility.new ? "text" : "password"}
                                        id="account-password-new"
                                        name="new_password"
                                        value={passwordForm.new_password}
                                        onChange={handlePasswordInputChange}
                                        autoComplete="new-password"
                                        minLength={8}
                                        required
                                        placeholder={t('account_password_new_placeholder', 'Nueva contraseña')}
                                        className="dark:!border-white/15 focus:!border-[var(--sph-accent)]"
                                    />
                                    <button
                                        type="button"
                                        className="password-toggle-btn dark:text-neutral-300 dark:hover:text-[var(--sph-accent)]"
                                        onClick={() => togglePasswordVisibility('new')}
                                        aria-label={passwordVisibility.new ? 'Ocultar nueva contraseña' : 'Mostrar nueva contraseña'}
                                    >
                                        {passwordVisibility.new ? (
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                                        ) : (
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                                        )}
                                    </button>
                                </div>
                            </div>
                            <div className="account-field">
                                <label htmlFor="account-password-confirm">{t('account_password_confirm_label', 'Confirmar nueva contraseña')}</label>
                                <div className="account-field__row">
                                    <input
                                        type={passwordVisibility.confirm ? "text" : "password"}
                                        id="account-password-confirm"
                                        name="confirm_password"
                                        value={passwordForm.confirm_password}
                                        onChange={handlePasswordInputChange}
                                        autoComplete="new-password"
                                        minLength={8}
                                        required
                                        placeholder={t('account_password_confirm_placeholder', 'Repite la nueva contraseña')}
                                        className="dark:!border-white/15 focus:!border-[var(--sph-accent)]"
                                    />
                                    <button
                                        type="button"
                                        className="password-toggle-btn dark:text-neutral-300 dark:hover:text-[var(--sph-accent)]"
                                        onClick={() => togglePasswordVisibility('confirm')}
                                        aria-label={passwordVisibility.confirm ? 'Ocultar confirmación de contraseña' : 'Mostrar confirmación de contraseña'}
                                    >
                                        {passwordVisibility.confirm ? (
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>
                                        ) : (
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                                        )}
                                    </button>
                                </div>
                            </div>
                            {passwordStatus && (
                                <p
                                    className={`account-field__status ${getStatusClass(passwordStatus.type)}`}
                                    role={passwordStatus.type === 'error' ? 'alert' : 'status'}
                                    aria-live="polite"
                                >
                                    {passwordStatus.text}
                                </p>
                            )}
                            <button type="submit" className="account-password-save !bg-[var(--sph-button-bg)] hover:!bg-[var(--sph-button-hover-bg)]" disabled={isSavingPassword}>
                                {isSavingPassword ? 'Guardando...' : t('account_password_save_action', 'Guardar contraseña')}
                            </button>
                        </form>
                    )}
                </div>
                )}

                <div className="account-divider"></div>

                <PrivacySettings />
            </GlowCard>

            {/* Avatar Selection Modal */}
            {isAvatarModalOpen && (
                <div className="account-modal account-modal--avatar is-open">
                    <div
                        className="account-modal__backdrop"
                        onClick={() => {
                            if (!isUploadingAvatar) setIsAvatarModalOpen(false);
                        }}
                    ></div>
                    <div
                        className="account-modal__dialog account-modal__dialog--avatar border border-slate-200 dark:border-slate-700"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="account-avatar-modal-title"
                    >
                        <div className="account-avatar-modal__header">
                            <h2 id="account-avatar-modal-title" className="account-avatar-modal__title">
                                {t('account_avatar_options_label', 'Elige una imagen de perfil')}
                            </h2>
                            <button
                                type="button"
                                className="account-avatar-modal__close"
                                onClick={() => {
                                    if (!isUploadingAvatar) setIsAvatarModalOpen(false);
                                }}
                                disabled={isUploadingAvatar}
                                aria-label={t('account_avatar_modal_close_label', 'Cerrar')}
                            >
                                &times;
                            </button>
                        </div>
                        <div className="account-avatar-modal__grid">
                            <button
                                type="button"
                                className="account-avatar-option account-avatar-option--upload dark:bg-[var(--sph-pill-bg)] dark:border-[var(--sph-pill-border)]"
                                onClick={triggerFileInput}
                                disabled={isUploadingAvatar}
                            >
                                <div className="account-avatar-option__preview">
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                                        <polyline points="17 8 12 3 7 8"></polyline>
                                        <line x1="12" y1="3" x2="12" y2="15"></line>
                                    </svg>
                                </div>
                                <span className="account-avatar-option__label">{t('account_avatar_upload_option', 'Subir desde mi equipo')}</span>
                            </button>
                            <input
                                type="file"
                                ref={fileInputRef}
                                style={{ display: 'none' }}
                                onChange={handleFileUpload}
                                accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                            />
                            {avatarOptions.map((src, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    className="account-avatar-option dark:border-white/15 dark:hover:border-[var(--sph-accent)]"
                                    onClick={() => handleSelectAvatar(src)}
                                    disabled={isUploadingAvatar}
                                >
                                    <span className="account-avatar-option__preview">
                                        <img src={getProfileImageUrl(src, user.full_name)} alt={`Opción de avatar ${idx + 1}`} />
                                    </span>
                                </button>
                            ))}
                        </div>
                        {statusMessages.avatar?.type === 'error' && (
                            <p className="account-field__status is-error dark:!text-red-400" style={{ textAlign: 'center', marginTop: '1rem' }} role="alert" aria-live="polite">
                                {statusMessages.avatar.text}
                            </p>
                        )}
                    </div>
                </div>
            )}
        </main>
    );
};

export default AccountPage;
