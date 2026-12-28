import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import {
    CheckCircle2,
    ChevronDown,
    ChevronRight,
    Clock,
    Compass,
    GraduationCap,
    Target,
    TrendingUp,
} from 'lucide-react';
import GlowCard from '../components/GlowCard';
import { useTheme } from '../context/ThemeContext';

const LANDING_UNIVERSITIES = [
    {
        id: 'unam',
        label: 'UNAM',
        fullName: 'Universidad Nacional Autónoma de México',
        primaryColor: '#0E2654',
        waveBackColor: '#D4A12A',
        borderColor: '#D4A12A',
        glowRgb: '212, 161, 42',
        image: '/Images/Uni_UNAM.png?v=2',
        imgScaleX: 1.08,
        imgScaleY: 1.08,
        imgOffsetY: '10px',
    },
    {
        id: 'ipn',
        label: 'IPN',
        fullName: 'Instituto Politécnico Nacional',
        primaryColor: '#720E1D',
        waveBackColor: '#C8235A',
        borderColor: '#C8235A',
        glowRgb: '200, 35, 90',
        image: '/Images/Uni_IPN.png?v=6',
        imgScaleX: 1.12,
        imgScaleY: 1.12,
        imgOffsetY: '16px',
    },
    {
        id: 'exani2',
        label: 'EXANI-II',
        fullName: 'Evaluación CENEVAL de Admisión',
        primaryColor: '#451A73',
        waveBackColor: '#0D9488',
        borderColor: '#0D9488',
        glowRgb: '13, 148, 136',
        image: '/Images/Uni_EXANI2.png?v=9',
        imgScaleX: 1.03,
        imgScaleY: 1.2,
        imgOffsetY: '28px',
    },
];

const HERO_METRICS = [
    {
        valueKey: 'landing_metric_courses_value',
        labelKey: 'landing_metric_courses_label',
        Icon: Clock,
    },
    {
        valueKey: 'landing_metric_activities_value',
        labelKey: 'landing_metric_activities_label',
        Icon: Compass,
    },
    {
        valueKey: 'landing_metric_badges_value',
        labelKey: 'landing_metric_badges_label',
        Icon: TrendingUp,
    },
    {
        valueKey: 'landing_metric_languages_value',
        labelKey: 'landing_metric_languages_label',
        Icon: GraduationCap,
        alignLeft: true,
    },
];

const HeroRouteDiagram = () => (
    <div
        className="landing-hero__route-diagram"
        role="img"
        aria-label="Ruta de preparación UniEXAMínate: 1. Evalúate, 2. Aprende, 3. Ingresa"
    >
        <svg
            className="landing-hero__route-svg"
            viewBox="0 0 560 144"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
        >
            <defs>
                <linearGradient id="euRoutePath" x1="122" y1="90" x2="436" y2="40" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" className="route-stop-start" />
                    <stop offset="55%" className="route-stop-mid" />
                    <stop offset="100%" className="route-stop-end" />
                </linearGradient>
            </defs>

            <path
                d="M 122 90 C 166 90, 202 65, 246 65"
                stroke="url(#euRoutePath)"
                strokeWidth="2.75"
                strokeLinecap="round"
                strokeDasharray="7 10.5"
            />
            <path
                d="M 314 65 C 357 65, 393 40, 436 40"
                stroke="url(#euRoutePath)"
                strokeWidth="2.75"
                strokeLinecap="round"
                strokeDasharray="7 10.2"
            />

            <g transform="translate(88, 90)">
                <circle cx="0" cy="0" r="24" className="route-node-ring" strokeWidth="1.5" />
                <circle cx="0" cy="0" r="19" className="route-node-fill" strokeWidth="2.2" />
                <rect x="-6.5" y="-5.5" width="13" height="14" rx="2.5" className="route-icon-stroke" strokeWidth="1.7" />
                <path d="M -3 -5.5 V -7.5 H 3 V -5.5" className="route-icon-stroke" strokeWidth="1.7" strokeLinecap="round" />
                <path d="M -3.5 0.5 L -1 3 L 4 -2.5" className="route-icon-stroke" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                <text x="0" y="38" textAnchor="middle" className="route-step-title">1. Evalúate</text>
            </g>

            <g transform="translate(280, 65)">
                <circle cx="0" cy="0" r="24" className="route-node-ring" strokeWidth="1.5" />
                <circle cx="0" cy="0" r="19" className="route-node-fill" strokeWidth="2.2" />
                <path d="M -8 -5 C -4 -7, -1 -6, 0 -4 C 1 -6, 4 -7, 8 -5 V 6 C 4 4, 1 5, 0 7 C -1 5, -4 4, -8 6 Z" className="route-icon-stroke" strokeWidth="1.7" strokeLinejoin="round" />
                <line x1="0" y1="-4" x2="0" y2="7" className="route-icon-stroke" strokeWidth="1.6" />
                <text x="0" y="38" textAnchor="middle" className="route-step-title">2. Aprende</text>
            </g>

            <g transform="translate(472, 40)">
                <circle cx="0" cy="0" r="26" className="route-node-ring route-node-ring--final" strokeWidth="1.8" />
                <circle cx="0" cy="0" r="20" className="route-node-fill route-node-fill--final" strokeWidth="2.2" />
                <path d="M -9 -2 L 0 -7 L 9 -2 L 0 3 Z" className="route-icon-stroke route-icon-stroke--final" strokeWidth="1.7" strokeLinejoin="round" />
                <path d="M -5 1 V 5.5 C -2.5 7.5, 2.5 7.5, 5 5.5 V 1" className="route-icon-stroke route-icon-stroke--final" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                <line x1="9" y1="-2" x2="9" y2="4.5" className="route-icon-stroke route-icon-stroke--final" strokeWidth="1.7" strokeLinecap="round" />
                <text x="0" y="41" textAnchor="middle" className="route-step-title route-step-title--final">3. Ingresa</text>
            </g>
        </svg>
    </div>
);

/**
 * Vista previa interactiva-estilizada del entorno real de Simulador y Telaraña Psicométrica.
 * Adapta sus colores en vivo al tema de la casa universitaria seleccionada.
 */
const ProductPreviewShowcase = () => (
    <div className="landing-showcase" aria-hidden="true">
        <div className="landing-showcase__frame">
            <div className="landing-showcase__topbar">
                <div className="landing-showcase__dots">
                    <span />
                    <span />
                    <span />
                </div>
            </div>

            <div className="landing-showcase__question-card">
                <div className="landing-showcase__q-meta">
                    <span>Matemáticas · Derivadas sucesivas</span>
                    <span className="landing-showcase__timer">
                        <Clock size={12} />
                        01:48:20
                    </span>
                </div>
                <p className="landing-showcase__q-stem">
                    Calcula la primera derivada de la función <strong>f(x) = 2 sec²(x)</strong> respecto a <em>x</em>.
                </p>
                <div className="landing-showcase__options">
                    <div className="landing-showcase__opt">
                        <span>A</span>
                        <span>2 sec(x) tan(x)</span>
                    </div>
                    <div className="landing-showcase__opt is-picked">
                        <span>B</span>
                        <span>4 sec²(x) tan(x)</span>
                        <CheckCircle2 size={14} className="landing-showcase__opt-icon" />
                    </div>
                    <div className="landing-showcase__opt">
                        <span>C</span>
                        <span>4 sec(x) tan²(x)</span>
                    </div>
                </div>
            </div>
        </div>

        <div className="landing-showcase__radar-card">
            <div className="landing-showcase__radar-head">
                <span className="landing-showcase__radar-title">Diagnóstico Psicométrico</span>
            </div>
            <svg viewBox="0 0 180 155" className="landing-showcase__radar-svg">
                <polygon
                    points="90,20 148,62 126,130 54,130 32,62"
                    className="showcase-radar-grid"
                />
                <polygon
                    points="90,42 128,70 113,114 67,114 52,70"
                    className="showcase-radar-grid"
                />
                <line x1="90" y1="80" x2="90" y2="20" className="showcase-radar-axis" />
                <line x1="90" y1="80" x2="148" y2="62" className="showcase-radar-axis" />
                <line x1="90" y1="80" x2="126" y2="130" className="showcase-radar-axis" />
                <line x1="90" y1="80" x2="54" y2="130" className="showcase-radar-axis" />
                <line x1="90" y1="80" x2="32" y2="62" className="showcase-radar-axis" />
                <polygon
                    points="90,31 134,67 118,119 64,108 48,66"
                    className="showcase-radar-fill"
                />
                <circle cx="90" cy="31" r="3.4" className="showcase-radar-dot" />
                <circle cx="134" cy="67" r="3.4" className="showcase-radar-dot--accent" />
                <circle cx="118" cy="119" r="3.4" className="showcase-radar-dot" />
                <circle cx="64" cy="108" r="3.4" className="showcase-radar-dot" />
                <circle cx="48" cy="66" r="3.4" className="showcase-radar-dot--accent" />
                <text x="90" y="13" textAnchor="middle" className="showcase-radar-label">Mat.</text>
                <text x="155" y="64" textAnchor="start" className="showcase-radar-label">Fís.</text>
                <text x="131" y="144" textAnchor="middle" className="showcase-radar-label">Quím.</text>
                <text x="49" y="144" textAnchor="middle" className="showcase-radar-label">Esp.</text>
                <text x="25" y="64" textAnchor="end" className="showcase-radar-label">Hist.</text>
            </svg>
        </div>
    </div>
);

const Home = () => {
    const { t } = useTranslation();
    const location = useLocation();
    const { setActiveUniversity } = useTheme();
    const [expandedMemberId, setExpandedMemberId] = useState(null);
    const aboutSectionRef = useRef(null);
    const teamSectionRef = useRef(null);

    useEffect(() => {
        const aboutNode = aboutSectionRef.current;
        const teamNode = teamSectionRef.current;
        if ((!aboutNode && !teamNode) || typeof window === 'undefined') return undefined;

        const prefersReduced =
            typeof window.matchMedia === 'function' &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const smoothstep01 = (value) => {
            const clamped = Math.max(0, Math.min(1, value));
            return clamped * clamped * (3 - 2 * clamped);
        };

        if (prefersReduced) {
            if (aboutNode) {
                aboutNode.style.setProperty('--about-shift', '0px');
                aboutNode.style.setProperty('--about-opacity', '1');
                aboutNode.style.setProperty('--about-title-shift', '0px');
                aboutNode.style.setProperty('--about-title-opacity', '1');
            }
            if (teamNode) {
                teamNode.style.setProperty('--team-title-shift', '0px');
                teamNode.style.setProperty('--team-title-opacity', '1');
                teamNode.querySelectorAll('.landing-team-card').forEach((card) => {
                    card.style.setProperty('--team-card-shift', '0px');
                    card.style.setProperty('--team-card-opacity', '1');
                });
            }
            return undefined;
        }

        let rafId = 0;
        const prevTeamShifts = new WeakMap();

        const updateScrollEffects = () => {
            rafId = 0;
            const vh = window.innerHeight || 800;
            const vw = window.innerWidth || 1280;

            if (aboutNode) {
                const rect = aboutNode.getBoundingClientRect();
                const startY = vh * 0.84;
                const endY = vh * 0.28;
                const clamped = Math.max(0, Math.min(1, (startY - rect.top) / Math.max(1, startY - endY)));
                const eased = smoothstep01(clamped);

                const maxShift = Math.max(340, vw * 0.46);
                const shiftPx = (1 - eased) * maxShift;
                const fadeEased = smoothstep01((clamped - 0.3) / 0.7);
                const opacity = Math.pow(fadeEased, 1.25);
                const titleShiftPx = (1 - eased) * 20;
                const titleOpacity = smoothstep01((clamped - 0.15) / 0.85);

                aboutNode.style.setProperty('--about-shift', `${shiftPx.toFixed(2)}px`);
                aboutNode.style.setProperty('--about-opacity', opacity.toFixed(3));
                aboutNode.style.setProperty('--about-title-shift', `${titleShiftPx.toFixed(2)}px`);
                aboutNode.style.setProperty('--about-title-opacity', titleOpacity.toFixed(3));
            }

            if (teamNode) {
                const distToBottom = Math.max(
                    0,
                    document.documentElement.scrollHeight - (window.scrollY + vh)
                );
                const bottomBoost = distToBottom < vh * 0.22
                    ? 1 - Math.min(1, distToBottom / Math.max(1, vh * 0.22))
                    : 0;

                const titleEl = teamNode.querySelector('h2');
                if (titleEl) {
                    const prevTitleShift = prevTeamShifts.get(titleEl) || 0;
                    const naturalTitleTop = titleEl.getBoundingClientRect().top - prevTitleShift;
                    const titleStartY = vh * 0.92;
                    const titleEndY = vh * 0.56;
                    const titleRaw = (titleStartY - naturalTitleTop) / Math.max(1, titleStartY - titleEndY);
                    const titleClamped = Math.max(bottomBoost, Math.max(0, Math.min(1, titleRaw)));
                    const titleEased = smoothstep01(titleClamped);
                    const titleShiftPx = (1 - titleEased) * 44;
                    const titleOpacity = Math.pow(smoothstep01((titleClamped - 0.2) / 0.8), 1.2);

                    prevTeamShifts.set(titleEl, titleShiftPx);
                    teamNode.style.setProperty('--team-title-shift', `${titleShiftPx.toFixed(2)}px`);
                    teamNode.style.setProperty('--team-title-opacity', titleOpacity.toFixed(3));
                }

                const maxCardShift = Math.min(150, Math.max(96, vh * 0.16));
                const cardStartY = vh * 0.96;
                const cardEndY = vh * 0.6;

                teamNode.querySelectorAll('.landing-team-card').forEach((card) => {
                    const prevShift = prevTeamShifts.get(card) || 0;
                    const naturalTop = card.getBoundingClientRect().top - prevShift;
                    const raw = (cardStartY - naturalTop) / Math.max(1, cardStartY - cardEndY);
                    const clamped = Math.max(bottomBoost, Math.max(0, Math.min(1, raw)));
                    const eased = smoothstep01(clamped);
                    const shiftPx = (1 - eased) * maxCardShift;
                    const fadeEased = smoothstep01((clamped - 0.28) / 0.72);
                    const opacity = Math.pow(fadeEased, 1.25);

                    prevTeamShifts.set(card, shiftPx);
                    card.style.setProperty('--team-card-shift', `${shiftPx.toFixed(2)}px`);
                    card.style.setProperty('--team-card-opacity', opacity.toFixed(3));
                });
            }
        };

        const scheduleUpdate = () => {
            if (!rafId) {
                rafId = window.requestAnimationFrame(updateScrollEffects);
            }
        };

        updateScrollEffects();
        window.addEventListener('scroll', scheduleUpdate, { passive: true });
        window.addEventListener('resize', scheduleUpdate, { passive: true });

        return () => {
            if (rafId) {
                window.cancelAnimationFrame(rafId);
            }
            window.removeEventListener('scroll', scheduleUpdate);
            window.removeEventListener('resize', scheduleUpdate);
        };
    }, []);

    const toggleMember = (memberId) => {
        setExpandedMemberId((prev) => (prev === memberId ? null : memberId));
    };

    const handleSelectUniversityCard = (universityId, event) => {
        const originPoint =
            event && Number.isFinite(event.clientX) && Number.isFinite(event.clientY)
                ? { x: event.clientX, y: event.clientY }
                : null;
        setActiveUniversity(universityId, originPoint);
    };

    useEffect(() => {
        document.title = 'UniEXAMínate | Evalúate, Aprende e Ingresa a la Universidad';
    }, []);

    useEffect(() => {
        if (location.hash) {
            const id = location.hash.replace('#', '');
            const timer = setTimeout(() => {
                const element = document.getElementById(id);
                if (element) {
                    element.scrollIntoView({ behavior: 'smooth' });
                }
            }, 100);
            return () => clearTimeout(timer);
        }
    }, [location.hash]);

    const teamMembers = [
        {
            id: 3,
            name: t('landing_team_member3_name'),
            role: t('landing_team_member3_role'),
            bio: t('landing_team_member3_bio'),
            image: '/Images/Perfil_Kathleen.jpeg',
        },
        {
            id: 2,
            name: t('landing_team_member2_name'),
            role: t('landing_team_member2_role'),
            bio: t('landing_team_member2_bio'),
            image: '/Images/Perfil_Esteban.jpg',
        },
        {
            id: 1,
            name: t('landing_team_member1_name'),
            role: t('landing_team_member1_role'),
            bio: t('landing_team_member1_bio'),
            image: '/Images/Perfil_Adrian.png',
        },
        {
            id: 5,
            name: t('landing_team_member5_name'),
            role: t('landing_team_member5_role'),
            bio: t('landing_team_member5_bio'),
            image: '/Images/Perfil_Israel.jpeg',
        },
    ];

    return (
        <main className="landing">
            {/* PANTALLA PRINCIPAL DE BIENVENIDA Y SELECCIÓN DE UNIVERSIDAD */}
            <section className="landing-welcome" aria-labelledby="landing-welcome-heading">
                <div className="landing-welcome__header">
                    <h1 id="landing-welcome-heading" className="landing-welcome__title">
                        Entrena en Nuestro{' '}
                        <span className="landing-welcome__accent">Simulador de Exámenes</span>
                        <br className="landing-welcome__break" />{' '}
                        para tu{' '}
                        <span className="landing-welcome__accent">Admisión Universitaria</span>
                    </h1>
                </div>

                <div className="landing-welcome__cards" role="navigation" aria-label="Universidades disponibles">
                    {LANDING_UNIVERSITIES.map((uni) => (
                        <GlowCard
                            key={uni.id}
                            tagName="article"
                            data-proximity-glow
                            data-proximity-radius="260"
                            className="landing-welcome-card proximity-border-glow"
                            style={{
                                '--uni-primary': uni.primaryColor,
                                '--uni-wave-back': uni.waveBackColor,
                                '--uni-border': uni.borderColor,
                                '--proximity-glow-rgb': uni.glowRgb,
                                '--uni-img-sx': uni.imgScaleX,
                                '--uni-img-sy': uni.imgScaleY,
                                '--uni-img-y': uni.imgOffsetY,
                            }}
                        >
                            <Link
                                to={`/simulador?university=${uni.id}`}
                                onClick={(e) => handleSelectUniversityCard(uni.id, e)}
                                className="landing-welcome-card__link"
                                aria-label={`Entrar al simulador de ${uni.label}: ${uni.fullName}`}
                            >
                                <div className="landing-welcome-card__visual">
                                    <img
                                        src={uni.image}
                                        alt={uni.fullName}
                                        className="landing-welcome-card__img"
                                    />
                                </div>

                                <div className="landing-welcome-card__wave-band" aria-hidden="true">
                                    <svg
                                        className="landing-welcome-card__wave-svg"
                                        viewBox="0 0 400 48"
                                        preserveAspectRatio="none"
                                        xmlns="http://www.w3.org/2000/svg"
                                    >
                                        <path
                                            d="M 0 24 Q 105 4, 210 18 T 400 12 L 400 48 L 0 48 Z"
                                            fill="var(--uni-wave-back)"
                                        />
                                        <path
                                            d="M 0 33 Q 110 16, 215 28 T 400 22 L 400 48 L 0 48 Z"
                                            fill="var(--uni-primary)"
                                        />
                                    </svg>
                                </div>

                                <div className="landing-welcome-card__footer">
                                    <h2 className="landing-welcome-card__siglas">{uni.label}</h2>
                                    <span className="landing-welcome-card__divider" aria-hidden="true" />
                                    <p className="landing-welcome-card__fullname">{uni.fullName}</p>
                                    <span className="landing-welcome-card__arrow-pill" aria-hidden="true">
                                        <ChevronRight size={15} strokeWidth={2.8} />
                                    </span>
                                </div>
                            </Link>
                        </GlowCard>
                    ))}
                </div>
            </section>

            {/* HERO SECTION INFORMATIVO CON VISTA PREVIA REAL */}
            <section className="landing-hero" id="conocenos">
                <div
                    className="landing-hero__container proximity-border-glow"
                    data-proximity-glow
                    data-proximity-radius="320"
                >
                    <div className="landing-hero__top-split">
                        <div className="landing-hero__content">
                            <h2>{t('landing_hero_title')}</h2>
                            <p>{t('landing_hero_subtitle')}</p>
                            <HeroRouteDiagram />
                        </div>

                        <div className="landing-hero__visual-col">
                            <ProductPreviewShowcase />
                            <Link to="/precios" className="button landing-hero__visual-cta">
                                {t('landing_hero_secondary_cta')}
                            </Link>
                        </div>
                    </div>

                    <ul className="landing-hero__pillars" aria-label="Características principales de la plataforma">
                        {HERO_METRICS.map((metric) => {
                            const MetricIcon = metric.Icon;
                            return (
                                <li key={metric.valueKey} className="landing-hero__pillar-item">
                                    <div className="landing-hero__metric-head">
                                        <span className="landing-hero__metric-icon" aria-hidden="true">
                                            <MetricIcon size={17} strokeWidth={2.2} />
                                        </span>
                                        <strong>{t(metric.valueKey)}</strong>
                                    </div>
                                    <span
                                        className={`landing-hero__metric-desc${
                                            metric.alignLeft ? ' landing-hero__metric-desc--left' : ''
                                        }`}
                                    >
                                        {t(metric.labelKey)}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </section>

            {/* ABOUT US SECTION (MISION Y VISION) */}
            <section
                ref={aboutSectionRef}
                className="landing-about"
                id="who-we-are"
            >
                <h2>{t('landing_about_title')}</h2>
                <div className="landing-about__grid">
                    <GlowCard
                        data-proximity-glow
                        data-proximity-radius="250"
                        className="landing-about-card proximity-border-glow"
                    >
                        <div className="landing-about-card__head">
                            <span className="landing-about-card__icon" aria-hidden="true">
                                <Compass size={18} strokeWidth={2.2} />
                            </span>
                            <h3>{t('landing_about_mission_title')}</h3>
                        </div>
                        <p>{t('landing_about_mission_text')}</p>
                    </GlowCard>
                    <GlowCard
                        data-proximity-glow
                        data-proximity-radius="250"
                        className="landing-about-card proximity-border-glow"
                    >
                        <div className="landing-about-card__head">
                            <span className="landing-about-card__icon" aria-hidden="true">
                                <Target size={18} strokeWidth={2.2} />
                            </span>
                            <h3>{t('landing_about_vision_title')}</h3>
                        </div>
                        <p>{t('landing_about_vision_text')}</p>
                    </GlowCard>
                </div>
            </section>

            {/* TEAM SECTION */}
            <section ref={teamSectionRef} className="landing-team">
                <h2>{t('landing_team_title')}</h2>
                <div className="landing-team__container">
                    {teamMembers.map((member) => {
                        const isOpen = expandedMemberId === member.id;
                        return (
                            <GlowCard
                                key={member.id}
                                className={`landing-team-card${isOpen ? ' is-open' : ''}`}
                            >
                                <button
                                    type="button"
                                    className="landing-team-card__toggle"
                                    aria-expanded={isOpen}
                                    aria-controls={`team-member-bio-${member.id}`}
                                    onClick={() => toggleMember(member.id)}
                                >
                                    <div className="landing-team-card__image-container">
                                        <img
                                            src={member.image}
                                            alt={member.name}
                                            width="84"
                                            height="84"
                                            className="landing-team-card__image"
                                            loading="lazy"
                                            decoding="async"
                                        />
                                    </div>
                                    <div className="landing-team-card__content">
                                        <h3>{member.name}</h3>
                                        <span className="landing-team-card__role">{member.role}</span>
                                    </div>
                                    <span className="landing-team-card__indicator" aria-hidden="true">
                                        <span>
                                            {isOpen
                                                ? t('landing_team_hide_bio', 'Ocultar')
                                                : t('landing_team_show_bio', 'Ver perfil')}
                                        </span>
                                        <ChevronDown size={18} strokeWidth={2.2} className="landing-team-card__chevron" />
                                    </span>
                                </button>
                                <div
                                    id={`team-member-bio-${member.id}`}
                                    className="landing-team-card__accordion"
                                    aria-hidden={!isOpen}
                                >
                                    <div className="landing-team-card__accordion-inner">
                                        <p className="landing-team-card__bio">{member.bio}</p>
                                    </div>
                                </div>
                            </GlowCard>
                        );
                    })}
                </div>
            </section>
        </main>
    );
};

export default Home;
