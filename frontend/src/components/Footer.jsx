import React from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../context/ThemeContext';

const Footer = () => {
    const { t } = useTranslation();
    const { paletteMeta } = useTheme();

    return (
        <footer>
            <div className="footer-brand">
                <span className="footer-brand__icon-wrap">
                    <img
                        src={paletteMeta.icon}
                        alt="UniEXAMínate"
                        width="988"
                        height="716"
                        loading="lazy"
                        decoding="async"
                        className="footer-brand__icon"
                    />
                </span>
                <span className="footer-brand__name">UniEXAMínate</span>
            </div>

            <nav className="footer-links" aria-label={t('footer_nav_aria', 'Enlaces legales y de ayuda')}>
                <NavLink
                    to="/privacidad"
                    className={({ isActive }) => `footer-nav-link${isActive ? ' active' : ''}`}
                >
                    {t('footer_link_privacy', 'Aviso de Privacidad')}
                </NavLink>
                <NavLink
                    to="/terminos"
                    className={({ isActive }) => `footer-nav-link${isActive ? ' active' : ''}`}
                >
                    {t('footer_link_terms', 'Términos y Condiciones')}
                </NavLink>
                <NavLink
                    to="/Contacto_soporte"
                    className={({ isActive }) => `footer-nav-link${isActive ? ' active' : ''}`}
                >
                    {t('profile_menu_support', 'Contacto y soporte')}
                </NavLink>
                <NavLink
                    to="/Sugerencias"
                    className={({ isActive }) => `footer-nav-link${isActive ? ' active' : ''}`}
                >
                    {t('page_feedback_title', 'Sugerencias')}
                </NavLink>
            </nav>

            <p className="footer-rights">{t('footer_rights')}</p>
        </footer>
    );
};

export default Footer;
