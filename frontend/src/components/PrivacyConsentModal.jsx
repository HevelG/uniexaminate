/*
 * ARCHIVO: PrivacyConsentModal.jsx
 * ÁREA: Privacidad y Cumplimiento
 * PROPÓSITO: Mostrar un modal forzoso para que el usuario acepte los términos de privacidad y el manejo de datos.
 * RELACIÓN: Utilizado en ProtectedRoute.jsx para garantizar que todos los usuarios en áreas protegidas hayan dado su consentimiento.
 * DEPENDENCIAS: React, react-i18next, react-router-dom, CSS local.
 * EFECTOS SECUNDARIOS: Guarda el consentimiento en localStorage.
 * RIESGOS: Si localStorage es borrado, se volverá a pedir el consentimiento.
 */

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import './PrivacyConsentModal.css';

const PrivacyConsentModal = () => {
    const { t } = useTranslation();
    const [isOpen, setIsOpen] = useState(() => {
        try {
            return localStorage.getItem('privacy_consent_accepted') !== 'true';
        } catch {
            return true;
        }
    });

    const handleAccept = () => {
        try {
            localStorage.setItem('privacy_consent_accepted', 'true');
        } catch {
            // Ignorar errores de acceso a localStorage
        }
        setIsOpen(false);
    };

    if (!isOpen) return null;

    return (
        <div className="privacy-modal-overlay">
            <div
                className="privacy-modal-content"
                role="dialog"
                aria-modal="true"
                aria-labelledby="privacy-consent-modal-title"
            >
                <h2 id="privacy-consent-modal-title">
                    {t('privacy_modal_title', 'Aviso de Privacidad y Cumplimiento de Datos')}
                </h2>
                <p>
                    {t('privacy_modal_body', 'Para continuar utilizando nuestros servicios, debes aceptar nuestros términos de privacidad y el manejo de datos conforme a nuestras políticas de protección. Tus datos están seguros y puedes gestionar su privacidad desde tu cuenta.')}
                </p>
                <div className="privacy-modal-links">
                    <Link to="/privacidad" className="privacy-modal-link">
                        {t('legal_privacy_title', 'Aviso de Privacidad')}
                    </Link>
                    <span aria-hidden="true">·</span>
                    <Link to="/terminos" className="privacy-modal-link">
                        {t('legal_terms_title', 'Términos y Condiciones')}
                    </Link>
                </div>
                <div className="privacy-modal-actions">
                    <button type="button" onClick={handleAccept} className="privacy-accept-btn">
                        {t('privacy_accept_btn', 'Aceptar Términos')}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PrivacyConsentModal;
