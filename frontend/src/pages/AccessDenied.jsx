import React, { useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Clock, Lock, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const AccessDenied = () => {
    const { t } = useTranslation();
    const { isAuthenticated } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const params = new URLSearchParams(location.search);

    const view = params.get('view') || 'default';
    const label = params.get('label') || '';
    const reason = params.get('reason') || '';
    const origin = params.get('origin') || '';

    // Determine scope (simulador, dashboard-student, dashboard-teacher, or default)
    let scope = 'default';
    if (view === 'simulador') scope = 'simulador';
    else if (view === 'dashboard-student') scope = 'dashboard_student';
    else if (view === 'dashboard-teacher') scope = 'dashboard_teacher';

    const isConstruction = reason === 'construction';
    const isPremium = isAuthenticated && reason === 'premium';
    // If user is NOT authenticated, always show the "Inicia sesión" variant.
    // If user IS authenticated, show the "Solicita acceso" variant (unless construction or premium).
    const isRequestAccess = isAuthenticated && !isConstruction && !isPremium;
    const isLoginRequiredView = !isConstruction && !isPremium && !isRequestAccess;

    // Set document title
    useEffect(() => {
        const resourceName =
            scope === 'simulador'
                ? 'Simulador'
                : scope === 'dashboard_student' || scope === 'dashboard_teacher'
                  ? 'Dashboard'
                  : (label ? t(label) : '') || t(`access_denied_badge_${scope}`, 'Acceso restringido');
        document.title = `${resourceName} - ${t('access_denied_document_suffix')}`;
    }, [label, scope, t]);

    const storeOriginForRedirect = () => {
        if (!origin) return;
        try {
            window.sessionStorage.setItem('eu:post-login-redirect', origin);
        } catch (err) {
            console.error('Storage error:', err);
        }
    };

    // Handle Auth/Login click
    const handleLoginClick = (e) => {
        if (isLoginRequiredView) {
            e.preventDefault();
            storeOriginForRedirect();
            const trigger = document.getElementById('login-trigger');
            if (trigger) {
                trigger.click();
            } else {
                navigate('/register');
            }
        }
    };

    // Build dynamic texts
    const badgeText = isConstruction
        ? 'Próximamente disponible'
        : isPremium
          ? 'Plan de acceso requerido'
          : isRequestAccess
            ? scope === 'dashboard_teacher'
                ? t('access_denied_badge_dashboard_teacher')
                : t('access_denied_request_access_badge')
            : scope === 'simulador'
              ? 'Simulador'
              : scope === 'dashboard_student' || scope === 'dashboard_teacher'
                ? 'Dashboard'
                : (label ? t(label) : '') || t('access_denied_badge_default');

    const titleText = isConstruction
        ? 'Contenido en preparación'
        : isPremium
          ? 'Activa tu plan de acceso'
          : isRequestAccess
            ? t('access_denied_request_access_title')
            : t('access_denied_title_default', 'Inicia sesión para acceder a esta página');

    const descriptionKey = isRequestAccess
        ? `access_denied_request_access_description_${scope}`
        : `access_denied_description_${scope}`;

    const description = isConstruction
        ? label
            ? `El módulo "${t(label)}" se encuentra en preparación. Muy pronto podrás utilizarlo en la plataforma.`
            : 'Este módulo se encuentra en preparación. Muy pronto podrás utilizarlo en la plataforma.'
        : isPremium
          ? 'Este contenido forma parte de un plan de acceso de UniEXAMínate. Elige tu plan universitario para desbloquear simuladores, diagnósticos y guías.'
          : isRequestAccess
            ? t(descriptionKey, {
                  resource: t(label),
                  defaultValue: t('access_denied_request_access_description_default', {
                      resource: t(label),
                  }),
              })
            : '';

    const primaryLabel = isConstruction
        ? 'Ir al Simulador'
        : isPremium
          ? 'Ver Planes de Acceso'
          : isRequestAccess
            ? t('access_denied_request_access_primary_label')
            : t('access_denied_primary_label');

    const primaryHref = isConstruction
        ? '/simulador'
        : isPremium
          ? '/precios'
          : isRequestAccess
            ? '/Contacto_soporte'
            : '/register';

    const StatusIcon = isConstruction ? Clock : isPremium ? Lock : ShieldAlert;

    const badgeToneClasses = isConstruction
        ? '!bg-amber-100 !text-amber-900 !border !border-amber-300 dark:!bg-amber-500/15 dark:!text-amber-300 dark:!border-amber-500/35'
        : isPremium
          ? '!bg-[var(--sph-pill-bg)] !text-[var(--sph-primary)] !border !border-[var(--sph-pill-border)]'
          : '!bg-rose-100 !text-rose-800 !border !border-rose-300 dark:!bg-rose-500/20 dark:!text-rose-300 dark:!border-rose-500/35';

    const iconToneClasses = isConstruction
        ? 'bg-amber-100 border border-amber-300 text-amber-800 dark:bg-amber-500/15 dark:border-amber-500/30 dark:text-amber-300'
        : isPremium
          ? 'bg-[var(--sph-pill-bg)] border border-[var(--sph-pill-border)] text-[var(--sph-primary)]'
          : 'bg-rose-100 border border-rose-300 text-rose-700 dark:bg-rose-500/15 dark:border-rose-500/30 dark:text-rose-300';

    return (
        <div className="access-denied-page !bg-none !bg-[#EAEBEB] dark:!bg-[#0e1116]">
            <section className="access-denied-card !bg-[#F8F8F8] dark:!bg-[#161b22] !border !border-black/15 dark:!border-white/15">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${iconToneClasses}`}>
                    <StatusIcon className="w-6 h-6" aria-hidden="true" />
                </div>

                <span className={`access-denied-badge ${badgeToneClasses}`}>
                    {badgeText}
                </span>
                <h1 className="access-denied-title !text-neutral-900 dark:!text-white">{titleText}</h1>

                {description && (
                    <p className="access-denied-description !text-neutral-600 dark:!text-neutral-300">
                        {description}
                    </p>
                )}

                <div className="access-denied-actions">
                    <div className="access-denied-actions__row">
                        <Link
                            to={primaryHref}
                            className="button button--primary"
                            onClick={handleLoginClick}
                        >
                            {primaryLabel}
                        </Link>

                        {isLoginRequiredView ? (
                            <Link
                                to="/register"
                                onClick={storeOriginForRedirect}
                                className="button button--primary"
                            >
                                Registrar Usuario
                            </Link>
                        ) : (
                            <Link
                                to="/"
                                className="button button--ghost !border-black/15 !text-neutral-800 hover:!bg-neutral-200/70 dark:!border-white/20 dark:!text-neutral-100 dark:hover:!bg-white/10"
                            >
                                {t('access_denied_secondary_label')}
                            </Link>
                        )}
                    </div>

                    {isLoginRequiredView && (
                        <div className="access-denied-actions__bottom">
                            <Link
                                to="/"
                                className="button button--ghost !border-black/15 !text-neutral-800 hover:!bg-neutral-200/70 dark:!border-white/20 dark:!text-neutral-100 dark:hover:!bg-white/10"
                            >
                                {t('access_denied_secondary_label')}
                            </Link>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
};

export default AccessDenied;
