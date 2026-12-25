/*
 * ARCHIVO: PrivacySettings.jsx
 * ÁREA: Configuración de cuenta y Cumplimiento de Datos
 * PROPÓSITO: Componente para exportar datos, gestionar privacidad de directorio y eliminar cuenta de forma segura, respetando normativas LFPDPPP/ARCO.
 * RELACIÓN: Integrado en AccountPage.jsx.
 * DEPENDENCIAS: React, react-i18next, react-router-dom, api (endpoints /api/v1/auth/export-data/, /api/v1/auth/delete-account/ y /api/v1/auth/directory-opt-out/).
 * EFECTOS SECUNDARIOS: Ejecuta descargas de datos personales y redirección tras eliminar la cuenta.
 * RIESGOS: Eliminar la cuenta es una acción destructiva e irreversible; requiere doble confirmación explícita.
 */

import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import api from '../services/apiClient';
import './PrivacySettings.css';

const PrivacySettings = () => {
    const { i18n } = useTranslation();
    const navigate = useNavigate();
    const currentLang = i18n.language?.startsWith('en') ? 'en' : 'es';
    const confirmKeyword = currentLang === 'es' ? 'ELIMINAR' : 'DELETE';

    const [isExporting, setIsExporting] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isDirectoryHidden, setIsDirectoryHidden] = useState(false);
    const [isLoadingOptOut, setIsLoadingOptOut] = useState(true);
    const [feedback, setFeedback] = useState(null);

    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deleteConfirmText, setDeleteConfirmText] = useState('');
    const [deleteAckChecked, setDeleteAckChecked] = useState(false);
    const [deleteError, setDeleteError] = useState('');

    useEffect(() => {
        let active = true;
        const fetchOptOutStatus = async () => {
            try {
                const response = await api.get('/auth/directory-opt-out/');
                if (active) {
                    setIsDirectoryHidden(Boolean(response.data?.is_directory_hidden));
                }
            } catch (error) {
                console.error('Error fetching directory opt-out status:', error);
            } finally {
                if (active) {
                    setIsLoadingOptOut(false);
                }
            }
        };
        fetchOptOutStatus();
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        if (!isDeleteModalOpen) return undefined;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && !isDeleting) {
                setIsDeleteModalOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isDeleteModalOpen, isDeleting]);

    const openDeleteModal = () => {
        setDeleteConfirmText('');
        setDeleteAckChecked(false);
        setDeleteError('');
        setIsDeleteModalOpen(true);
    };

    const closeDeleteModal = () => {
        if (isDeleting) return;
        setIsDeleteModalOpen(false);
        setDeleteConfirmText('');
        setDeleteAckChecked(false);
        setDeleteError('');
    };

    const handleToggleOptOut = async () => {
        setFeedback(null);
        try {
            setIsLoadingOptOut(true);
            const response = await api.patch('/auth/directory-opt-out/', {
                is_directory_hidden: !isDirectoryHidden
            });
            setIsDirectoryHidden(Boolean(response.data?.is_directory_hidden));
        } catch (error) {
            console.error('Error updating directory opt-out status:', error);
            setFeedback({
                type: 'error',
                text: currentLang === 'es'
                    ? 'Hubo un error al actualizar tu configuración de privacidad.'
                    : 'There was an error updating your privacy settings.'
            });
        } finally {
            setIsLoadingOptOut(false);
        }
    };

    const handleExportData = async () => {
        setFeedback(null);
        let objectUrl = null;
        try {
            setIsExporting(true);
            const response = await api.get('/auth/export-data/', { responseType: 'blob' });
            objectUrl = window.URL.createObjectURL(new Blob([response.data], { type: 'application/json' }));
            const link = document.createElement('a');
            link.href = objectUrl;
            link.setAttribute('download', 'mis_datos_personales.json');
            document.body.appendChild(link);
            link.click();
            link.remove();
            setFeedback({
                type: 'success',
                text: currentLang === 'es'
                    ? 'Tu archivo de datos personales se descargó correctamente.'
                    : 'Your personal data file was downloaded successfully.'
            });
        } catch (error) {
            console.error('Error exportando datos:', error);
            setFeedback({
                type: 'error',
                text: currentLang === 'es'
                    ? 'Hubo un error al exportar tus datos. Inténtalo de nuevo.'
                    : 'There was an error exporting your data. Please try again.'
            });
        } finally {
            if (objectUrl) {
                setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
            }
            setIsExporting(false);
        }
    };

    const isDeleteConfirmed =
        deleteAckChecked && deleteConfirmText.trim().toUpperCase() === confirmKeyword;

    const handleConfirmDeleteAccount = async (e) => {
        e.preventDefault();
        if (!isDeleteConfirmed || isDeleting) return;

        setDeleteError('');
        try {
            setIsDeleting(true);
            await api.delete('/auth/delete-account/');
            try {
                localStorage.removeItem('eu_access_token');
                localStorage.removeItem('eu_refresh_token');
                localStorage.removeItem('eu_user');
                localStorage.removeItem('privacy_consent_accepted');
            } catch {
                // Ignorar errores de acceso a localStorage
            }
            setIsDeleteModalOpen(false);
            window.dispatchEvent(new CustomEvent('eu:session-expired'));
            navigate('/', { replace: true });
        } catch (error) {
            console.error('Error eliminando cuenta:', error);
            setDeleteError(
                currentLang === 'es'
                    ? 'Hubo un error al eliminar tu cuenta. Por favor contacta a soporte.'
                    : 'There was an error deleting your account. Please contact support.'
            );
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <section
            data-proximity-glow
            data-proximity-radius="220"
            className="privacy-settings-panel proximity-border-glow"
        >
            <div className="privacy-settings-header">
                <h2>{currentLang === 'es' ? 'Privacidad y Gestión de Datos' : 'Privacy & Data Management'}</h2>
                <p>{currentLang === 'es' ? 'Controla tu información personal conforme a las normativas de privacidad de datos.' : 'Control your personal information in compliance with data privacy regulations.'}</p>
            </div>

            {feedback && (
                <p className={`privacy-feedback is-${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'} aria-live="polite">
                    {feedback.text}
                </p>
            )}

            <div className="privacy-settings-actions">
                <div
                    data-proximity-glow
                    data-proximity-radius="190"
                    className="privacy-action-card proximity-border-glow"
                >
                    <div className="privacy-action-info">
                        <h3>{currentLang === 'es' ? 'Exportar mis datos' : 'Export my data'}</h3>
                        <p>{currentLang === 'es' ? 'Descarga una copia de tu información personal, progreso y evaluaciones.' : 'Download a copy of your personal information, progress, and evaluations.'}</p>
                    </div>
                    <button
                        type="button"
                        className="btn-privacy btn-export"
                        onClick={handleExportData}
                        disabled={isExporting}
                    >
                        {isExporting
                            ? (currentLang === 'es' ? 'Exportando...' : 'Exporting...')
                            : (currentLang === 'es' ? 'Exportar Datos' : 'Export Data')}
                    </button>
                </div>

                <div className="privacy-action-card border-danger">
                    <div className="privacy-action-info">
                        <h3>{currentLang === 'es' ? 'Eliminar mi cuenta' : 'Delete my account'}</h3>
                        <p>{currentLang === 'es' ? 'Borra permanentemente tu cuenta y toda tu información personal de nuestros servidores.' : 'Permanently delete your account and all your personal information from our servers.'}</p>
                    </div>
                    <button
                        type="button"
                        className="btn-privacy btn-delete"
                        onClick={openDeleteModal}
                        disabled={isDeleting}
                    >
                        {isDeleting
                            ? (currentLang === 'es' ? 'Eliminando...' : 'Deleting...')
                            : (currentLang === 'es' ? 'Eliminar Cuenta' : 'Delete Account')}
                    </button>
                </div>

                <div
                    data-proximity-glow
                    data-proximity-radius="190"
                    className="privacy-action-card proximity-border-glow"
                >
                    <div className="privacy-action-info">
                        <h3>{currentLang === 'es' ? 'Ocultar perfil del directorio' : 'Hide profile from directory'}</h3>
                        <p>{currentLang === 'es' ? 'Oculta tu perfil de las listas públicas de estudiantes y directorios de la institución.' : 'Hide your profile from public student lists and institution directories.'}</p>
                    </div>
                    <div className="toggle-container">
                        <label className="switch">
                            <input
                                type="checkbox"
                                checked={isDirectoryHidden}
                                onChange={handleToggleOptOut}
                                disabled={isLoadingOptOut}
                                aria-label={currentLang === 'es' ? 'Ocultar perfil del directorio' : 'Hide profile from directory'}
                            />
                            <span className="slider round"></span>
                        </label>
                        <span className="toggle-status dark:text-slate-300">
                            {isDirectoryHidden
                                ? (currentLang === 'es' ? 'Perfil Oculto' : 'Hidden Profile')
                                : (currentLang === 'es' ? 'Perfil Visible' : 'Visible Profile')}
                        </span>
                    </div>
                </div>
            </div>

            {isDeleteModalOpen && (
                <div className="privacy-delete-modal__overlay" onClick={closeDeleteModal}>
                    <div
                        className="privacy-delete-modal__dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delete-account-modal-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3 id="delete-account-modal-title" className="privacy-delete-modal__title">
                            {currentLang === 'es' ? 'Confirmar eliminación permanente' : 'Confirm permanent deletion'}
                        </h3>
                        <p className="privacy-delete-modal__text">
                            {currentLang === 'es'
                                ? 'Esta acción eliminará tu cuenta, historial académico, intentos de simulador y datos personales de manera definitiva e irreversible.'
                                : 'This action will permanently and irreversibly erase your account, academic history, simulator attempts, and personal data.'}
                        </p>

                        <form onSubmit={handleConfirmDeleteAccount} className="privacy-delete-modal__form">
                            <label htmlFor="delete-account-ack-checkbox" className="privacy-delete-modal__check">
                                <input
                                    id="delete-account-ack-checkbox"
                                    type="checkbox"
                                    checked={deleteAckChecked}
                                    onChange={(e) => setDeleteAckChecked(e.target.checked)}
                                    disabled={isDeleting}
                                />
                                <span>
                                    {currentLang === 'es'
                                        ? 'Entiendo que perderé acceso a mi cuenta y que esta acción no se puede deshacer.'
                                        : 'I understand that I will lose access to my account and that this action cannot be undone.'}
                                </span>
                            </label>

                            <div className="privacy-delete-modal__input-group">
                                <label htmlFor="delete-account-confirm-input">
                                    {currentLang === 'es'
                                        ? `Escribe "${confirmKeyword}" para confirmar:`
                                        : `Type "${confirmKeyword}" to confirm:`}
                                </label>
                                <input
                                    id="delete-account-confirm-input"
                                    type="text"
                                    value={deleteConfirmText}
                                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                                    placeholder={confirmKeyword}
                                    autoComplete="off"
                                    disabled={isDeleting}
                                />
                            </div>

                            {deleteError && (
                                <p className="privacy-delete-modal__error" role="alert">
                                    {deleteError}
                                </p>
                            )}

                            <div className="privacy-delete-modal__actions">
                                <button
                                    type="button"
                                    className="privacy-delete-modal__cancel"
                                    onClick={closeDeleteModal}
                                    disabled={isDeleting}
                                >
                                    {currentLang === 'es' ? 'Cancelar' : 'Cancel'}
                                </button>
                                <button
                                    type="submit"
                                    className="btn-privacy btn-delete"
                                    disabled={!isDeleteConfirmed || isDeleting}
                                >
                                    {isDeleting
                                        ? (currentLang === 'es' ? 'Eliminando...' : 'Deleting...')
                                        : (currentLang === 'es' ? 'Eliminar definitivamente' : 'Delete permanently')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </section>
    );
};

export default PrivacySettings;

