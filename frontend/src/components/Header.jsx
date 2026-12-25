import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useLocation, useSearchParams } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import GenericButton from './GenericButton';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import AuthModal from './AuthModal';
import { getProfileImageUrl } from '../utils/urlUtils';

const Header = () => {
    const { t } = useTranslation();
    const { isAuthenticated, logout, user } = useAuth();
    const { theme, toggleTheme, paletteMeta, setActiveUniversity } = useTheme();
    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
    const [isProfileOpen, setIsProfileOpen] = useState(false);
    const location = useLocation();
    const [searchParams, setSearchParams] = useSearchParams();
    const avatarBtnRef = useRef(null);

    const handleCloseAuthModal = useCallback(() => {
        setIsAuthModalOpen(false);
    }, []);

    useEffect(() => {
        if (searchParams.get('login') !== 'true') return undefined;

        const timer = window.setTimeout(() => {
            if (!isAuthenticated) {
                setIsAuthModalOpen(true);
            }
            const nextParams = new URLSearchParams(searchParams);
            nextParams.delete('login');
            setSearchParams(nextParams, { replace: true });
        }, 0);

        return () => window.clearTimeout(timer);
    }, [searchParams, setSearchParams, isAuthenticated]);

    useEffect(() => {
        if (!isProfileOpen) return undefined;

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setIsProfileOpen(false);
                avatarBtnRef.current?.focus();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isProfileOpen]);

    const isDashboardActive = location.pathname.startsWith('/dashboard');
    const hasVipAccess = Boolean(
        user &&
            (user.is_superuser ||
                user.is_staff ||
                user.role === 'mentor' ||
                user.role === 'dev' ||
                user.is_professor)
    );
    const needsProfileAttention = Boolean(
        user && (!(user.phone || user.phone_number) || !user.personal_email)
    );
    const themeLabel =
        theme === 'dark'
            ? t('theme_switch_to_light', 'Cambiar a modo claro')
            : t('theme_switch_to_dark', 'Cambiar a modo oscuro');

    return (
        <header>
            <div className="logo-container">
                <Link
                    to="/"
                    aria-label={t('nav_home_aria', 'UniEXAMínate - Inicio')}
                    className="brand-logo-link"
                    onClick={(e) => {
                        setActiveUniversity('base', { x: e.clientX, y: e.clientY });
                        if (location.pathname === '/') {
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                        }
                    }}
                >
                    <img
                        src={
                            theme === 'dark'
                                ? paletteMeta.logoDark
                                : paletteMeta.logoLight
                        }
                        alt="UniEXAMínate"
                        width="2234"
                        height="515"
                    />
                </Link>
            </div>
            <nav className="header-nav" aria-label={t('nav_main_aria', 'Navegación principal')}>
                <ul>
                    <li className={location.pathname === '/' ? 'active' : ''}>
                        <NavLink
                            to="/"
                            end
                            className={({ isActive }) =>
                                `header-nav-link${isActive || location.pathname === '/' ? ' active' : ''}`
                            }
                            onClick={(e) => {
                                setActiveUniversity('base', { x: e.clientX, y: e.clientY });
                                if (location.pathname === '/') {
                                    e.preventDefault();
                                    window.scrollTo({ top: 0, behavior: 'smooth' });
                                }
                            }}
                        >
                            {t('nav_home')}
                        </NavLink>
                    </li>
                    <li>
                        <NavLink
                            to="/simulador"
                            className={({ isActive }) =>
                                `header-nav-link${isActive ? ' active' : ''}`
                            }
                        >
                            {t('nav_propedeutico')}
                        </NavLink>
                    </li>
                    <li className={isDashboardActive ? 'active' : ''}>
                        <NavLink
                            to="/dashboard"
                            className={({ isActive }) =>
                                `header-nav-link${isActive || isDashboardActive ? ' active' : ''}`
                            }
                        >
                            {t('nav_dashboard')}
                        </NavLink>
                    </li>
                    <li>
                        <NavLink
                            to="/precios"
                            className={({ isActive }) =>
                                `header-nav-link${isActive ? ' active' : ''}`
                            }
                        >
                            {t('nav_pricing')}
                        </NavLink>
                    </li>
                </ul>
            </nav>
            <div className="controls">
                <button
                    type="button"
                    className="theme-toggle-btn"
                    onClick={toggleTheme}
                    aria-label={themeLabel}
                    aria-pressed={theme === 'dark'}
                    title={themeLabel}
                >
                    {theme === 'dark' ? (
                        <Sun size={18} aria-hidden="true" />
                    ) : (
                        <Moon size={18} aria-hidden="true" />
                    )}
                </button>
                <div id="auth-controls">
                    {!isAuthenticated ? (
                        <GenericButton
                            label={t('btn_login')}
                            id="login-trigger"
                            onClick={() => setIsAuthModalOpen(true)}
                        />
                    ) : (
                        <div className="profile-menu-container">
                            <button
                                ref={avatarBtnRef}
                                type="button"
                                className={`profile-avatar ${needsProfileAttention ? 'needs-attention' : ''}`}
                                id="profile-avatar"
                                onClick={() => setIsProfileOpen((prev) => !prev)}
                                aria-expanded={isProfileOpen}
                                aria-haspopup="menu"
                                aria-controls="profile-drawer-panel"
                                aria-label={t('profile_menu_open', 'Abrir menú de perfil')}
                                title={t('profile_menu_open', 'Abrir menú de perfil')}
                            >
                                <img
                                    src={getProfileImageUrl(user?.profile_image, user?.full_name)}
                                    alt={user?.full_name || t('profile_avatar_alt', 'Foto de perfil')}
                                    width="46"
                                    height="46"
                                    decoding="async"
                                />
                            </button>

                            <div
                                className={`profile-drawer ${isProfileOpen ? 'is-open' : ''}`}
                                aria-hidden={!isProfileOpen}
                            >
                                <div
                                    className="profile-drawer__overlay"
                                    onClick={() => setIsProfileOpen(false)}
                                />
                                <aside
                                    id="profile-drawer-panel"
                                    className="profile-drawer__panel"
                                    aria-label={t('profile_menu_panel_aria', 'Menú de perfil')}
                                >
                                    <div className="profile-drawer__header">
                                        <img
                                            src={getProfileImageUrl(user?.profile_image, user?.full_name)}
                                            alt=""
                                            width="90"
                                            height="90"
                                            loading="lazy"
                                            decoding="async"
                                            className="profile-drawer__avatar"
                                        />
                                        <div className="profile-drawer__info">
                                            <div className="profile-drawer__name">
                                                {user?.full_name || user?.email || ''}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="profile-drawer__divider" />

                                    <nav
                                        className="profile-drawer__menu"
                                        aria-label={t('profile_menu_account_nav_aria', 'Cuenta y paneles')}
                                    >
                                        <Link
                                            to="/cuenta"
                                            data-proximity-glow
                                            data-proximity-radius="140"
                                            className={`profile-drawer__item proximity-border-glow ${needsProfileAttention ? 'needs-attention' : ''}`}
                                            onClick={() => setIsProfileOpen(false)}
                                        >
                                            <span className="profile-drawer__icon" aria-hidden="true">
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
                                            </span>
                                            <span className="profile-drawer__text">{t('profile_menu_account', 'Mi Cuenta')}</span>
                                        </Link>
                                        <Link
                                            to="/dashboard_student"
                                            data-proximity-glow
                                            data-proximity-radius="140"
                                            className="profile-drawer__item proximity-border-glow"
                                            onClick={() => setIsProfileOpen(false)}
                                        >
                                            <span className="profile-drawer__icon" aria-hidden="true">
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18"></path><path d="m19 9-5 5-4-4-3 3"></path></svg>
                                            </span>
                                            <span className="profile-drawer__text">
                                                {t('profile_menu_student_dashboard', 'Dashboard Estudiante')}
                                            </span>
                                        </Link>
                                        {hasVipAccess && (
                                            <Link
                                                to="/dashboard_teacher"
                                                data-proximity-glow
                                                data-proximity-radius="140"
                                                className="profile-drawer__item proximity-border-glow"
                                                onClick={() => setIsProfileOpen(false)}
                                            >
                                                <span className="profile-drawer__icon" aria-hidden="true">
                                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
                                                </span>
                                                <span className="profile-drawer__text">
                                                    {t('profile_menu_teacher_dashboard', 'Panel Docente')}
                                                </span>
                                            </Link>
                                        )}
                                        <button
                                            type="button"
                                            data-proximity-glow
                                            data-proximity-radius="140"
                                            className="profile-drawer__item profile-drawer__item--logout proximity-border-glow"
                                            onClick={() => {
                                                logout();
                                                setIsProfileOpen(false);
                                            }}
                                        >
                                            <span className="profile-drawer__icon" aria-hidden="true">
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
                                            </span>
                                            <span className="profile-drawer__text">{t('profile_menu_logout', 'Cerrar sesión')}</span>
                                        </button>
                                    </nav>

                                    <div className="profile-drawer__divider" />

                                    <nav
                                        className="profile-drawer__menu"
                                        aria-label={t('profile_menu_preferences_nav_aria', 'Pagos y apariencia')}
                                    >
                                        <Link
                                            to="/historial-pagos"
                                            data-proximity-glow
                                            data-proximity-radius="140"
                                            className="profile-drawer__item proximity-border-glow"
                                            onClick={() => setIsProfileOpen(false)}
                                        >
                                            <span className="profile-drawer__icon" aria-hidden="true">
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"></rect><line x1="1" y1="10" x2="23" y2="10"></line></svg>
                                            </span>
                                            <span className="profile-drawer__text">{t('profile_menu_payments', 'Historial de pagos')}</span>
                                        </Link>
                                        <label
                                            data-proximity-glow
                                            data-proximity-radius="140"
                                            className="profile-drawer__item profile-drawer__item--toggle proximity-border-glow"
                                        >
                                            <span className="profile-drawer__icon" aria-hidden="true">
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
                                            </span>
                                            <span className="profile-drawer__text">{t('profile_menu_appearance', 'Aspecto')}</span>
                                            <div className="profile-switch">
                                                <input
                                                    type="checkbox"
                                                    className="profile-switch__input"
                                                    checked={theme === 'dark'}
                                                    onChange={toggleTheme}
                                                    aria-label={t('profile_menu_appearance', 'Aspecto')}
                                                />
                                                <span className="profile-switch__track"></span>
                                            </div>
                                        </label>
                                    </nav>

                                    <div className="profile-drawer__divider" />

                                    <nav
                                        className="profile-drawer__menu"
                                        aria-label={t('profile_menu_support_nav_aria', 'Soporte y sugerencias')}
                                    >
                                        <Link
                                            to="/Contacto_soporte"
                                            data-proximity-glow
                                            data-proximity-radius="140"
                                            className="profile-drawer__item proximity-border-glow"
                                            onClick={() => setIsProfileOpen(false)}
                                        >
                                            <span className="profile-drawer__icon" aria-hidden="true">
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><circle cx="12" cy="12" r="4"></circle><line x1="4.93" y1="4.93" x2="9.17" y2="9.17"></line><line x1="14.83" y1="14.83" x2="19.07" y2="19.07"></line><line x1="14.83" y1="9.17" x2="19.07" y2="4.93"></line><line x1="4.93" y1="19.07" x2="9.17" y2="14.83"></line></svg>
                                            </span>
                                            <span className="profile-drawer__text">{t('profile_menu_support', 'Contacto y soporte')}</span>
                                        </Link>
                                        <Link
                                            to="/Sugerencias"
                                            data-proximity-glow
                                            data-proximity-radius="140"
                                            className="profile-drawer__item proximity-border-glow"
                                            onClick={() => setIsProfileOpen(false)}
                                        >
                                            <span className="profile-drawer__icon" aria-hidden="true">
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                                            </span>
                                            <span className="profile-drawer__text">{t('page_feedback_title')}</span>
                                        </Link>
                                    </nav>
                                </aside>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            <AuthModal
                isOpen={isAuthModalOpen}
                onClose={handleCloseAuthModal}
            />
        </header>
    );
};

export default Header;
