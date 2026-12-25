import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, BookOpen, Compass, CreditCard, Info } from 'lucide-react';

const NotFound = () => {
    const { t } = useTranslation();

    useEffect(() => {
        document.title = `${t('not_found_document_title', 'Página no encontrada (404)')} | UniEXAMínate`;
    }, [t]);

    return (
        <main className="not-found-page">
            <section className="not-found-card" aria-labelledby="not-found-title">
                <span className="not-found-card__accent" aria-hidden="true" />
                <span className="not-found-badge">
                    <Compass size={16} aria-hidden="true" />
                    <span>404 · {t('not_found_badge', 'Ruta no encontrada')}</span>
                </span>

                <h1 id="not-found-title" className="not-found-title">
                    {t('not_found_title', 'No encontramos la página que buscas')}
                </h1>

                <p className="not-found-description">
                    {t(
                        'not_found_description',
                        'La dirección ingresada no existe o cambió de ubicación. Puedes volver al inicio o continuar hacia nuestras secciones principales.'
                    )}
                </p>

                <div className="not-found-actions">
                    <Link to="/" className="button">
                        <span>{t('not_found_cta_home', 'Volver al inicio')}</span>
                        <ArrowRight size={17} aria-hidden="true" />
                    </Link>
                    <Link to="/simulador" className="button button--ghost">
                        <BookOpen size={17} aria-hidden="true" />
                        <span>{t('not_found_cta_simulator', 'Explorar simulador')}</span>
                    </Link>
                </div>

                <nav
                    className="not-found-links"
                    aria-label={t('not_found_links_aria', 'Accesos útiles')}
                >
                    <Link to="/precios" className="not-found-link-pill">
                        <CreditCard size={16} aria-hidden="true" />
                        <span>{t('not_found_cta_pricing', 'Ver planes e inscripción')}</span>
                    </Link>
                    <Link to="/Contacto_soporte" className="not-found-link-pill">
                        <Info size={16} aria-hidden="true" />
                        <span>{t('not_found_cta_support', 'Contacto y soporte')}</span>
                    </Link>
                </nav>
            </section>
        </main>
    );
};

export default NotFound;
