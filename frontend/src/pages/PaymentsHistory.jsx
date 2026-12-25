import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
    AlertTriangle,
    ArrowLeftRight,
    Building2,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Compass,
    CreditCard,
    Download,
    Lock,
    Receipt,
    RefreshCw,
    Sparkles,
    Store,
} from 'lucide-react';
import GlowCard from '../components/GlowCard';
import { useAuth } from '../context/AuthContext';
import {
    computeMxnBreakdown,
    downloadReceiptText,
    extractApiErrorMessage,
    formatCardCvc,
    formatCardExpiry,
    formatCardNumber,
    formatDateTimeMx,
    getAreasForRouteUniversity,
    getCardExpiryError,
    getPaymentsHistory,
    ROUTE_CATALOG_LIST,
    switchRouteArea,
    switchRouteUniversity,
    UNIVERSITY_SWITCH_FEE_MXN,
    userHasFullCatalogAccess,
    validateCardInputs,
} from '../services/paymentService';

const IS_SANDBOX_ENV = import.meta.env.VITE_PAYMENTS_SANDBOX !== 'false';
const TRANSACTIONS_PAGE_SIZE = 10;
const RENEWAL_NOTICE_DAYS = 7;

const STATUS_BADGE_META = {
    completed: {
        label: 'Completado',
        badgeClass:
            '!bg-green-100 !border-green-300 !text-green-900 dark:!bg-green-500/15 dark:!border-green-400/40 dark:!text-green-300',
    },
    pending: {
        label: 'Pendiente',
        badgeClass:
            '!bg-amber-100 !border-amber-300 !text-amber-900 dark:!bg-amber-500/15 dark:!border-amber-400/40 dark:!text-amber-300',
    },
    cancelled: {
        label: 'Cancelado',
        badgeClass:
            '!bg-neutral-200 !border-neutral-300 !text-neutral-800 dark:!bg-white/10 dark:!border-white/20 dark:!text-neutral-200',
    },
    refunded: {
        label: 'Reembolsado',
        badgeClass:
            '!bg-indigo-100 !border-indigo-300 !text-indigo-900 dark:!bg-indigo-500/15 dark:!border-indigo-400/40 dark:!text-indigo-300',
    },
};

const PaymentsHistory = () => {
    const { t } = useTranslation();
    const { isAuthenticated, isLoading: authLoading, user, updateUser } = useAuth();
    const [historyData, setHistoryData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [actionFeedback, setActionFeedback] = useState({ type: '', text: '' });

    // Filtros y paginación en tabla de transacciones
    const [statusFilter, setStatusFilter] = useState('all');
    const [kindFilter, setKindFilter] = useState('all');
    const [txPage, setTxPage] = useState(1);
    const [showAllTx, setShowAllTx] = useState(false);

    // Estado de cambio de Área (1 gratis cada 30 días)
    const [areaDrafts, setAreaDrafts] = useState({});

    // Estado modal de cambio de Universidad ($29 MXN)
    const [uniModalRoute, setUniModalRoute] = useState(null);
    const [newUniId, setNewUniId] = useState('ipn');
    const [newUniAreaId, setNewUniAreaId] = useState('ipn-iycfm');
    const [uniPaymentMethod, setUniPaymentMethod] = useState('card');
    const [uniCardHolder, setUniCardHolder] = useState('');
    const [uniCardNumber, setUniCardNumber] = useState('');
    const [uniCardExpiry, setUniCardExpiry] = useState('');
    const [uniCardCvc, setUniCardCvc] = useState('');
    const [uniSwitchError, setUniSwitchError] = useState('');
    const [uniSwitchSuccessTx, setUniSwitchSuccessTx] = useState(null);
    const [switchBusy, setSwitchBusy] = useState(false);

    const loadHistory = useCallback(async () => {
        if (!isAuthenticated) {
            setLoading(false);
            return;
        }
        setLoading(true);
        setError('');
        try {
            const data = await getPaymentsHistory();
            setHistoryData(data);
        } catch (err) {
            console.error('Error loading payments history:', err);
            setError('No pudimos obtener tu historial de pagos en este momento.');
        } finally {
            setLoading(false);
        }
    }, [isAuthenticated]);

    useEffect(() => {
        document.title = `${t('page_payments_history_title')} | UniEXAMínate`;
        if (authLoading) return undefined;
        if (!isAuthenticated) {
            Promise.resolve().then(() => setLoading(false));
            return undefined;
        }
        let active = true;
        getPaymentsHistory()
            .then((data) => {
                if (!active) return;
                setHistoryData(data);
                setError('');
            })
            .catch((err) => {
                if (!active) return;
                console.error('Error loading payments history:', err);
                setError('No pudimos obtener tu historial de pagos en este momento.');
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [isAuthenticated, authLoading, t]);

    useEffect(() => {
        if (!uniModalRoute) return undefined;
        const onKeyDown = (event) => {
            if (event.key === 'Escape' && !switchBusy) {
                setUniModalRoute(null);
                setUniSwitchError('');
                setUniSwitchSuccessTx(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [uniModalRoute, switchBusy]);

    const handleOpenLogin = () => {
        const loginTrigger = document.getElementById('login-trigger');
        if (loginTrigger) loginTrigger.click();
    };

    const activeSub = historyData?.active_subscription;
    const activeRoutes = useMemo(() => historyData?.active_routes || [], [historyData]);
    const pendingSlots = useMemo(() => historyData?.pending_route_slots || [], [historyData]);
    const expiredRoutes = useMemo(() => historyData?.expired_routes || [], [historyData]);
    const transactions = useMemo(() => historyData?.transactions || [], [historyData]);
    const isWhitelistPaid = Boolean(
        historyData?.has_full_catalog_access || userHasFullCatalogAccess(user)
    );

    const expiringSoonRoutes = useMemo(
        () => activeRoutes.filter((r) => (r.days_remaining ?? 0) <= RENEWAL_NOTICE_DAYS),
        [activeRoutes]
    );
    const primaryRenewalTarget = useMemo(
        () =>
            expiringSoonRoutes[0] ||
            activeRoutes.find((r) => r.is_primary) ||
            activeRoutes[0] ||
            expiredRoutes[0] ||
            null,
        [expiringSoonRoutes, activeRoutes, expiredRoutes]
    );

    const switchFeeBreakdown = useMemo(() => computeMxnBreakdown(UNIVERSITY_SWITCH_FEE_MXN), []);

    const filteredTransactions = useMemo(
        () =>
            transactions.filter((tx) => {
                if (statusFilter !== 'all' && tx.status !== statusFilter) return false;
                if (kindFilter !== 'all' && tx.transaction_kind !== kindFilter) return false;
                return true;
            }),
        [transactions, statusFilter, kindFilter]
    );

    const totalTxPages = Math.max(1, Math.ceil(filteredTransactions.length / TRANSACTIONS_PAGE_SIZE));
    const safeTxPage = Math.min(txPage, totalTxPages);
    const visibleTransactions = useMemo(() => {
        if (showAllTx) return filteredTransactions;
        const startIdx = (safeTxPage - 1) * TRANSACTIONS_PAGE_SIZE;
        return filteredTransactions.slice(startIdx, startIdx + TRANSACTIONS_PAGE_SIZE);
    }, [filteredTransactions, safeTxPage, showAllTx]);

    const uniCardExpiryHint = useMemo(
        () => (uniCardExpiry.length === 5 ? getCardExpiryError(uniCardExpiry) : ''),
        [uniCardExpiry]
    );

    const hasSandboxTransactions = useMemo(
        () => Boolean(activeSub?.is_sandbox || transactions.some((tx) => tx.is_sandbox)),
        [activeSub, transactions]
    );

    const getAvailableAreasForSameUni = (route) =>
        getAreasForRouteUniversity(route.university_id).filter(
            (area) =>
                area.id !== route.area_id &&
                !activeRoutes.some(
                    (other) =>
                        other.id !== route.id &&
                        other.university_id === route.university_id &&
                        other.area_id === area.id
                )
        );

    const getAvailableSwitchAreas = (uniId, route) => {
        if (!route) return [];
        return getAreasForRouteUniversity(uniId).filter(
            (area) =>
                !activeRoutes.some(
                    (other) =>
                        other.id !== route.id &&
                        other.university_id === uniId &&
                        other.area_id === area.id
                )
        );
    };

    const getAvailableSwitchUniversities = (route) => {
        if (!route) return [];
        return ROUTE_CATALOG_LIST.filter(
            (u) => u.universityId !== route.university_id && getAvailableSwitchAreas(u.universityId, route).length > 0
        );
    };

    const handleAreaSwitch = async (route) => {
        if (switchBusy) return;
        const availableAreas = getAvailableAreasForSameUni(route);
        const nextArea = areaDrafts[route.id] || availableAreas[0]?.id;
        if (!nextArea || nextArea === route.area_id) return;

        setSwitchBusy(true);
        setActionFeedback({ type: '', text: '' });
        try {
            const res = await switchRouteArea(route.id, nextArea);
            if (res.user) updateUser(res.user);
            setAreaDrafts((prev) => {
                const next = { ...prev };
                delete next[route.id];
                return next;
            });
            setActionFeedback({ type: 'ok', text: res.detail || 'Área cambiada exitosamente.' });
            await loadHistory();
        } catch (err) {
            setActionFeedback({
                type: 'err',
                text: extractApiErrorMessage(err, 'No se pudo cambiar el área.'),
            });
        } finally {
            setSwitchBusy(false);
        }
    };

    const openUniversitySwitchModal = (route) => {
        if (switchBusy) return;
        const availableUnis = getAvailableSwitchUniversities(route);
        const firstUni = availableUnis[0] || ROUTE_CATALOG_LIST.find((u) => u.universityId !== route.university_id) || ROUTE_CATALOG_LIST[0];
        const availableAreas = getAvailableSwitchAreas(firstUni.universityId, route);
        const firstArea = availableAreas[0] || getAreasForRouteUniversity(firstUni.universityId)[0];

        setUniModalRoute(route);
        setNewUniId(firstUni.universityId);
        setNewUniAreaId(firstArea?.id || '');
        setUniPaymentMethod('card');
        setUniCardHolder(user?.full_name || '');
        setUniCardNumber('4242 4242 4242 4242');
        setUniCardExpiry('12/28');
        setUniCardCvc('424');
        setUniSwitchError('');
        setUniSwitchSuccessTx(null);
        setActionFeedback({ type: '', text: '' });
    };

    const closeUniversitySwitchModal = () => {
        if (switchBusy) return;
        setUniModalRoute(null);
        setUniSwitchError('');
        setUniSwitchSuccessTx(null);
    };

    const handleUniversitySwitchSubmit = async (e) => {
        e.preventDefault();
        if (!uniModalRoute || switchBusy) return;
        setUniSwitchError('');

        if (!newUniId || !newUniAreaId) {
            setUniSwitchError('No hay otra combinación de Universidad y Área disponible para cambiar.');
            return;
        }

        let payload = {
            new_university_id: newUniId,
            new_area_id: newUniAreaId,
            payment_method: uniPaymentMethod,
        };

        if (uniPaymentMethod === 'card') {
            const cardCheck = validateCardInputs({
                cardHolder: uniCardHolder,
                cardNumber: uniCardNumber,
                cardExpiry: uniCardExpiry,
                cardCvc: uniCardCvc,
            });
            if (cardCheck.error) {
                setUniSwitchError(cardCheck.error);
                return;
            }
            payload = {
                ...payload,
                card_holder: cardCheck.card_holder,
                card_last4: cardCheck.card_last4,
                card_brand: cardCheck.card_brand,
            };
        }

        setSwitchBusy(true);
        try {
            const res = await switchRouteUniversity(uniModalRoute.id, payload);
            if (res.user) updateUser(res.user);
            setUniSwitchSuccessTx(res.transaction || null);
            setActionFeedback({ type: 'ok', text: res.detail || 'Universidad actualizada ($29.00 MXN).' });
            await loadHistory();
        } catch (err) {
            setUniSwitchError(
                extractApiErrorMessage(err, 'No se pudo realizar el cambio de universidad.')
            );
        } finally {
            setSwitchBusy(false);
        }
    };

    if (authLoading) {
        return (
            <main className="payments-history-page payments-history-page--wide">
                <section className="propedeutico-hero">
                    <h1 className="propedeutico-hero__title payments-hero__title">
                        {t('page_payments_history_title')}
                    </h1>
                </section>
                <GlowCard
                    data-proximity-glow
                    data-proximity-radius="320"
                    className="payments-history-card proximity-border-glow"
                >
                    <p>Cargando estado de sesión...</p>
                </GlowCard>
            </main>
        );
    }

    if (!isAuthenticated) {
        return (
            <main className="payments-history-page payments-history-page--wide">
                <section className="propedeutico-hero">
                    <h1 className="propedeutico-hero__title payments-hero__title">
                        {t('page_payments_history_title')}
                    </h1>
                </section>
                <GlowCard
                    data-proximity-glow
                    data-proximity-radius="320"
                    className="payments-history-card payments-history-empty proximity-border-glow"
                >
                    <Lock size={32} className="payments-history-empty__icon" />
                    <h2>Inicia sesión para consultar tus comprobantes y planes de acceso</h2>
                    <p>
                        Aquí podrás revisar tus planes de acceso activos, cambiar de Área sin costo cada 30 días o
                        descargar tus comprobantes.
                    </p>
                    <div className="payments-history-actions">
                        <button type="button" className="button" onClick={handleOpenLogin}>
                            Iniciar sesión
                        </button>
                        <Link to="/precios" className="button button--ghost">
                            Ver Planes
                        </Link>
                    </div>
                </GlowCard>
            </main>
        );
    }

    const modalAvailableUnis = getAvailableSwitchUniversities(uniModalRoute);
    const modalAvailableAreas = getAvailableSwitchAreas(newUniId, uniModalRoute);

    return (
        <main className="payments-history-page payments-history-page--wide">
            <section className="propedeutico-hero">
                <h1 className="propedeutico-hero__title payments-hero__title">
                    {t('page_payments_history_title')}
                </h1>
                <p className="propedeutico-hero__subtitle">
                    Control de planes de acceso activos, cambio de Área/Universidad y recibos descargables.
                </p>
            </section>

            <div className="payments-history-actions payments-history-actions--centered">
                <button type="button" className="button button--ghost" onClick={loadHistory} disabled={loading}>
                    <RefreshCw size={15} />
                    <span>Actualizar</span>
                </button>
                <Link to="/precios" className="button">
                    <Sparkles size={15} />
                    <span>{activeRoutes.length > 0 ? 'Agregar plan de acceso (30% DTO)' : 'Contratar Plan de Acceso'}</span>
                </Link>
            </div>

            {actionFeedback.text && (
                <div
                    className={`payments-feedback-banner is-${actionFeedback.type} ${
                        actionFeedback.type === 'ok'
                            ? '!bg-green-50 !border-green-300 !text-green-900 dark:!bg-green-500/15 dark:!border-green-400/40 dark:!text-green-300'
                            : '!bg-red-50 !border-red-300 !text-red-800 dark:!bg-red-500/15 dark:!border-red-400/40 dark:!text-red-300'
                    }`}
                >
                    {actionFeedback.text}
                </div>
            )}

            {/* Tarjeta de Suscripción Vigente */}
            <GlowCard
                data-proximity-glow
                data-proximity-radius="320"
                className="payments-history-card payments-subscription-card proximity-border-glow"
            >
                {loading ? (
                    <p>Consultando estado de tu plan...</p>
                ) : error ? (
                    <div className="payments-subscription-grid">
                        <div>
                            <span className="payments-status-pill is-inactive !bg-slate-200 !border-slate-300 !text-slate-800 dark:!bg-slate-800/80 dark:!border-slate-600 dark:!text-slate-200">
                                <AlertTriangle size={14} />
                                Error de conexión
                            </span>
                            <h2>No pudimos verificar tus planes de acceso en este momento</h2>
                            <p>{error}</p>
                        </div>
                        <div>
                            <button type="button" className="button button--ghost" onClick={loadHistory}>
                                <RefreshCw size={14} />
                                <span>Reintentar</span>
                            </button>
                        </div>
                    </div>
                ) : activeSub || activeRoutes.length > 0 || pendingSlots.length > 0 ? (
                    <div className="payments-subscription-grid">
                        <div>
                            <div className="flex flex-wrap gap-2 items-center">
                                <span className="payments-status-pill is-active !bg-green-100 !border-green-300 !text-green-900 dark:!bg-green-500/15 dark:!border-green-400/40 dark:!text-green-300">
                                    <CheckCircle2 size={14} />
                                    {activeRoutes.length} {activeRoutes.length === 1 ? 'Plan activo' : 'Planes activos'}
                                    {pendingSlots.length > 0
                                        ? ` · ${pendingSlots.length} por asignar`
                                        : ''}
                                </span>
                                {(expiringSoonRoutes.length > 0 ||
                                    (activeSub && activeSub.days_remaining <= RENEWAL_NOTICE_DAYS)) && (
                                    <span className={`payments-status-pill ${STATUS_BADGE_META.pending.badgeClass}`}>
                                        <AlertTriangle size={14} />
                                        Próximo a vencer
                                    </span>
                                )}
                            </div>
                            <h2>{activeSub?.plan_name || 'Plan Activo'}</h2>
                            <p>
                                {pendingSlots.length > 0
                                    ? `Tienes ${pendingSlots.length} ${
                                          pendingSlots.length === 1
                                              ? 'plan de acceso disponible'
                                              : 'planes de acceso disponibles'
                                      } para elegir universidad y área directamente desde el Simulador.`
                                    : 'Acceso completo a simuladores, diagnósticos y guías digitales en línea · Incluye 1 cambio gratuito de Área cada 30 días por cada plan de acceso.'}
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3.5">
                            {activeSub && (
                                <div className="payments-subscription-metrics !border-slate-300/90 dark:!border-slate-700 !bg-slate-100/85 dark:!bg-[#11161c]">
                                    <div>
                                        <span>Días restantes</span>
                                        <strong>{activeSub.days_remaining} días</strong>
                                    </div>
                                    <div>
                                        <span>Vence el</span>
                                        <strong>{formatDateTimeMx(activeSub.expires_at)}</strong>
                                    </div>
                                </div>
                            )}
                            {pendingSlots.length > 0 && (
                                <Link to="/simulador" className="button">
                                    Elegir examen y área en Simulador
                                </Link>
                            )}
                            {(expiringSoonRoutes.length > 0 ||
                                (activeSub && activeSub.days_remaining <= RENEWAL_NOTICE_DAYS)) &&
                                primaryRenewalTarget && (
                                    <Link
                                        to={`/precios?university=${primaryRenewalTarget.university_id}&area=${primaryRenewalTarget.area_id}&mode=renew`}
                                        className="button"
                                    >
                                        Renovar plan
                                    </Link>
                                )}
                        </div>
                    </div>
                ) : isWhitelistPaid ? (
                    <div className="payments-subscription-grid">
                        <div>
                            <span className="payments-status-pill is-active !bg-green-100 !border-green-300 !text-green-900 dark:!bg-green-500/15 dark:!border-green-400/40 dark:!text-green-300">
                                <CheckCircle2 size={14} />
                                Acceso Completo Autorizado
                            </span>
                            <h2>Cuenta Institucional / VIP</h2>
                            <p>Tu cuenta ({user?.email}) tiene acceso a todos los planes de acceso universitarios.</p>
                        </div>
                    </div>
                ) : expiredRoutes.length > 0 ? (
                    <div className="payments-subscription-grid">
                        <div>
                            <span className={`payments-status-pill ${STATUS_BADGE_META.pending.badgeClass}`}>
                                <AlertTriangle size={14} />
                                Acceso vencido
                            </span>
                            <h2>Tu plan de acceso anterior venció</h2>
                            <p>
                                Renueva <strong>{expiredRoutes[0].route_label}</strong> (vencido el{' '}
                                {formatDateTimeMx(expiredRoutes[0].expires_at)}) para retomar tus simuladores y guías en
                                línea.
                            </p>
                        </div>
                        <div>
                            <Link
                                to={`/precios?university=${expiredRoutes[0].university_id}&area=${expiredRoutes[0].area_id}&mode=renew`}
                                className="button"
                            >
                                Renovar plan
                            </Link>
                        </div>
                    </div>
                ) : (
                    <div className="payments-subscription-grid">
                        <div>
                            <span className="payments-status-pill is-inactive !bg-neutral-200 !border-neutral-300 !text-neutral-800 dark:!bg-white/10 dark:!border-white/20 dark:!text-neutral-200">
                                Sin plan contratado
                            </span>
                            <h2>Aún no tienes un plan de acceso activo</h2>
                            <p>Elige Plan de acceso Mensual ($49), Plan de acceso Semestral ($249) o Plan de acceso Anual ($469 MXN) para activar 1 Universidad + 1 Área.</p>
                        </div>
                        <div>
                            <Link to="/precios" className="button">
                                Elegir Plan
                            </Link>
                        </div>
                    </div>
                )}
            </GlowCard>

            {/* Gestión de Planes de Acceso Activos */}
            {activeRoutes.length > 0 && (
                <GlowCard
                    data-proximity-glow
                    data-proximity-radius="320"
                    className="payments-history-card payments-ledger-card proximity-border-glow"
                >
                    <div className="payments-ledger__head flex-wrap gap-2">
                        <h2>
                            <Compass size={18} style={{ color: 'var(--sph-accent)' }} />
                            <span>Mis Planes de Acceso y Cambios</span>
                        </h2>
                        <span>Plan adicional 30% DTO: $34 (Mensual) / $174 (Semestral) / $328 (Anual)</span>
                    </div>

                    <div className="payments-routes-list">
                        {activeRoutes.map((route) => {
                            const sameUniAreas = getAvailableAreasForSameUni(route);
                            const selectedAreaDraft = areaDrafts[route.id] || sameUniAreas[0]?.id || '';
                            const availableSwitchUnis = getAvailableSwitchUniversities(route);
                            const isExpiringSoon = (route.days_remaining ?? 0) <= RENEWAL_NOTICE_DAYS;
                            return (
                                <div
                                    key={route.id}
                                    data-proximity-glow
                                    data-proximity-radius="210"
                                    className="payments-route-row proximity-border-glow !bg-[var(--sph-surface-muted)] dark:!bg-[#11161c]"
                                >
                                    <div className="payments-route-row__info">
                                        <div className="flex flex-wrap gap-1.5 items-center">
                                            <span className="payments-route-badge !bg-[var(--sph-pill-bg)] !border-[var(--sph-pill-border)] !text-[var(--sph-primary)]">
                                                {route.is_primary ? 'Plan Principal' : 'Plan Extra 30% DTO'} ·{' '}
                                                {route.days_remaining} días rest.
                                            </span>
                                            {isExpiringSoon && (
                                                <span className={`payments-tx-badge ${STATUS_BADGE_META.pending.badgeClass}`}>
                                                    Vence pronto
                                                </span>
                                            )}
                                        </div>
                                        <h3 className="text-[var(--sph-text-primary)] font-bold">{route.route_label}</h3>
                                        <small>
                                            Vigente hasta {formatDateTimeMx(route.expires_at)}
                                            {!route.can_switch_area_free && route.next_free_area_switch_at
                                                ? ` · Próximo cambio gratuito de área el ${formatDateTimeMx(route.next_free_area_switch_at)}`
                                                : ' · Tienes disponible tu cambio gratuito de Área (1 cada 30 días)'}
                                        </small>
                                        {route.university_id === 'exani2' && (
                                            <small style={{ color: 'var(--sph-primary)' }}>
                                                EXANI-II: desbloquea las guías PDF del Tronco Transversal común y entrena
                                                los módulos de tu perfil en el Simulador (vs áreas independientes en UNAM e
                                                IPN).
                                            </small>
                                        )}
                                    </div>

                                    <div className="payments-route-row__actions">
                                        {isExpiringSoon && (
                                            <Link
                                                to={`/precios?university=${route.university_id}&area=${route.area_id}&mode=renew`}
                                                className="button"
                                            >
                                                Renovar plan
                                            </Link>
                                        )}
                                        <div className="payments-route-area-switch">
                                            <select
                                                value={selectedAreaDraft}
                                                disabled={!route.can_switch_area_free || switchBusy || sameUniAreas.length === 0}
                                                onChange={(e) =>
                                                    setAreaDrafts((prev) => ({ ...prev, [route.id]: e.target.value }))
                                                }
                                                aria-label={`Cambiar área en ${route.university_label}`}
                                                data-proximity-glow
                                                data-proximity-radius="180"
                                                className="proximity-input-glow focus:outline-none disabled:opacity-60"
                                            >
                                                {sameUniAreas.length === 0 ? (
                                                    <option value="">Todas las áreas activas</option>
                                                ) : (
                                                    sameUniAreas.map((area) => (
                                                        <option key={area.id} value={area.id}>
                                                            {area.label}
                                                        </option>
                                                    ))
                                                )}
                                            </select>
                                            <button
                                                type="button"
                                                className="button button--ghost disabled:opacity-50 disabled:cursor-not-allowed"
                                                disabled={
                                                    !route.can_switch_area_free ||
                                                    switchBusy ||
                                                    sameUniAreas.length === 0 ||
                                                    !selectedAreaDraft
                                                }
                                                onClick={() => handleAreaSwitch(route)}
                                            >
                                                Cambiar Área (Gratis)
                                            </button>
                                        </div>

                                        <button
                                            type="button"
                                            className="button button--ghost disabled:opacity-50 disabled:cursor-not-allowed"
                                            disabled={switchBusy || availableSwitchUnis.length === 0}
                                            onClick={() => openUniversitySwitchModal(route)}
                                        >
                                            <ArrowLeftRight size={14} />
                                            <span>Cambiar Universidad (${UNIVERSITY_SWITCH_FEE_MXN} MXN)</span>
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </GlowCard>
            )}

            {/* Planes de Acceso Vencidos */}
            {expiredRoutes.length > 0 && (
                <GlowCard
                    data-proximity-glow
                    data-proximity-radius="320"
                    className="payments-history-card payments-ledger-card proximity-border-glow"
                >
                    <div className="payments-ledger__head flex-wrap gap-2">
                        <h2>
                            <AlertTriangle size={18} className="text-amber-700 dark:text-amber-400" />
                            <span>Planes de acceso vencidos</span>
                        </h2>
                        <span>Renueva para conservar tu continuidad de estudio</span>
                    </div>

                    <div className="payments-routes-list">
                        {expiredRoutes.map((route) => (
                            <div
                                key={route.id}
                                className="payments-route-row !border-amber-300/90 dark:!border-amber-500/35 !bg-amber-50/45 dark:!bg-[#11161c]"
                            >
                                <div className="payments-route-row__info">
                                    <span className={`payments-tx-badge ${STATUS_BADGE_META.pending.badgeClass}`}>
                                        Vencido
                                    </span>
                                    <h3 className="text-slate-900 dark:text-white font-bold">{route.route_label}</h3>
                                    <small>Venció el {formatDateTimeMx(route.expires_at)}</small>
                                    {route.university_id === 'exani2' && (
                                        <small className="text-amber-900 dark:text-amber-300/90">
                                            EXANI-II: al renovar reactivas tus simuladores del perfil y las guías PDF del
                                            Tronco Transversal común.
                                        </small>
                                    )}
                                </div>
                                <div className="payments-route-row__actions">
                                    <Link
                                        to={`/precios?university=${route.university_id}&area=${route.area_id}&mode=renew`}
                                        className="button"
                                    >
                                        Renovar plan
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                </GlowCard>
            )}

            {/* Tabla de Transacciones */}
            <GlowCard
                data-proximity-glow
                data-proximity-radius="320"
                className="payments-history-card payments-ledger-card proximity-border-glow"
            >
                <div className="payments-ledger__head flex-wrap gap-3">
                    <h2>
                        <Receipt size={18} className="text-[var(--sph-primary)]" />
                        <span>Movimientos y Comprobantes</span>
                    </h2>

                    <div className="payments-route-area-switch items-center">
                        {hasSandboxTransactions && (
                            <span className="pricing-sandbox-badge !bg-amber-100 !border-amber-300 !text-amber-900 dark:!bg-amber-500/15 dark:!border-amber-400/40 dark:!text-amber-300">
                                Modo demostración · Activación sin cargo real
                            </span>
                        )}
                        <select
                            aria-label="Filtrar por estado"
                            value={statusFilter}
                            onChange={(e) => {
                                setStatusFilter(e.target.value);
                                setTxPage(1);
                            }}
                            data-proximity-glow
                            data-proximity-radius="180"
                            className="proximity-input-glow focus:outline-none"
                        >
                            <option value="all">Todos los estados</option>
                            <option value="completed">Completado</option>
                            <option value="pending">Pendiente</option>
                            <option value="cancelled">Cancelado</option>
                            <option value="refunded">Reembolsado</option>
                        </select>
                        <select
                            aria-label="Filtrar por tipo de movimiento"
                            value={kindFilter}
                            onChange={(e) => {
                                setKindFilter(e.target.value);
                                setTxPage(1);
                            }}
                            data-proximity-glow
                            data-proximity-radius="180"
                            className="proximity-input-glow focus:outline-none"
                        >
                            <option value="all">Todos los movimientos</option>
                            <option value="subscription_initial">Plan principal</option>
                            <option value="bundle">Plan + Accesos extra</option>
                            <option value="route_addon">Plan adicional (30% DTO)</option>
                            <option value="university_switch">Cambio de universidad</option>
                        </select>
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                            {filteredTransactions.length === transactions.length
                                ? `${transactions.length} registro(s)`
                                : `${filteredTransactions.length} de ${transactions.length} registro(s)`}
                        </span>
                    </div>
                </div>

                {error ? (
                    <div className="payments-ledger__empty">
                        <p>{error}</p>
                        <button type="button" className="button button--ghost" onClick={loadHistory}>
                            Reintentar
                        </button>
                    </div>
                ) : loading ? (
                    <div className="payments-ledger__empty">Cargando comprobantes...</div>
                ) : transactions.length === 0 ? (
                    <div className="payments-ledger__empty">
                        <CreditCard size={28} />
                        <p>Todavía no registras movimientos de pago en tu cuenta.</p>
                        <Link to="/precios" className="button button--ghost">
                            Explorar Planes de Acceso
                        </Link>
                    </div>
                ) : filteredTransactions.length === 0 ? (
                    <div className="payments-ledger__empty">
                        <p>No hay movimientos que coincidan con los filtros seleccionados.</p>
                        <button
                            type="button"
                            className="button button--ghost"
                            onClick={() => {
                                setStatusFilter('all');
                                setKindFilter('all');
                                setTxPage(1);
                            }}
                        >
                            Limpiar filtros
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="payments-ledger__table-wrap">
                            <table className="payments-ledger__table">
                                <thead>
                                    <tr className="border-b border-slate-300/80 dark:border-slate-700/80">
                                        <th className="!text-slate-700 dark:!text-slate-300">Folio / Fecha</th>
                                        <th className="!text-slate-700 dark:!text-slate-300">Concepto y Accesos</th>
                                        <th className="!text-slate-700 dark:!text-slate-300">Método</th>
                                        <th className="!text-slate-700 dark:!text-slate-300">Subtotal + IVA</th>
                                        <th className="!text-slate-700 dark:!text-slate-300">Total MXN</th>
                                        <th className="!text-slate-700 dark:!text-slate-300">Estado</th>
                                        <th className="text-right !text-slate-700 dark:!text-slate-300">Recibo</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {visibleTransactions.map((tx) => {
                                        const badgeMeta = STATUS_BADGE_META[tx.status] || {};
                                        return (
                                            <tr
                                                key={tx.id}
                                                className="hover:bg-slate-200/45 dark:hover:bg-white/[0.03] transition-colors"
                                            >
                                                <td>
                                                    <strong>{tx.folio}</strong>
                                                    <small>{formatDateTimeMx(tx.created_at)}</small>
                                                </td>
                                                <td>
                                                    <strong>{tx.plan_name}</strong>
                                                    {Array.isArray(tx.routes_summary) && tx.routes_summary.length > 0 ? (
                                                        <small>{tx.routes_summary.map((r) => r.label).join(' · ')}</small>
                                                    ) : (
                                                        <small>Hasta {formatDateTimeMx(tx.expires_at)}</small>
                                                    )}
                                                </td>
                                                <td>
                                                    <span className="text-slate-800 dark:text-slate-200">
                                                        {tx.method_label}
                                                    </span>
                                                    {tx.payment_details && <small>{tx.payment_details}</small>}
                                                </td>
                                                <td>
                                                    <span className="text-slate-700 dark:text-slate-200 tabular-nums">
                                                        ${Number(tx.subtotal_mxn).toFixed(2)} + ${Number(tx.tax_mxn).toFixed(2)}
                                                    </span>
                                                </td>
                                                <td>
                                                    <strong className="tabular-nums">${Number(tx.total_mxn).toFixed(2)} MXN</strong>
                                                </td>
                                                <td>
                                                    <span
                                                        className={`payments-tx-badge ${badgeMeta.badgeClass || ''}`}
                                                        data-status={tx.status}
                                                    >
                                                        {tx.status_label || badgeMeta.label || tx.status}
                                                    </span>
                                                </td>
                                                <td className="text-right">
                                                    <button
                                                        type="button"
                                                        className="payments-download-btn !border-black/15 dark:!border-white/20 hover:!border-[var(--sph-accent)]"
                                                        onClick={() => downloadReceiptText(tx, user?.email)}
                                                    >
                                                        <Download size={14} />
                                                        <span>TXT</span>
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {filteredTransactions.length > TRANSACTIONS_PAGE_SIZE && (
                            <div className="flex flex-wrap items-center justify-between gap-3 mt-4 pt-3.5 border-t border-[var(--sph-divider)]">
                                <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
                                    {showAllTx
                                        ? `Mostrando los ${filteredTransactions.length} movimientos`
                                        : `Mostrando ${(safeTxPage - 1) * TRANSACTIONS_PAGE_SIZE + 1}–${Math.min(
                                              safeTxPage * TRANSACTIONS_PAGE_SIZE,
                                              filteredTransactions.length
                                          )} de ${filteredTransactions.length} movimientos`}
                                </span>

                                <div className="payments-history-actions items-center">
                                    {!showAllTx && (
                                        <>
                                            <button
                                                type="button"
                                                className="payments-download-btn !border-black/15 dark:!border-white/20 hover:!border-[var(--sph-accent)] disabled:opacity-45 disabled:cursor-not-allowed"
                                                disabled={safeTxPage <= 1}
                                                onClick={() => setTxPage((p) => Math.max(1, p - 1))}
                                            >
                                                <ChevronLeft size={14} />
                                                <span>Anterior</span>
                                            </button>
                                            <span className="text-xs font-bold text-neutral-900 dark:text-neutral-100 tabular-nums">
                                                Pág. {safeTxPage} de {totalTxPages}
                                            </span>
                                            <button
                                                type="button"
                                                className="payments-download-btn !border-black/15 dark:!border-white/20 hover:!border-[var(--sph-accent)] disabled:opacity-45 disabled:cursor-not-allowed"
                                                disabled={safeTxPage >= totalTxPages}
                                                onClick={() => setTxPage((p) => Math.min(totalTxPages, p + 1))}
                                            >
                                                <span>Siguiente</span>
                                                <ChevronRight size={14} />
                                            </button>
                                        </>
                                    )}
                                    <button
                                        type="button"
                                        className="payments-download-btn !border-black/15 dark:!border-white/20 hover:!border-[var(--sph-accent)]"
                                        onClick={() => {
                                            setShowAllTx((prev) => !prev);
                                            setTxPage(1);
                                        }}
                                    >
                                        {showAllTx
                                            ? `Paginar (${TRANSACTIONS_PAGE_SIZE} por pág.)`
                                            : `Ver todos (${filteredTransactions.length})`}
                                    </button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </GlowCard>

            {/* Modal Cambio de Universidad ($29 MXN) */}
            {uniModalRoute && (
                <div className="qr-modal is-open" onClick={closeUniversitySwitchModal}>
                    <div className="qr-modal__backdrop" />
                    <div
                        className="qr-modal__dialog pricing-checkout-modal pricing-checkout-modal--wide !border-slate-300/90 dark:!border-slate-700/90 ring-1 ring-slate-900/5 dark:ring-white/10"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            className="qr-modal__close"
                            onClick={closeUniversitySwitchModal}
                            disabled={switchBusy}
                            aria-label="Cerrar"
                        >
                            &times;
                        </button>

                        {uniSwitchSuccessTx ? (
                            <div className="pricing-receipt">
                                <div className="pricing-checkout-modal__header">
                                    <CheckCircle2 size={38} className="pricing-receipt__ok-icon !text-green-600 dark:!text-green-400" />
                                    {uniSwitchSuccessTx.is_sandbox && (
                                        <span className="pricing-sandbox-badge !bg-amber-100 !border-amber-300 !text-amber-900 dark:!bg-amber-500/15 dark:!border-amber-400/40 dark:!text-amber-300">
                                            Modo demostración · Activación sin cargo real
                                        </span>
                                    )}
                                    <h3>¡Universidad actualizada con éxito!</h3>
                                    <p className="pricing-checkout-modal__price">
                                        Folio {uniSwitchSuccessTx.folio} · {uniSwitchSuccessTx.plan_name}
                                    </p>
                                </div>

                                <div className="pricing-receipt__summary !border-slate-300/90 dark:!border-slate-700 !bg-slate-100/80 dark:!bg-[#11161c]">
                                    <div>
                                        <span>Método</span>
                                        <strong>{uniSwitchSuccessTx.method_label}</strong>
                                    </div>
                                    <div>
                                        <span>Total pagado</span>
                                        <strong>
                                            ${Number(uniSwitchSuccessTx.total_mxn).toFixed(2)} {uniSwitchSuccessTx.currency}
                                        </strong>
                                    </div>
                                    <div>
                                        <span>Vigente hasta</span>
                                        <strong>{formatDateTimeMx(uniSwitchSuccessTx.expires_at)}</strong>
                                    </div>
                                </div>

                                <div className="pricing-checkout-modal__actions">
                                    <button
                                        type="button"
                                        className="button"
                                        onClick={() => downloadReceiptText(uniSwitchSuccessTx, user?.email)}
                                    >
                                        <Download size={15} />
                                        <span>Descargar Comprobante</span>
                                    </button>
                                    <button
                                        type="button"
                                        className="button button--ghost"
                                        onClick={closeUniversitySwitchModal}
                                    >
                                        Listo
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <form className="pricing-sandbox-form" onSubmit={handleUniversitySwitchSubmit}>
                                <div className="pricing-checkout-modal__header">
                                    <ArrowLeftRight size={28} className="pricing-checkout-modal__icon" />
                                    {IS_SANDBOX_ENV && (
                                        <span className="pricing-sandbox-badge !bg-amber-100 !border-amber-300 !text-amber-900 dark:!bg-amber-500/15 dark:!border-amber-400/40 dark:!text-amber-300">
                                            Modo demostración · Activación sin cargo real
                                        </span>
                                    )}
                                    <h3>Cambiar Universidad</h3>
                                    <p className="pricing-checkout-modal__desc">
                                        Cambia <strong>{uniModalRoute.route_label}</strong> a otra universidad por $29.00 MXN
                                        conservando tus días vigentes y todo tu historial de avance. Si prefieres mantener ambos
                                        activos, agrega mejor un plan de acceso adicional con 30% DTO.
                                    </p>
                                </div>

                                <div className="pricing-route-selects">
                                    <select
                                        aria-label="Nueva universidad"
                                        value={newUniId}
                                        disabled={switchBusy || modalAvailableUnis.length === 0}
                                        className="!border-black/20 dark:!border-white/20 focus:!border-[var(--sph-accent)] focus:outline-none"
                                        onChange={(e) => {
                                            const u = e.target.value;
                                            const nextAreas = getAvailableSwitchAreas(u, uniModalRoute);
                                            setNewUniId(u);
                                            setNewUniAreaId(nextAreas[0]?.id || '');
                                            setUniSwitchError('');
                                        }}
                                    >
                                        {modalAvailableUnis.length === 0 ? (
                                            <option value="">Sin universidades disponibles</option>
                                        ) : (
                                            modalAvailableUnis.map((u) => (
                                                <option key={u.universityId} value={u.universityId}>
                                                    {u.label}
                                                </option>
                                            ))
                                        )}
                                    </select>
                                    <select
                                        aria-label="Nueva área"
                                        value={newUniAreaId}
                                        disabled={switchBusy || modalAvailableAreas.length === 0}
                                        className="!border-black/20 dark:!border-white/20 focus:!border-[var(--sph-accent)] focus:outline-none"
                                        onChange={(e) => {
                                            setNewUniAreaId(e.target.value);
                                            setUniSwitchError('');
                                        }}
                                    >
                                        {modalAvailableAreas.length === 0 ? (
                                            <option value="">Sin áreas disponibles</option>
                                        ) : (
                                            modalAvailableAreas.map((a) => (
                                                <option key={a.id} value={a.id}>
                                                    {a.label}
                                                </option>
                                            ))
                                        )}
                                    </select>
                                </div>

                                {newUniId === 'exani2' && (
                                    <p className="m-0 rounded-xl border border-[var(--sph-pill-border)] bg-[var(--sph-pill-bg)] px-3.5 py-2.5 text-left text-xs leading-relaxed text-[var(--sph-text-primary)]">
                                        Al cambiar a <strong>EXANI-II</strong> tendrás acceso a las guías PDF del Tronco
                                        Transversal común y a los simuladores del perfil seleccionado.
                                    </p>
                                )}

                                <div className="pricing-tax-box !border-black/15 dark:!border-white/15 !bg-[#EAEBEB] dark:!bg-[#11161c]">
                                    <span>Subtotal: ${switchFeeBreakdown.subtotal.toFixed(2)} MXN</span>
                                    <span>IVA (16%): ${switchFeeBreakdown.tax.toFixed(2)} MXN</span>
                                    <strong>Total: ${switchFeeBreakdown.total.toFixed(2)} MXN</strong>
                                </div>

                                <div className="pricing-method-tabs" role="tablist" aria-label="Método de pago">
                                    {[
                                        { id: 'card', label: 'Tarjeta', icon: CreditCard },
                                        { id: 'spei', label: 'SPEI', icon: Building2 },
                                        { id: 'oxxo', label: 'OXXO', icon: Store },
                                    ].map((method) => {
                                        const Icon = method.icon;
                                        const isSelected = uniPaymentMethod === method.id;
                                        return (
                                            <button
                                                key={method.id}
                                                type="button"
                                                role="tab"
                                                aria-selected={isSelected}
                                                disabled={switchBusy}
                                                className={`pricing-method-tab ${
                                                    isSelected
                                                        ? 'is-active !border-[var(--sph-accent)] !bg-[var(--sph-pill-bg)] !text-[var(--sph-primary)]'
                                                        : '!border-black/15 dark:!border-white/15 !text-neutral-700 dark:!text-neutral-300'
                                                }`}
                                                onClick={() => {
                                                    setUniPaymentMethod(method.id);
                                                    setUniSwitchError('');
                                                }}
                                            >
                                                <Icon size={15} />
                                                <span>{method.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>

                                {uniPaymentMethod === 'card' && (
                                    <div className="pricing-card-fields">
                                        <label>
                                            <span>Nombre del titular</span>
                                            <input
                                                type="text"
                                                value={uniCardHolder}
                                                onChange={(e) => setUniCardHolder(e.target.value)}
                                                placeholder="Nombre del titular"
                                                disabled={switchBusy}
                                                className="!border-black/15 dark:!border-white/20 focus:!border-[var(--sph-accent)] focus:outline-none"
                                                required
                                            />
                                        </label>
                                        <div className="pricing-card-fields__row-3">
                                            <label>
                                                <span>Número de tarjeta</span>
                                                <input
                                                    type="text"
                                                    inputMode="numeric"
                                                    value={uniCardNumber}
                                                    onChange={(e) => setUniCardNumber(formatCardNumber(e.target.value))}
                                                    placeholder="4242 4242 4242 4242"
                                                    disabled={switchBusy}
                                                    className="!border-black/15 dark:!border-white/20 focus:!border-[var(--sph-accent)] focus:outline-none"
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
                                                    value={uniCardExpiry}
                                                    onChange={(e) => setUniCardExpiry(formatCardExpiry(e.target.value))}
                                                    placeholder="12/28"
                                                    disabled={switchBusy}
                                                    className="!border-black/15 dark:!border-white/20 focus:!border-[var(--sph-accent)] focus:outline-none"
                                                    required
                                                />
                                                {uniCardExpiryHint && (
                                                    <small className="block mt-1 text-xs font-medium text-red-700 dark:text-red-400">
                                                        {uniCardExpiryHint}
                                                    </small>
                                                )}
                                            </label>
                                            <label>
                                                <span>CVC</span>
                                                <input
                                                    type="password"
                                                    inputMode="numeric"
                                                    maxLength={4}
                                                    autoComplete="cc-csc"
                                                    value={uniCardCvc}
                                                    onChange={(e) => setUniCardCvc(formatCardCvc(e.target.value))}
                                                    placeholder="424"
                                                    disabled={switchBusy}
                                                    className="!border-black/20 dark:!border-white/20 focus:!border-[var(--sph-accent)] focus:outline-none"
                                                    required
                                                />
                                            </label>
                                        </div>
                                    </div>
                                )}

                                {uniPaymentMethod === 'spei' && (
                                    <div className="pricing-alt-box !border-black/15 dark:!border-white/15 !bg-[#EAEBEB] dark:!bg-[#11161c]">
                                        <p>
                                            <strong>CLABE de referencia:</strong> 6461 8012 3400 9876 54 (Transferencia SPEI)
                                        </p>
                                        <p>Se generará tu folio automático y tu nuevo plan de acceso quedará activo de inmediato.</p>
                                    </div>
                                )}

                                {uniPaymentMethod === 'oxxo' && (
                                    <div className="pricing-alt-box !border-black/15 dark:!border-white/15 !bg-[#EAEBEB] dark:!bg-[#11161c]">
                                        <p>
                                            <strong>Referencia OXXO:</strong> 9800-4920-1834-00
                                        </p>
                                        <p>Al confirmar se registrará el movimiento y se actualizará tu plan de acceso.</p>
                                    </div>
                                )}

                                {uniSwitchError && (
                                    <p className="pricing-checkout-error !bg-red-50 !border-red-300 !text-red-800 dark:!bg-red-500/15 dark:!border-red-400/40 dark:!text-red-300">
                                        {uniSwitchError}
                                    </p>
                                )}

                                <div className="pricing-checkout-modal__actions">
                                    <button
                                        type="submit"
                                        className="button"
                                        disabled={switchBusy || modalAvailableUnis.length === 0 || !newUniAreaId}
                                    >
                                        {switchBusy
                                            ? 'Aplicando cambio...'
                                            : `Confirmar Cambio por $${UNIVERSITY_SWITCH_FEE_MXN}.00 MXN`}
                                    </button>
                                    <Link
                                        to={`/precios?university=${newUniId}&area=${newUniAreaId}&mode=addon`}
                                        className="button button--ghost"
                                        onClick={closeUniversitySwitchModal}
                                    >
                                        Mejor agregar plan de acceso con 30% DTO
                                    </Link>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            )}
        </main>
    );
};

export default PaymentsHistory;
