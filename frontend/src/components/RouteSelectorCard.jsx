import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Compass,
    Layers,
    Lock,
    Plus,
    RefreshCw,
} from 'lucide-react';
import GlowCard from './GlowCard';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
    getGuideCatalogForUniversity,
    GUIDE_UNIVERSITIES,
    mapBaseAreaToGuideAreaId,
    mapGuideAreaToBaseAreaId,
} from '../data/knowledgeAreas';
import {
    assignRouteSlot,
    extractApiErrorMessage,
    hasRouteAccess,
    MAX_ACTIVE_ROUTES,
    userHasFullCatalogAccess,
} from '../services/paymentService';
import {
    getSimuladorPalette,
    GUIDE_AREA_ICONS,
    UNIVERSITY_ICONS,
} from '../utils/simuladorPalette';

const CompactRouteChip = ({
    badgeText,
    badgeColor,
    title,
    icon,
    iconColor,
    isActive,
    isUnlocked,
    isBlockedSelection,
    isMutedOwned,
    blockedLabel,
    unlockedLabel,
    onSelect,
    ui,
}) => {
    const ChipIcon = icon;
    if (isBlockedSelection) {
        return (
            <div
                className={`propedeutico-route-chip is-locked-nonselectable${isMutedOwned ? ' is-owned-muted' : ''}`}
                aria-disabled="true"
            >
                <div className="propedeutico-route-chip__head">
                    <span className="propedeutico-area-card__badge" style={ui.inactiveBadgeStyle}>
                        {badgeText}
                    </span>
                    <span className="propedeutico-route-chip__lock" style={ui.routeLockedStyle}>
                        <Lock size={12} />
                        <span>{blockedLabel || 'Bloqueada'}</span>
                    </span>
                </div>
                <div className="propedeutico-route-chip__title">{title}</div>
            </div>
        );
    }

    return (
        <button
            type="button"
            onClick={onSelect}
            data-proximity-glow
            data-proximity-radius="210"
            className={`propedeutico-route-chip proximity-border-glow${isActive ? ' is-active' : ''}`}
            style={isActive ? ui.activeCardVars : undefined}
        >
            <div className="propedeutico-route-chip__head">
                <span
                    className="propedeutico-area-card__badge"
                    style={
                        isActive
                            ? ui.activePillStyle
                            : badgeColor
                              ? { ...ui.inactiveBadgeStyle, color: badgeColor }
                              : ui.inactiveBadgeStyle
                    }
                >
                    {badgeText}
                </span>
                {isActive ? (
                    <span
                        className="propedeutico-route-status propedeutico-route-status--compact is-unlocked"
                        style={ui.routeUnlockedStyle}
                    >
                        <CheckCircle2 size={11} />
                        <span>{isUnlocked ? 'Seleccionada · Activa' : 'Seleccionada'}</span>
                    </span>
                ) : isUnlocked ? (
                    <span
                        className="propedeutico-route-status propedeutico-route-status--compact is-unlocked"
                        style={ui.routeUnlockedStyle}
                    >
                        <CheckCircle2 size={11} />
                        <span>{unlockedLabel || 'Plan activo'}</span>
                    </span>
                ) : (
                    <ChipIcon size={17} style={{ color: iconColor }} aria-hidden="true" />
                )}
            </div>
            <div className="propedeutico-route-chip__title">{title}</div>
        </button>
    );
};

const ROUTE_CARD_COLLAPSE_EVENT = 'eu:route-card-collapsed-sync';

const getCollapseStorageKey = (userId) =>
    `eu:route-card-collapsed:${userId ? String(userId) : 'guest'}`;

const readCollapsedPreference = (userId) => {
    try {
        return window.localStorage.getItem(getCollapseStorageKey(userId)) === '1';
    } catch {
        return false;
    }
};

/**
 * Selector y administrador unificado de Planes de Acceso (UNAM · IPN · EXANI-II).
 * Sincronizado entre Simulador, Recursos y Guías y Dashboard mediante activeRouteStorage.
 */
const RouteSelectorCard = ({
    ariaContextLabel = 'Plan de Acceso',
    selectedUniversityId = 'unam',
    selectedAreaId = 'area-1',
    onSelectRoute,
    hasExplicitUniChoice: explicitUniProp,
    hasExplicitAreaChoice: explicitAreaProp,
    className = '',
}) => {
    const { isAuthenticated, user, updateUser, refreshUser } = useAuth();
    const { theme, setActiveUniversity } = useTheme();
    const isDark = theme === 'dark';
    const ui = useMemo(() => getSimuladorPalette(isDark), [isDark]);

    const [isRouteSelectorOpen, setIsRouteSelectorOpen] = useState(false);
    const [extraDraftCount, setExtraDraftCount] = useState(0);
    const [openDraftNumber, setOpenDraftNumber] = useState(null);
    const [draftSelections, setDraftSelections] = useState({});
    const [isAssigningRoute, setIsAssigningRoute] = useState(false);
    const [routeAssignError, setRouteAssignError] = useState('');
    const [collapseSyncVersion, setCollapseSyncVersion] = useState(0);

    useEffect(() => {
        const handleSync = () => setCollapseSyncVersion((prev) => prev + 1);
        window.addEventListener(ROUTE_CARD_COLLAPSE_EVENT, handleSync);
        return () => window.removeEventListener(ROUTE_CARD_COLLAPSE_EVENT, handleSync);
    }, []);

    const unlockedRoutes = useMemo(() => user?.unlocked_routes || [], [user?.unlocked_routes]);
    const activeUserRoutes = unlockedRoutes;
    const pendingRouteSlots = useMemo(() => user?.pending_route_slots || [], [user?.pending_route_slots]);
    const totalEntitledSlotsCount = activeUserRoutes.length + pendingRouteSlots.length;
    const hasFullVipCatalog = userHasFullCatalogAccess(user);
    const hasPendingSlots = Boolean(isAuthenticated && user && !hasFullVipCatalog && pendingRouteSlots.length > 0);
    const hasAnyRouteOrVip = Boolean(isAuthenticated && user && (hasFullVipCatalog || activeUserRoutes.length > 0));
    const isAccountRouteLockedMode = Boolean(hasAnyRouteOrVip && !hasFullVipCatalog);

    const activeGuideUniversityMeta =
        GUIDE_UNIVERSITIES.find((u) => u.id === selectedUniversityId) || GUIDE_UNIVERSITIES[0];
    const guideAreasList = getGuideCatalogForUniversity(selectedUniversityId);
    const activeGuideArea =
        guideAreasList.find((item) => item.id === selectedAreaId) || guideAreasList[0];

    const canCollapseCard = !hasFullVipCatalog && activeUserRoutes.length > 0;
    const isCardCollapsed = collapseSyncVersion >= 0 && readCollapsedPreference(user?.id);
    const isCardCompactView = canCollapseCard && isCardCollapsed;

    const activeGuideAreaId = activeGuideArea.id;
    const matchedSelectedRouteIndex = activeUserRoutes.findIndex(
        (r) => r.university_id === selectedUniversityId && activeGuideAreaId === r.area_id
    );
    const primaryRouteIndex = activeUserRoutes.findIndex((r) => r.is_primary);
    const collapsedSelectedIndex =
        activeUserRoutes.length === 0
            ? -1
            : matchedSelectedRouteIndex >= 0
              ? matchedSelectedRouteIndex
              : primaryRouteIndex >= 0
                ? primaryRouteIndex
                : 0;

    const handleToggleCardCollapse = () => {
        if (!canCollapseCard) return;
        const next = !isCardCollapsed;
        try {
            window.localStorage.setItem(getCollapseStorageKey(user?.id), next ? '1' : '0');
        } catch {
            // Ignora errores de almacenamiento restringido
        }
        setCollapseSyncVersion((prev) => prev + 1);
        window.dispatchEvent(new CustomEvent(ROUTE_CARD_COLLAPSE_EVENT));
    };

    const hasExplicitUniChoice =
        typeof explicitUniProp === 'boolean' ? explicitUniProp : hasAnyRouteOrVip || Boolean(selectedUniversityId);
    const hasExplicitAreaChoice =
        typeof explicitAreaProp === 'boolean' ? explicitAreaProp : hasAnyRouteOrVip || Boolean(selectedAreaId);

    const canSelectExistingRoutes = hasFullVipCatalog || activeUserRoutes.length > 0;
    const selectedToggleLabel = isRouteSelectorOpen
        ? 'Ocultar'
        : canSelectExistingRoutes
          ? `${activeGuideUniversityMeta.label} · ${activeGuideArea.shortBadge || activeGuideArea.number}`
          : 'Sin planes activos';
    const buyRoutesHref = totalEntitledSlotsCount > 0 ? '/precios?mode=addon' : '/precios';
    const maxRemainingDrafts = Math.max(0, MAX_ACTIVE_ROUTES - activeUserRoutes.length);
    const visiblePendingRowsCount = hasFullVipCatalog
        ? 0
        : activeUserRoutes.length === 0
          ? Math.min(MAX_ACTIVE_ROUTES, Math.max(1, 1 + extraDraftCount))
          : Math.min(maxRemainingDrafts, extraDraftCount);
    const pendingSlotNumbers = Array.from(
        { length: visiblePendingRowsCount },
        (_, idx) => activeUserRoutes.length + idx + 1
    );
    const totalDisplayedSlots = activeUserRoutes.length + pendingSlotNumbers.length;
    const canAddMoreDraftSlots = totalDisplayedSlots < MAX_ACTIVE_ROUTES;

    const isAreaUnlockedForUni = (universityId, areaId) =>
        Boolean(isAuthenticated && hasRouteAccess(user, universityId, areaId));

    const handleToggleMainRouteSelector = () => {
        if (!canSelectExistingRoutes) return;
        setRouteAssignError('');
        setIsRouteSelectorOpen((prev) => {
            const next = !prev;
            if (next) setOpenDraftNumber(null);
            return next;
        });
    };

    const handleToggleDraftSlot = (slotNumber) => {
        setRouteAssignError('');
        setIsRouteSelectorOpen(false);
        setOpenDraftNumber((prev) => (prev === slotNumber ? null : slotNumber));
    };

    const handleStartNewRoute = () => {
        if (!canAddMoreDraftSlots) return;
        setRouteAssignError('');
        setIsRouteSelectorOpen(false);
        setExtraDraftCount((prev) => prev + 1);
    };

    const extractEventPoint = (event) => {
        if (event && Number.isFinite(event.clientX) && Number.isFinite(event.clientY) && (event.clientX > 0 || event.clientY > 0)) {
            return { x: event.clientX, y: event.clientY };
        }
        return null;
    };

    const handleSelectDraftUni = (slotNumber, uniId, event = null) => {
        setRouteAssignError('');
        setDraftSelections((prev) => ({
            ...prev,
            [slotNumber]: { uniId, areaId: '' },
        }));
        if (!hasAnyRouteOrVip && uniId) {
            setActiveUniversity(uniId, extractEventPoint(event));
        }
    };

    const handleSelectDraftArea = (slotNumber, areaId) => {
        setRouteAssignError('');
        setDraftSelections((prev) => ({
            ...prev,
            [slotNumber]: { ...(prev[slotNumber] || {}), areaId },
        }));
    };

    const handleSelectActiveUserRoute = (universityId, areaId, event = null) => {
        if (isAccountRouteLockedMode && !isAreaUnlockedForUni(universityId, areaId)) {
            return;
        }
        const originPoint = extractEventPoint(event);
        setRouteAssignError('');
        setIsRouteSelectorOpen(false);
        setActiveUniversity(universityId, originPoint);
        if (typeof onSelectRoute === 'function') {
            onSelectRoute(universityId, areaId, originPoint);
        }
    };

    const handleSelectVipUniversity = (universityId, event = null) => {
        const nextAreas = getGuideCatalogForUniversity(universityId);
        const unlockedInUni = unlockedRoutes.find((r) => r.university_id === universityId);
        const baseAreaId = mapGuideAreaToBaseAreaId(activeGuideArea.id);
        const nextAreaId = hasAnyRouteOrVip
            ? unlockedInUni && nextAreas.some((a) => a.id === unlockedInUni.area_id)
                ? unlockedInUni.area_id
                : mapBaseAreaToGuideAreaId(universityId, baseAreaId)
            : '';
        const originPoint = extractEventPoint(event);
        setRouteAssignError('');
        setActiveUniversity(universityId, originPoint);
        if (typeof onSelectRoute === 'function') {
            onSelectRoute(universityId, nextAreaId || nextAreas[0]?.id || 'area-1', originPoint);
        }
    };

    const handleSelectVipArea = (guideAreaId) => {
        if (isAccountRouteLockedMode && !isAreaUnlockedForUni(selectedUniversityId, guideAreaId)) {
            return;
        }
        setRouteAssignError('');
        if (typeof onSelectRoute === 'function') {
            onSelectRoute(selectedUniversityId, guideAreaId);
        }
    };

    const handleAssignRouteSlot = async (universityId, areaId, slotNumber = null) => {
        if (isAssigningRoute || !universityId || !areaId) return;
        setRouteAssignError('');
        setIsAssigningRoute(true);
        try {
            const res = await assignRouteSlot({
                university_id: universityId,
                area_id: areaId,
            });
            if (res?.user) {
                updateUser(res.user);
            } else if (typeof refreshUser === 'function') {
                await refreshUser();
            }
            if (typeof onSelectRoute === 'function') {
                onSelectRoute(universityId, areaId);
            }
            setActiveUniversity(universityId);
            setIsRouteSelectorOpen(false);
            setOpenDraftNumber(null);
            setExtraDraftCount((prev) => (activeUserRoutes.length === 0 ? prev : Math.max(0, prev - 1)));
            if (slotNumber !== null) {
                setDraftSelections((prev) => {
                    const next = { ...prev };
                    delete next[slotNumber];
                    return next;
                });
            }
        } catch (err) {
            setRouteAssignError(extractApiErrorMessage(err, 'No se pudo activar el plan de acceso seleccionado.'));
        } finally {
            setIsAssigningRoute(false);
        }
    };

    const cleanAriaSuffix = ariaContextLabel.replace(/\s+/g, '-');

    return (
        <GlowCard
            tagName="section"
            data-proximity-glow
            data-proximity-radius="320"
            className={`propedeutico-route-switcher proximity-border-glow${
                isRouteSelectorOpen ? ' is-open' : ''
            }${canCollapseCard ? ' has-collapse-toggle' : ''}${
                isCardCompactView ? ' is-card-collapsed' : ''
            }${className ? ` ${className}` : ''}`}
            style={{
                ...ui.pageVars,
                '--sph-divider': ui.cardBorder,
            }}
            aria-label={`Selector de universidad y área para ${ariaContextLabel}`}
        >
            {canCollapseCard && (
                <button
                    type="button"
                    data-proximity-glow
                    data-proximity-radius="150"
                    className="propedeutico-route-switcher__toggle propedeutico-route-switcher__collapse-btn proximity-border-glow"
                    style={ui.inactiveTabStyle}
                    aria-expanded={!isCardCompactView}
                    title={
                        isCardCompactView
                            ? 'Mostrar todos mis planes de acceso y opciones'
                            : 'Ocultar y dejar solo el plan de acceso seleccionado'
                    }
                    onClick={handleToggleCardCollapse}
                >
                    {isCardCompactView ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
                    <span>{isCardCompactView ? 'Ver planes' : 'Ocultar'}</span>
                </button>
            )}

            {/* SECCIÓN 1: Estado de planes de acceso disponibles y botón Adquirir plan (o Selector VIP) */}
            {hasFullVipCatalog ? (
                <div className="propedeutico-route-switcher__bar">
                    <div className="propedeutico-route-switcher__top-left">
                        <div className="propedeutico-route-switcher__top-row">
                            <span
                                className="propedeutico-route-switcher__section-label"
                                style={{ color: 'var(--sph-primary)' }}
                            >
                                Plan de Acceso Seleccionado
                            </span>
                            <button
                                type="button"
                                className="propedeutico-route-switcher__toggle is-active-route"
                                style={ui.routeUnlockedStyle}
                                aria-expanded={isRouteSelectorOpen}
                                aria-controls={`propedeutico-route-panel-${cleanAriaSuffix}`}
                                onClick={handleToggleMainRouteSelector}
                            >
                                <CheckCircle2 size={14} aria-hidden="true" />
                                <span>{selectedToggleLabel}</span>
                                <ChevronDown size={15} className="propedeutico-route-switcher__chevron" />
                            </button>
                        </div>
                        <div className="propedeutico-route-switcher__title-row">
                            <strong>{activeGuideUniversityMeta.label}</strong>
                            <span aria-hidden="true">·</span>
                            <span>{activeGuideArea.shortTitle}</span>
                        </div>
                    </div>

                    <div className="propedeutico-route-switcher__avail-stack">
                        <span className="propedeutico-route-switcher__avail-text">
                            Plan de Acceso por Asignar:{' '}
                            <strong style={{ color: 'var(--sph-primary)' }}>Ilimitados</strong>
                        </span>
                    </div>
                </div>
            ) : (
                !isCardCompactView && (
                    <div className="propedeutico-route-switcher__bar propedeutico-route-switcher__bar--centered">
                        <div className="propedeutico-route-switcher__avail-stack">
                            <span className="propedeutico-route-switcher__avail-text">
                                {pendingRouteSlots.length === 1
                                    ? 'Plan de Acceso por Asignar:'
                                    : 'Planes de Acceso por Asignar:'}{' '}
                                <strong style={{ color: 'var(--sph-primary)' }}>{pendingRouteSlots.length}</strong>
                            </span>
                            <Link to={buyRoutesHref} className="propedeutico-route-switcher__buy-btn">
                                <span>Adquirir Plan de Acceso</span>
                            </Link>
                        </div>
                    </div>
                )
            )}

            {/* Panel desplegable de Plan de Acceso Seleccionado (solo acceso VIP/catálogo completo) */}
            {hasFullVipCatalog && canSelectExistingRoutes && (
                <div
                    id={`propedeutico-route-panel-${cleanAriaSuffix}`}
                    className="propedeutico-route-switcher__panel"
                >
                    <div className="propedeutico-route-switcher__panel-inner">
                        <div className="propedeutico-route-switcher__notice">
                            <span>
                                {hasFullVipCatalog
                                    ? 'Cuenta con acceso total: selecciona cualquier universidad y área para trabajar.'
                                    : activeUserRoutes.length > 1
                                      ? 'Elige en un clic con cuál de tus planes de acceso activos deseas trabajar ahora.'
                                      : 'Este es el plan de acceso vinculado a tu cuenta.'}
                            </span>
                            {isAccountRouteLockedMode && (
                                <Link
                                    to="/historial-pagos"
                                    className="propedeutico-route-switcher__swap-link"
                                    style={{ color: 'var(--sph-primary)' }}
                                >
                                    <RefreshCw size={13} />
                                    <span>Cambiar mi universidad o área</span>
                                </Link>
                            )}
                        </div>

                        <div className="propedeutico-route-switcher__group">
                            <span className="propedeutico-route-switcher__group-label">
                                Selecciona la universidad de tu interés
                            </span>
                            <div className="propedeutico-route-grid propedeutico-route-grid--unis">
                                {GUIDE_UNIVERSITIES.map((uni) => {
                                    const UniIcon = UNIVERSITY_ICONS[uni.id] || Layers;
                                    const isActiveUni = hasExplicitUniChoice && uni.id === selectedUniversityId;
                                    return (
                                        <CompactRouteChip
                                            key={uni.id}
                                            badgeText={uni.label}
                                            title={uni.fullName}
                                            icon={UniIcon}
                                            iconColor="var(--sph-primary)"
                                            isActive={isActiveUni}
                                            isUnlocked
                                            onSelect={(e) => handleSelectVipUniversity(uni.id, e)}
                                            ui={ui}
                                        />
                                    );
                                })}
                            </div>
                        </div>

                        <div
                            className={`propedeutico-route-switcher__areas-collapse${
                                hasExplicitUniChoice ? ' is-open' : ''
                            }`}
                        >
                            <div className="propedeutico-route-switcher__areas-collapse-inner">
                                <div className="propedeutico-route-switcher__group">
                                    <span className="propedeutico-route-switcher__group-label">
                                        Selecciona el Área de tu interés
                                    </span>
                                    <div className="propedeutico-route-grid propedeutico-route-grid--areas">
                                        {guideAreasList.map((guideArea) => {
                                            const AreaIcon = GUIDE_AREA_ICONS[guideArea.id] || Compass;
                                            const isActiveArea =
                                                hasExplicitAreaChoice && guideArea.id === activeGuideArea.id;
                                            const areaAccent =
                                                (isDark ? guideArea.accentColorDark : guideArea.accentColorLight) ||
                                                guideArea.accentColor ||
                                                'var(--sph-primary)';
                                            return (
                                                <CompactRouteChip
                                                    key={guideArea.id}
                                                    badgeText={guideArea.shortBadge || guideArea.number}
                                                    badgeColor={areaAccent}
                                                    title={guideArea.shortTitle}
                                                    icon={AreaIcon}
                                                    iconColor={isActiveArea ? 'var(--sph-primary)' : areaAccent}
                                                    isActive={isActiveArea}
                                                    isUnlocked
                                                    onSelect={() => handleSelectVipArea(guideArea.id)}
                                                    ui={ui}
                                                />
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* SECCIÓN 2 y 3: Rutas configuradas, slots pendientes y botón Nueva Ruta */}
            {!hasFullVipCatalog && (
                <>
                    {!isCardCompactView && (
                        <div
                            className="propedeutico-route-switcher__green-divider"
                            style={ui.routeDividerStyle}
                            aria-hidden="true"
                        />
                    )}

                    <div className="propedeutico-route-switcher__slots-section">
                        {routeAssignError && (
                            <div className="propedeutico-route-switcher__error-banner" role="alert">
                                {routeAssignError}
                            </div>
                        )}

                        {(isCardCompactView && collapsedSelectedIndex >= 0
                            ? [{ route: activeUserRoutes[collapsedSelectedIndex], idx: collapsedSelectedIndex }]
                            : activeUserRoutes.map((route, idx) => ({ route, idx }))
                        ).map(({ route, idx }) => {
                            const routeUniMeta = GUIDE_UNIVERSITIES.find((u) => u.id === route.university_id);
                            const routeCatalog = getGuideCatalogForUniversity(route.university_id);
                            const routeAreaObj = routeCatalog.find((a) => a.id === route.area_id);
                            const isCurrentSelected =
                                isCardCompactView ||
                                (selectedUniversityId === route.university_id &&
                                    activeGuideArea.id === route.area_id);
                            return (
                                <div
                                    key={route.id || `${route.university_id}-${route.area_id}`}
                                    className="propedeutico-route-switcher__slot-row"
                                >
                                    <div className="propedeutico-route-switcher__slot-info">
                                        <span className="propedeutico-route-switcher__slot-title">
                                            Plan de acceso {idx + 1}
                                        </span>
                                        <strong className="propedeutico-route-switcher__slot-subtitle">
                                            {routeUniMeta?.label || route.university_id} ·{' '}
                                            {routeAreaObj?.shortTitle || route.route_label || route.area_id}
                                        </strong>
                                    </div>
                                    <div className="propedeutico-route-switcher__slot-actions">
                                        {isCurrentSelected ? (
                                            <span
                                                className="propedeutico-route-switcher__toggle is-selected-route"
                                                style={ui.routeUnlockedStyle}
                                            >
                                                <CheckCircle2 size={15} />
                                                <span>Seleccionado</span>
                                            </span>
                                        ) : (
                                            <button
                                                type="button"
                                                data-proximity-glow
                                                data-proximity-radius="150"
                                                className="propedeutico-route-switcher__toggle proximity-border-glow"
                                                style={ui.inactiveTabStyle}
                                                onClick={(e) =>
                                                    handleSelectActiveUserRoute(route.university_id, route.area_id, e)
                                                }
                                            >
                                                <span>Seleccionar</span>
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}

                        {!isCardCompactView &&
                            pendingSlotNumbers.map((slotNumber, idx) => {
                            const draft = draftSelections[slotNumber] || {};
                            const draftUniId = draft.uniId || '';
                            const draftAreaId = draft.areaId || '';
                            const isDraftOpen = openDraftNumber === slotNumber;
                            const isAnimatedNewSlot = idx > 0 || activeUserRoutes.length > 0;
                            const selectedDraftUniMeta = draftUniId
                                ? GUIDE_UNIVERSITIES.find((u) => u.id === draftUniId) || null
                                : null;
                            const draftAreasList = draftUniId ? getGuideCatalogForUniversity(draftUniId) : [];
                            const selectedDraftAreaObj =
                                draftAreaId && draftAreasList.length > 0
                                    ? draftAreasList.find((a) => a.id === draftAreaId) || null
                                    : null;

                            return (
                                <div
                                    key={`pending-slot-${slotNumber}`}
                                    className={`propedeutico-route-switcher__slot-pending${
                                        isDraftOpen ? ' is-add-open' : ''
                                    }${isAnimatedNewSlot ? ' is-entering' : ''}`}
                                >
                                    <div className="propedeutico-route-switcher__slot-collapse-inner">
                                        <div className="propedeutico-route-switcher__slot-row">
                                            <div className="propedeutico-route-switcher__slot-info">
                                                <span className="propedeutico-route-switcher__slot-title">
                                                    Plan de acceso {slotNumber}
                                                </span>
                                                <strong className="propedeutico-route-switcher__slot-subtitle">
                                                    {selectedDraftUniMeta && selectedDraftAreaObj
                                                        ? `${selectedDraftUniMeta.label} · ${selectedDraftAreaObj.shortTitle}`
                                                        : 'Elige tu universidad y área para comenzar'}
                                                </strong>
                                            </div>
                                            <div className="propedeutico-route-switcher__slot-actions">
                                                <button
                                                    type="button"
                                                    data-proximity-glow
                                                    data-proximity-radius="150"
                                                    className="propedeutico-route-switcher__toggle proximity-border-glow"
                                                    style={ui.routeUnlockedStyle}
                                                    aria-expanded={isDraftOpen}
                                                    aria-controls={`propedeutico-add-route-panel-${slotNumber}-${cleanAriaSuffix}`}
                                                    onClick={() => handleToggleDraftSlot(slotNumber)}
                                                >
                                                    <span>{isDraftOpen ? 'Ocultar' : 'Elegir examen'}</span>
                                                    <ChevronDown
                                                        size={15}
                                                        className="propedeutico-route-switcher__add-chevron"
                                                    />
                                                </button>
                                            </div>
                                        </div>

                                        <div
                                            id={`propedeutico-add-route-panel-${slotNumber}-${cleanAriaSuffix}`}
                                            className="propedeutico-route-switcher__add-panel"
                                        >
                                            <div className="propedeutico-route-switcher__add-panel-inner">
                                                <div className="propedeutico-route-switcher__group">
                                                    <span className="propedeutico-route-switcher__group-label">
                                                        Selecciona la universidad para el Plan de acceso {slotNumber}
                                                    </span>
                                                    <div className="propedeutico-route-grid propedeutico-route-grid--unis">
                                                        {GUIDE_UNIVERSITIES.map((uni) => {
                                                            const UniIcon = UNIVERSITY_ICONS[uni.id] || Layers;
                                                            const uniCatalog = getGuideCatalogForUniversity(uni.id);
                                                            const hasRemainingArea = uniCatalog.some(
                                                                (a) => !isAreaUnlockedForUni(uni.id, a.id)
                                                            );
                                                            return (
                                                                <CompactRouteChip
                                                                    key={`assign-uni-${slotNumber}-${uni.id}`}
                                                                    badgeText={uni.label}
                                                                    title={uni.fullName}
                                                                    icon={UniIcon}
                                                                    iconColor="var(--sph-primary)"
                                                                    isActive={draftUniId === uni.id}
                                                                    isUnlocked={false}
                                                                    isBlockedSelection={!hasRemainingArea}
                                                                    isMutedOwned={!hasRemainingArea}
                                                                    blockedLabel="Todas activas"
                                                                    onSelect={(e) => handleSelectDraftUni(slotNumber, uni.id, e)}
                                                                    ui={ui}
                                                                />
                                                            );
                                                        })}
                                                    </div>
                                                </div>

                                                <div
                                                    className={`propedeutico-route-switcher__areas-collapse${
                                                        draftUniId ? ' is-open' : ''
                                                    }`}
                                                >
                                                    <div className="propedeutico-route-switcher__areas-collapse-inner">
                                                        <div className="propedeutico-route-switcher__group">
                                                            <span className="propedeutico-route-switcher__group-label">
                                                                Selecciona el Área de tu interés
                                                            </span>
                                                            <div className="propedeutico-route-grid propedeutico-route-grid--areas">
                                                                {draftAreasList.map((guideArea) => {
                                                                    const AreaIcon =
                                                                        GUIDE_AREA_ICONS[guideArea.id] || Compass;
                                                                    const isAlreadyOwned = isAreaUnlockedForUni(
                                                                        draftUniId,
                                                                        guideArea.id
                                                                    );
                                                                    const isAddSelected =
                                                                        draftAreaId === guideArea.id;
                                                                    const areaAccent =
                                                                        (isDark
                                                                            ? guideArea.accentColorDark
                                                                            : guideArea.accentColorLight) ||
                                                                        guideArea.accentColor ||
                                                                        'var(--sph-primary)';
                                                                    return (
                                                                        <CompactRouteChip
                                                                            key={`assign-area-${slotNumber}-${guideArea.id}`}
                                                                            badgeText={
                                                                                guideArea.shortBadge || guideArea.number
                                                                            }
                                                                            badgeColor={areaAccent}
                                                                            title={guideArea.shortTitle}
                                                                            icon={AreaIcon}
                                                                            iconColor={
                                                                                isAddSelected
                                                                                    ? 'var(--sph-primary)'
                                                                                    : areaAccent
                                                                            }
                                                                            isActive={isAddSelected}
                                                                            isUnlocked={false}
                                                                            isBlockedSelection={isAlreadyOwned}
                                                                            isMutedOwned={isAlreadyOwned}
                                                                            blockedLabel="Ya activa"
                                                                            onSelect={() =>
                                                                                handleSelectDraftArea(
                                                                                    slotNumber,
                                                                                    guideArea.id
                                                                                )
                                                                            }
                                                                            ui={ui}
                                                                        />
                                                                    );
                                                                })}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {selectedDraftUniMeta && selectedDraftAreaObj && (
                                                    <div className="propedeutico-route-switcher__add-confirm">
                                                        <div className="propedeutico-route-switcher__add-copy">
                                                            <span className="propedeutico-route-switcher__add-hint">
                                                                {hasPendingSlots ? (
                                                                    <>
                                                                        Plan de acceso {slotNumber} elegido:{' '}
                                                                        <strong>
                                                                            {selectedDraftUniMeta.label} ·{' '}
                                                                            {selectedDraftAreaObj.shortTitle}
                                                                        </strong>
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        No tienes planes de acceso por asignar. Adquiere
                                                                        uno para activar{' '}
                                                                        <strong>
                                                                            {selectedDraftUniMeta.label} ·{' '}
                                                                            {selectedDraftAreaObj.shortTitle}
                                                                        </strong>
                                                                        .
                                                                    </>
                                                                )}
                                                            </span>
                                                            {selectedDraftAreaObj.description && (
                                                                <p className="propedeutico-route-switcher__add-desc">
                                                                    {selectedDraftAreaObj.description}
                                                                </p>
                                                            )}
                                                        </div>
                                                        {hasPendingSlots ? (
                                                            <button
                                                                type="button"
                                                                disabled={isAssigningRoute}
                                                                className="propedeutico-route-switcher__buy-btn"
                                                                onClick={() =>
                                                                    handleAssignRouteSlot(
                                                                        draftUniId,
                                                                        draftAreaId,
                                                                        slotNumber
                                                                    )
                                                                }
                                                            >
                                                                <span>
                                                                    {isAssigningRoute
                                                                        ? 'Activando acceso...'
                                                                        : `Confirmar Plan de acceso ${slotNumber}`}
                                                                </span>
                                                            </button>
                                                        ) : (
                                                            <Link
                                                                to={buyRoutesHref}
                                                                className="propedeutico-route-switcher__buy-btn"
                                                            >
                                                                <span>Adquirir Plan de Acceso</span>
                                                            </Link>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {!isCardCompactView && (
                        <>
                            <div
                                className="propedeutico-route-switcher__green-divider"
                                style={ui.routeDividerStyle}
                                aria-hidden="true"
                            />

                            {/* SECCIÓN 3: Botón "Nuevo Plan de Acceso" centrado */}
                            <div className="propedeutico-route-switcher__footer-section">
                                <button
                                    type="button"
                                    disabled={!canAddMoreDraftSlots}
                                    title={
                                        !canAddMoreDraftSlots
                                            ? `Máximo ${MAX_ACTIVE_ROUTES} planes de acceso simultáneos`
                                            : 'Agregar espacio para otro plan de acceso'
                                    }
                                    className="propedeutico-route-switcher__buy-btn"
                                    onClick={handleStartNewRoute}
                                >
                                    <Plus size={15} />
                                    <span>
                                        {canAddMoreDraftSlots
                                            ? 'Nuevo Plan de Acceso'
                                            : `Máximo ${MAX_ACTIVE_ROUTES} Planes`}
                                    </span>
                                </button>
                            </div>
                        </>
                    )}
                </>
            )}
        </GlowCard>
    );
};

export default RouteSelectorCard;
