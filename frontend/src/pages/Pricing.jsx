import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
    ArrowLeft,
    ArrowRight,
    Building2,
    Check,
    CheckCircle2,
    ChevronDown,
    CreditCard,
    Download,
    Store,
} from 'lucide-react';
import GlowCard from '../components/GlowCard';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { getSimuladorPalette } from '../utils/simuladorPalette';
import {
    computeMxnBreakdown,
    downloadReceiptText,
    extractApiErrorMessage,
    formatCardCvc,
    formatCardExpiry,
    formatCardNumber,
    formatDateTimeMx,
    getCardExpiryError,
    MAX_ACTIVE_ROUTES,
    PLAN_PRICE_MAP,
    submitSandboxCheckout,
    validateCardInputs,
} from '../services/paymentService';

const IS_SANDBOX_ENV = import.meta.env.VITE_PAYMENTS_SANDBOX !== 'false';

const PRICING_FAQS = [
    {
        q: '¿Qué incluye un plan de acceso y cómo lo activo?',
        a: 'Cada plan activa 1 plan de acceso (1 Universidad + 1 Área en UNAM/IPN o Perfil en EXANI-II) con todas las herramientas. Después de pagar entras al Simulador para elegir qué Universidad y Área estudiar. Si presentas en más de una convocatoria, a partir de tu segundo plan de acceso obtienes 30% de descuento fijo (hasta 11 en total), sujeto a compatibilidad con la duración de tu plan vigente.',
    },
    {
        q: '¿En qué cambia la estructura entre UNAM, IPN y EXANI-II?',
        a: 'Todos los planes de acceso incluyen diagnóstico inicial de 40 reactivos y práctica por asignatura. En el Simulador completo, UNAM evalúa 120 reactivos según Área (I–IV); IPN entrena con simuladores de 120 reactivos por rama y proyecta tu puntaje en el Dashboard a la escala oficial de 140; EXANI-II combina 90 reactivos fijos del Tronco Transversal con 48 de módulos disciplinares a elegir (138 reactivos) y la opción de sumar 30 de Inglés diagnóstico.',
    },
    {
        q: '¿Cómo funciona el cambio gratuito de Área cada 30 días?',
        a: 'Dentro de la misma universidad (por ejemplo, pasar de UNAM Área I a Área II), cada plan de acceso vigente te permite 1 cambio gratuito cada 30 días desde Historial de pagos conservando tus días restantes. Tus intentos anteriores se conservan en el historial general de tu cuenta, mientras que el avance de la nueva Área refleja las asignaturas del nuevo examen.',
    },
    {
        q: '¿Qué pasa si necesito cambiar de Universidad?',
        a: 'Desde Historial de pagos puedes reemplazar la universidad y área de un plan de acceso vigente mediante un pago único de $29 MXN (IVA incluido), manteniendo exactamente los días restantes de vigencia. Si prefieres mantener ambas universidades activas al mismo tiempo, puedes sumar un plan de acceso adicional con 30% de descuento.',
    },
    {
        q: '¿Los planes tienen renovación o cobros automáticos?',
        a: 'No. Ningún plan genera cargos recurrentes ni plazos forzosos: cada pago cubre 30, 180 o 365 días continuos mediante Tarjeta, SPEI u OXXO, y al finalizar el periodo tú decides si deseas volver a activar tu acceso.',
    },
];

const Pricing = () => {
    const { t } = useTranslation();
    const { isAuthenticated, isLoading: authLoading, user, updateUser, refreshUser } = useAuth();
    const { theme, palette } = useTheme();
    const isDark = theme === 'dark';
    const ui = useMemo(() => getSimuladorPalette(isDark), [isDark]);
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();

    const [activePlanKey, setActivePlanKey] = useState('semestral-249');
    const [selectedPlan, setSelectedPlan] = useState(null);
    const [modalStep, setModalStep] = useState('route'); // 'route' | 'payment'
    const [checkoutMode, setCheckoutMode] = useState('initial'); // 'initial' | 'addon'
    const [routeQuantity, setRouteQuantity] = useState(1);

    const [paymentMethod, setPaymentMethod] = useState('card');
    const [cardHolder, setCardHolder] = useState('');
    const [cardNumber, setCardNumber] = useState('');
    const [cardExpiry, setCardExpiry] = useState('');
    const [cardCvc, setCardCvc] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [checkoutError, setCheckoutError] = useState('');
    const [completedTx, setCompletedTx] = useState(null);

    const unlockedRoutes = useMemo(() => user?.unlocked_routes || [], [user]);
    const pendingRouteSlots = useMemo(() => user?.pending_route_slots || [], [user]);
    const allEntitledSlots = useMemo(
        () => [...unlockedRoutes, ...pendingRouteSlots],
        [unlockedRoutes, pendingRouteSlots]
    );
    const hasActiveEntitlement = allEntitledSlots.length > 0;
    const remainingRouteCapacity = Math.max(0, MAX_ACTIVE_ROUTES - allEntitledSlots.length);
    const activePrimary = useMemo(
        () => allEntitledSlots.find((r) => r.is_primary) || allEntitledSlots[0] || null,
        [allEntitledSlots]
    );
    const activePrimaryPlanMeta = activePrimary ? PLAN_PRICE_MAP[activePrimary.plan_code] || PLAN_PRICE_MAP['mensual-49'] : null;
    const activePrimaryPlanDays = activePrimaryPlanMeta?.days || 30;
    const activePrimaryRemainingDays = activePrimary?.days_remaining || 0;

    const appliedParamsRef = useRef('');
    const preferInitialModeRef = useRef(false);

    useEffect(() => {
        document.title = 'Planes de Acceso | UniEXAMínate';
    }, []);

    const sharedIncludes = [1, 2, 3, 4, 5, 6].map((n) => t(`pricing_shared_include${n}`));

    const plans = useMemo(
        () => [
            {
                key: 'mensual-49',
                shortName: 'Plan de acceso Mensual',
                name: t('pricing_monthly_name'),
                price: t('pricing_monthly_price'),
                regularPrice: null,
                shortMeta: '30 días · Pago único',
                savingsNote: '',
            },
            {
                key: 'semestral-249',
                recommended: true,
                shortName: 'Plan de acceso Semestral',
                name: t('pricing_single_name'),
                price: t('pricing_single_price'),
                regularPrice: t('pricing_single_regular_price'),
                shortMeta: '6 meses · $41.50 MXN/mes',
                savingsNote: 'Ahorras 15%',
            },
            {
                key: 'anual-469',
                shortName: 'Plan de acceso Anual',
                name: t('pricing_annual_name'),
                price: t('pricing_annual_price'),
                regularPrice: t('pricing_annual_regular_price'),
                shortMeta: '12 meses · $39.08 MXN/mes',
                savingsNote: 'Ahorras 20%',
            },
        ],
        [t]
    );

    const activePlan = useMemo(
        () => plans.find((p) => p.key === activePlanKey) || plans[1],
        [plans, activePlanKey]
    );

    const isPlanAddonCompatible = useCallback(
        (planKey) => {
            if (!hasActiveEntitlement || !activePrimary || remainingRouteCapacity <= 0) return false;
            const meta = PLAN_PRICE_MAP[planKey] || PLAN_PRICE_MAP['mensual-49'];
            if (meta.days > activePrimaryPlanDays) return false;
            if (meta.days > 30 && activePrimaryRemainingDays < 30) return false;
            return true;
        },
        [hasActiveEntitlement, activePrimary, remainingRouteCapacity, activePrimaryPlanDays, activePrimaryRemainingDays]
    );

    useEffect(() => {
        if (completedTx || authLoading) return undefined;
        const paramMode = searchParams.get('mode');
        const paramUni = searchParams.get('university');
        const paramArea = searchParams.get('area');
        if (!paramUni && !paramArea && !paramMode) return undefined;

        const signature = `${paramMode || ''}:${hasActiveEntitlement}:${remainingRouteCapacity}`;
        if (appliedParamsRef.current === signature) return undefined;
        appliedParamsRef.current = signature;
        let cancelled = false;

        Promise.resolve().then(() => {
            if (cancelled) return;
            if (paramMode === 'addon' && isAuthenticated && hasActiveEntitlement) {
                const compatiblePlan =
                    plans.find((p) => p.key === activePrimary?.plan_code && isPlanAddonCompatible(p.key)) || plans[0];
                const addonAllowed = isPlanAddonCompatible(compatiblePlan.key);
                setCheckoutMode(addonAllowed ? 'addon' : 'initial');
                setRouteQuantity(1);
                setModalStep('route');
                setPaymentMethod('card');
                setCardHolder(user?.full_name || '');
                setCardNumber('4242 4242 4242 4242');
                setCardExpiry('12/28');
                setCardCvc('424');
                setCheckoutError(
                    remainingRouteCapacity <= 0
                        ? `Ya alcanzaste el límite máximo de ${MAX_ACTIVE_ROUTES} planes de acceso activos simultáneos.`
                        : ''
                );
                setActivePlanKey(compatiblePlan.key);
                setSelectedPlan(compatiblePlan);
            } else if (paramMode === 'renew') {
                preferInitialModeRef.current = true;
            }

            const nextParams = new URLSearchParams(searchParams);
            nextParams.delete('mode');
            nextParams.delete('university');
            nextParams.delete('area');
            setSearchParams(nextParams, { replace: true });
        });

        return () => {
            cancelled = true;
        };
    }, [
        searchParams,
        setSearchParams,
        authLoading,
        isAuthenticated,
        hasActiveEntitlement,
        remainingRouteCapacity,
        completedTx,
        plans,
        activePrimary,
        isPlanAddonCompatible,
        user,
    ]);

    useEffect(() => {
        if (!selectedPlan) return undefined;
        const onKeyDown = (event) => {
            if (event.key === 'Escape' && !submitting) {
                setSelectedPlan(null);
                setModalStep('route');
                setCompletedTx(null);
                setCheckoutError('');
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [selectedPlan, submitting]);

    const handleOpenCheckout = (plan) => {
        if (!isAuthenticated) {
            const params = new URLSearchParams({
                view: 'default',
                label: 'Inscripción',
                origin: '/precios',
            });
            navigate(`/acceso-restringido?${params.toString()}`);
            return;
        }
        const forceInitial = preferInitialModeRef.current;
        preferInitialModeRef.current = false;
        const canDefaultAddon = !forceInitial && isPlanAddonCompatible(plan.key);

        setSelectedPlan(plan);
        setModalStep('route');
        setCheckoutMode(canDefaultAddon ? 'addon' : 'initial');
        setRouteQuantity(1);
        setPaymentMethod('card');
        setCheckoutError('');
        setCompletedTx(null);
        setCardHolder(user?.full_name || '');
        setCardNumber('4242 4242 4242 4242');
        setCardExpiry('12/28');
        setCardCvc('424');
    };

    const handleCloseCheckout = () => {
        if (submitting) return;
        setSelectedPlan(null);
        setModalStep('route');
        setCompletedTx(null);
        setCheckoutError('');
    };

    const planNumbers = useMemo(() => {
        if (!selectedPlan) return { subtotal: 0, tax: 0, total: 0, baseTotal: 0, addonUnit: 0 };
        const meta = PLAN_PRICE_MAP[selectedPlan.key] || PLAN_PRICE_MAP['mensual-49'];
        const qty = Math.max(1, Number(routeQuantity) || 1);
        const grandTotal =
            checkoutMode === 'initial'
                ? meta.total + Math.max(0, qty - 1) * meta.addonTotal
                : qty * meta.addonTotal;
        return {
            ...computeMxnBreakdown(grandTotal),
            baseTotal: meta.total,
            addonUnit: meta.addonTotal,
        };
    }, [selectedPlan, checkoutMode, routeQuantity]);

    const handleProceedToPayment = () => {
        setCheckoutError('');
        if (remainingRouteCapacity <= 0) {
            setCheckoutError(
                `Ya alcanzaste el límite máximo de ${MAX_ACTIVE_ROUTES} planes de acceso activos simultáneos. Administra o cambia uno desde tu Historial.`
            );
            return;
        }
        if (routeQuantity > remainingRouteCapacity) {
            setCheckoutError(
                `Solo puedes agregar hasta ${remainingRouteCapacity} plan(es) de acceso adicional(es) para respetar el tope de ${MAX_ACTIVE_ROUTES} simultáneos.`
            );
            return;
        }
        setModalStep('payment');
    };

    const handleConfirmSandboxPayment = async (e) => {
        e.preventDefault();
        if (!selectedPlan || submitting) return;
        setCheckoutError('');

        let payload = {
            plan_code: selectedPlan.key,
            checkout_mode: checkoutMode,
            route_quantity: routeQuantity,
            payment_method: paymentMethod,
        };

        if (paymentMethod === 'card') {
            const cardCheck = validateCardInputs({
                cardHolder,
                cardNumber,
                cardExpiry,
                cardCvc,
            });
            if (cardCheck.error) {
                setCheckoutError(cardCheck.error);
                return;
            }
            payload = {
                ...payload,
                card_holder: cardCheck.card_holder,
                card_last4: cardCheck.card_last4,
                card_brand: cardCheck.card_brand,
            };
        }

        setSubmitting(true);
        try {
            const data = await submitSandboxCheckout(payload);
            setCompletedTx(data.transaction);
            if (data.user) {
                updateUser(data.user);
            } else {
                await refreshUser();
            }
        } catch (err) {
            console.error('Checkout error:', err);
            setCheckoutError(extractApiErrorMessage(err, 'No se pudo completar el pago. Intenta nuevamente.'));
        } finally {
            setSubmitting(false);
        }
    };

    const showSandboxNotice = completedTx ? Boolean(completedTx.is_sandbox) : IS_SANDBOX_ENV;
    const cardExpiryHint = useMemo(() => (cardExpiry.length === 5 ? getCardExpiryError(cardExpiry) : ''), [cardExpiry]);
    const maxSelectableQuantity = Math.max(1, remainingRouteCapacity || 1);
    const selectedPlanAddonCompatible = selectedPlan ? isPlanAddonCompatible(selectedPlan.key) : false;

    return (
        <main className="pricing-page" style={ui.pageVars} data-palette={palette} data-theme={theme}>
            <GlowCard
                data-proximity-glow
                data-proximity-radius="340"
                className="pricing-showcase proximity-border-glow"
                style={{ '--sph-divider': ui.cardBorder }}
            >
                <div className="pricing-showcase__grid">
                    {/* Columna Izquierda: Beneficios Generales */}
                    <div className="pricing-showcase__info">
                        <h1>{t('pricing_hero_title')}</h1>
                        <p className="pricing-showcase__subtitle">{t('pricing_hero_subtitle')}</p>

                        <ul className="pricing-showcase__includes">
                            {sharedIncludes.map((item, idx) => (
                                <li key={idx}>
                                    <Check size={16} className="pricing-hero__check" />
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Columna Derecha: Selector de Modalidades + CTA Único */}
                    <div className="pricing-showcase__selector">
                        <div className="pricing-option-list" role="radiogroup" aria-label="Opciones de plan disponibles">
                            {plans.map((plan) => {
                                const isSelected = activePlan.key === plan.key;
                                return (
                                    <button
                                        key={plan.key}
                                        type="button"
                                        role="radio"
                                        aria-checked={isSelected}
                                        onClick={() => setActivePlanKey(plan.key)}
                                        className={`pricing-option-card ${isSelected ? 'is-selected' : ''}`}
                                    >
                                        <div className="pricing-option-card__left">
                                            <span className="pricing-option-card__radio" aria-hidden="true" />
                                            <div className="pricing-option-card__meta">
                                                <strong>{plan.name}</strong>
                                                <span>
                                                    {plan.shortMeta}
                                                    {plan.savingsNote ? ` · ${plan.savingsNote}` : ''}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="pricing-option-card__right">
                                            <strong>{plan.price}</strong>
                                            {plan.regularPrice && <small>{plan.regularPrice}</small>}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            className="button pricing-showcase__cta"
                            onClick={() => handleOpenCheckout(activePlan)}
                        >
                            Elegir {activePlan.shortName} · {activePlan.price}
                        </button>

                        <p className="pricing-showcase__note">{t('pricing_hero_note')}</p>
                    </div>
                </div>
            </GlowCard>

            <section className="pricing-faq" aria-label="Preguntas frecuentes">
                <h2 className="pricing-faq__title">Preguntas Frecuentes</h2>
                <div className="pricing-faq__list">
                    {PRICING_FAQS.map((item) => (
                        <details key={item.q} className="pricing-faq__item">
                            <summary className="pricing-faq__summary">
                                <span>{item.q}</span>
                                <ChevronDown size={18} className="pricing-faq__chevron" />
                            </summary>
                            <p className="pricing-faq__answer">{item.a}</p>
                        </details>
                    ))}
                </div>
                <p className="pricing-disclaimer">
                    ¿Tienes dudas sobre tu acceso o cambio de Área? Administra tus planes en{' '}
                    <Link to="/historial-pagos" className="pricing-disclaimer__link">
                        Historial de pagos
                    </Link>{' '}
                    o escríbenos en{' '}
                    <Link to="/Contacto_soporte" className="pricing-disclaimer__link">
                        Contacto y soporte
                    </Link>
                    .
                </p>
            </section>

            {selectedPlan && isAuthenticated && (
                <div className="qr-modal is-open" onClick={handleCloseCheckout}>
                    <div className="qr-modal__backdrop"></div>
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Configurar plan y pago"
                        className="qr-modal__dialog pricing-checkout-modal pricing-checkout-modal--wide"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            className="qr-modal__close"
                            onClick={handleCloseCheckout}
                            disabled={submitting}
                            aria-label="Cerrar"
                        >
                            &times;
                        </button>

                        {completedTx ? (
                            <div className="pricing-receipt">
                                <div className="pricing-checkout-modal__header">
                                    <CheckCircle2 size={38} className="pricing-receipt__ok-icon" />
                                    {showSandboxNotice && (
                                        <span className="pricing-sandbox-badge">
                                            Modo demostración · Activación sin cargo real
                                        </span>
                                    )}
                                    <h3>¡Acceso activado con éxito!</h3>
                                    <p className="pricing-checkout-modal__price">
                                        Folio {completedTx.folio} · {completedTx.plan_name}
                                    </p>
                                </div>

                                {Array.isArray(completedTx.routes_summary) && completedTx.routes_summary.length > 0 && (
                                    <div className="pricing-route-chips">
                                        {completedTx.routes_summary.map((item, idx) => (
                                            <span key={idx}>
                                                {item.label} {item.is_addon ? '(30% DTO)' : '(Principal)'}
                                            </span>
                                        ))}
                                    </div>
                                )}

                                <div className="pricing-receipt__summary">
                                    <div>
                                        <span>Método</span>
                                        <strong>{completedTx.method_label}</strong>
                                    </div>
                                    <div>
                                        <span>Total pagado</span>
                                        <strong>
                                            ${Number(completedTx.total_mxn).toFixed(2)} {completedTx.currency}
                                        </strong>
                                    </div>
                                    <div>
                                        <span>Vigente hasta</span>
                                        <strong>{formatDateTimeMx(completedTx.expires_at)}</strong>
                                    </div>
                                </div>

                                <div className="pricing-checkout-modal__actions">
                                    <Link to="/simulador" className="button" onClick={handleCloseCheckout}>
                                        Ir al Simulador a elegir mi examen
                                    </Link>
                                    <Link
                                        to="/historial-pagos"
                                        className="button button--ghost"
                                        style={ui.ghostButtonStyle}
                                        onClick={handleCloseCheckout}
                                    >
                                        Administrar planes y recibos
                                    </Link>
                                    <button
                                        type="button"
                                        className="button button--ghost"
                                        style={ui.ghostButtonStyle}
                                        onClick={() => downloadReceiptText(completedTx, user?.email)}
                                    >
                                        <Download size={15} />
                                        <span>Descargar Comprobante</span>
                                    </button>
                                </div>
                            </div>
                        ) : modalStep === 'route' ? (
                            <div className="pricing-sandbox-form">
                                <div className="pricing-checkout-modal__header">
                                    <div className="pricing-step-pills">
                                        <span className="is-active">1. Cantidad</span>
                                        <span>2. Pago</span>
                                    </div>
                                    <h3>{selectedPlan.name}</h3>
                                    <p className="pricing-checkout-modal__sub">
                                        {checkoutMode === 'addon'
                                            ? `${routeQuantity === 1 ? 'Vence' : 'Vencen'} el ${formatDateTimeMx(
                                                  activePrimary?.expires_at
                                              )}, igual que tu plan actual. Al pagar ${
                                                  routeQuantity === 1
                                                      ? 'eliges tu universidad y área'
                                                      : 'eliges tus universidades y áreas'
                                              } en el Simulador.`
                                            : `Incluye 1 plan de acceso y cada extra cuesta $${planNumbers.addonUnit} MXN (30% DTO). Al pagar eliges tu universidad y área en el Simulador.`}
                                    </p>
                                </div>

                                {hasActiveEntitlement && remainingRouteCapacity > 0 && selectedPlanAddonCompatible && (
                                    <div className="pricing-mode-toggle">
                                        <button
                                            type="button"
                                            className={checkoutMode === 'addon' ? 'is-active' : ''}
                                            onClick={() => {
                                                setCheckoutMode('addon');
                                                setRouteQuantity(1);
                                                setCheckoutError('');
                                            }}
                                        >
                                            {`Plan extra · $${planNumbers.addonUnit} (30% DTO)`}
                                        </button>
                                        <button
                                            type="button"
                                            className={checkoutMode === 'initial' ? 'is-active' : ''}
                                            onClick={() => {
                                                setCheckoutMode('initial');
                                                setRouteQuantity(1);
                                                setCheckoutError('');
                                            }}
                                        >
                                            {`Nuevo plan principal · $${planNumbers.baseTotal}`}
                                        </button>
                                    </div>
                                )}

                                {hasActiveEntitlement && remainingRouteCapacity > 0 && !selectedPlanAddonCompatible && (
                                    <p className="pricing-addon-compat-hint">
                                        Tu plan vigente ({activePrimaryPlanMeta?.name || 'Mensual'},{' '}
                                        {activePrimaryRemainingDays} días restantes) solo admite extras compatibles; aquí iniciarás
                                        un nuevo {selectedPlan.name}.
                                    </p>
                                )}

                                <div className="pricing-qty-card">
                                    <div className="pricing-qty-step">
                                        <button
                                            type="button"
                                            disabled={routeQuantity <= 1}
                                            aria-label="Disminuir cantidad de planes de acceso"
                                            onClick={() => {
                                                setRouteQuantity((q) => Math.max(1, q - 1));
                                                setCheckoutError('');
                                            }}
                                        >
                                            -
                                        </button>
                                        <span>
                                            {checkoutMode === 'initial'
                                                ? `${routeQuantity} ${routeQuantity === 1 ? 'plan de acceso' : 'planes de acceso'}`
                                                : `+${routeQuantity} ${routeQuantity === 1 ? 'plan extra' : 'planes extra'}`}
                                        </span>
                                        <button
                                            type="button"
                                            disabled={routeQuantity >= maxSelectableQuantity}
                                            aria-label="Aumentar cantidad de planes de acceso"
                                            onClick={() => {
                                                setRouteQuantity((q) => Math.min(maxSelectableQuantity, q + 1));
                                                setCheckoutError('');
                                            }}
                                        >
                                            +
                                        </button>
                                    </div>
                                    <div className="pricing-qty-total">
                                        <strong>${planNumbers.total} MXN</strong>
                                        <small>
                                            {checkoutMode === 'initial'
                                                ? routeQuantity === 1
                                                    ? '1 plan de acceso incluido'
                                                    : `1 base + ${routeQuantity - 1} con 30% DTO`
                                                : `$${planNumbers.addonUnit} c/u · 30% DTO`}
                                        </small>
                                    </div>
                                </div>

                                {checkoutError && <p className="pricing-checkout-error">{checkoutError}</p>}

                                <div className="pricing-checkout-modal__actions">
                                    <button type="button" className="button" onClick={handleProceedToPayment}>
                                        <span>Continuar al pago · ${planNumbers.total.toFixed(2)} MXN</span>
                                        <ArrowRight size={15} />
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <form className="pricing-sandbox-form" onSubmit={handleConfirmSandboxPayment}>
                                <div className="pricing-checkout-modal__header">
                                    <div className="pricing-step-pills">
                                        <button
                                            type="button"
                                            disabled={submitting}
                                            onClick={() => {
                                                setModalStep('route');
                                                setCheckoutError('');
                                            }}
                                        >
                                            1. Cantidad
                                        </button>
                                        <span className="is-active">2. Pago</span>
                                    </div>
                                    {showSandboxNotice && (
                                        <span className="pricing-sandbox-badge">
                                            Modo demostración · Activación sin cargo real
                                        </span>
                                    )}
                                    <h3>{selectedPlan.name}</h3>
                                </div>

                                <div className="pricing-checkout-summary">
                                    <div className="pricing-checkout-summary__top">
                                        <span>
                                            {routeQuantity}{' '}
                                            {routeQuantity === 1
                                                ? 'plan de acceso por asignar en Simulador'
                                                : 'planes de acceso por asignar en Simulador'}
                                            {checkoutMode === 'addon' || routeQuantity > 1 ? ' · 30% DTO' : ''}
                                        </span>
                                    </div>
                                    <div className="pricing-tax-box">
                                        <span>Subtotal: ${planNumbers.subtotal.toFixed(2)}</span>
                                        <span>IVA (16%): ${planNumbers.tax.toFixed(2)}</span>
                                        <strong>Total: ${planNumbers.total.toFixed(2)} MXN</strong>
                                    </div>
                                </div>

                                <div className="pricing-method-tabs" role="tablist" aria-label="Método de pago">
                                    {[
                                        { id: 'card', label: 'Tarjeta', icon: CreditCard },
                                        { id: 'spei', label: 'SPEI', icon: Building2 },
                                        { id: 'oxxo', label: 'OXXO', icon: Store },
                                    ].map((method) => {
                                        const Icon = method.icon;
                                        const isSelected = paymentMethod === method.id;
                                        return (
                                            <button
                                                key={method.id}
                                                type="button"
                                                role="tab"
                                                aria-selected={isSelected}
                                                disabled={submitting}
                                                className={`pricing-method-tab ${isSelected ? 'is-active' : ''}`}
                                                onClick={() => {
                                                    setPaymentMethod(method.id);
                                                    setCheckoutError('');
                                                }}
                                            >
                                                <Icon size={15} />
                                                <span>{method.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>

                                {paymentMethod === 'card' && (
                                    <div className="pricing-card-fields">
                                        <label>
                                            <span>Nombre del titular</span>
                                            <input
                                                type="text"
                                                value={cardHolder}
                                                onChange={(e) => setCardHolder(e.target.value)}
                                                placeholder="Nombre del titular"
                                                disabled={submitting}
                                                required
                                            />
                                        </label>
                                        <div className="pricing-card-fields__row-3">
                                            <label>
                                                <span>Número de tarjeta</span>
                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    value={cardNumber}
                                                    onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                                                    placeholder="4242 4242 4242 4242"
                                                    disabled={submitting}
                                                    required
                                                />
                                            </label>
                                            <label>
                                                <span>Vigencia (MM/AA)</span>
                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    maxLength={5}
                                                    autoComplete="cc-exp"
                                                    value={cardExpiry}
                                                    onChange={(e) => setCardExpiry(formatCardExpiry(e.target.value))}
                                                    placeholder="12/28"
                                                    disabled={submitting}
                                                    required
                                                />
                                                {cardExpiryHint && (
                                                    <small className="pricing-field-hint-error">{cardExpiryHint}</small>
                                                )}
                                            </label>
                                            <label>
                                                <span>CVC</span>
                                                <input
                                                    type="password"
                                                    inputMode="numeric"
                                                    maxLength={4}
                                                    autoComplete="cc-csc"
                                                    value={cardCvc}
                                                    onChange={(e) => setCardCvc(formatCardCvc(e.target.value))}
                                                    placeholder="424"
                                                    disabled={submitting}
                                                    required
                                                />
                                            </label>
                                        </div>
                                    </div>
                                )}

                                {paymentMethod === 'spei' && (
                                    <div className="pricing-alt-box">
                                        <p>
                                            <strong>CLABE de referencia:</strong> 6461 8012 3400 9876 54 (Transferencia SPEI)
                                        </p>
                                        <p>Se generará tu folio automático para activar tu acceso al instante.</p>
                                    </div>
                                )}

                                {paymentMethod === 'oxxo' && (
                                    <div className="pricing-alt-box">
                                        <p>
                                            <strong>Referencia OXXO:</strong> 9800-4920-1834-00
                                        </p>
                                        <p>Al confirmar se generará tu comprobante y se activará tu acceso.</p>
                                    </div>
                                )}

                                {checkoutError && <p className="pricing-checkout-error">{checkoutError}</p>}

                                <div className="pricing-checkout-modal__actions">
                                    <button type="submit" className="button" disabled={submitting}>
                                        {submitting
                                            ? 'Procesando pago...'
                                            : `Activar acceso ahora · $${planNumbers.total.toFixed(2)} MXN`}
                                    </button>
                                    <button
                                        type="button"
                                        className="button button--ghost"
                                        style={ui.ghostButtonStyle}
                                        disabled={submitting}
                                        onClick={() => {
                                            setModalStep('route');
                                            setCheckoutError('');
                                        }}
                                    >
                                        <ArrowLeft size={14} />
                                        <span>Volver a cantidad</span>
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            )}
        </main>
    );
};

export default Pricing;
