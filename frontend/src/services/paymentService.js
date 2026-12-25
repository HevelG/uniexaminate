import api from './apiClient';

export const PLAN_PRICE_MAP = {
    'mensual-49': {
        code: 'mensual-49',
        name: 'Plan de acceso Mensual',
        total: 49,
        addonTotal: 34, // 30% DTO redondeado abajo ($34.30 -> $34)
        days: 30,
    },
    'semestral-249': {
        code: 'semestral-249',
        name: 'Plan de acceso Semestral',
        total: 249,
        addonTotal: 174, // 30% DTO redondeado abajo ($174.30 -> $174)
        days: 180,
    },
    'anual-469': {
        code: 'anual-469',
        name: 'Plan de acceso Anual',
        total: 469,
        addonTotal: 328, // 30% DTO redondeado abajo ($328.30 -> $328)
        days: 365,
    },
};

export const UNIVERSITY_SWITCH_FEE_MXN = 29;
export const ROUTE_CATALOG_LIST = [
    {
        universityId: 'unam',
        label: 'UNAM',
        areas: [
            { id: 'area-1', label: 'Área I · Ciencias Físico-Matemáticas e Ingenierías' },
            { id: 'area-2', label: 'Área II · Ciencias Biológicas, Químicas y de la Salud' },
            { id: 'area-3', label: 'Área III · Ciencias Sociales' },
            { id: 'area-4', label: 'Área IV · Humanidades y de las Artes' },
        ],
    },
    {
        universityId: 'ipn',
        label: 'IPN',
        areas: [
            { id: 'ipn-iycfm', label: 'Área 1 · Ingeniería y Ciencias Físico-Matemáticas (IyCFM)' },
            { id: 'ipn-cmb', label: 'Área 2 · Ciencias Médico-Biológicas (CMB)' },
            { id: 'ipn-csa', label: 'Área 3 · Ciencias Sociales y Administrativas (CSA)' },
        ],
    },
    {
        universityId: 'exani2',
        label: 'EXANI-II',
        areas: [
            { id: 'exani2-ing', label: 'Perfil Ingenierías y Exactas' },
            { id: 'exani2-salud', label: 'Perfil Ciencias de la Salud' },
            { id: 'exani2-sociales', label: 'Perfil Económico-Administrativo' },
            { id: 'exani2-humanidades', label: 'Perfil Humanidades y Artes' },
        ],
    },
];

// Total de opciones completas del catálogo: 4 UNAM + 3 IPN + 4 EXANI-II = 11 Rutas
export const MAX_ACTIVE_ROUTES = ROUTE_CATALOG_LIST.reduce((total, uni) => total + uni.areas.length, 0);
export const MAX_ADDON_ROUTES = Math.max(0, MAX_ACTIVE_ROUTES - 1);

export const getAreasForRouteUniversity = (universityId) => {
    const found = ROUTE_CATALOG_LIST.find((u) => u.universityId === universityId);
    return found ? found.areas : ROUTE_CATALOG_LIST[0].areas;
};

export const resolveRouteDisplayLabel = (universityId, areaId) => {
    const uni = ROUTE_CATALOG_LIST.find((u) => u.universityId === universityId);
    if (!uni) return `${universityId || ''} · ${areaId || ''}`;
    const area = uni.areas.find((a) => a.id === areaId);
    return `${uni.label} · ${area ? area.label : areaId}`;
};

export const userHasFullCatalogAccess = (user) => {
    if (!user) return false;
    if (typeof user.has_full_catalog_access === 'boolean') {
        return user.has_full_catalog_access;
    }
    if (
        user.is_paid_whitelist === true ||
        user.is_superuser ||
        user.is_staff ||
        user.role === 'mentor' ||
        user.role === 'dev' ||
        user.is_professor
    ) {
        return true;
    }
    return false;
};

export const hasRouteAccess = (user, universityId, areaId) => {
    if (!user) return false;
    if (userHasFullCatalogAccess(user)) return true;
    const routes = user.unlocked_routes || [];
    return routes.some(
        (r) =>
            r.university_id === universityId &&
            (!areaId || r.area_id === areaId)
    );
};

export const resolveProtectedGuideUrl = (rawPath) => {
    if (!rawPath) return '';
    if (rawPath.startsWith('http://') || rawPath.startsWith('https://')) return rawPath;
    const base = (api.defaults.baseURL || 'http://localhost:8000/api/v1').replace(/\/+$/, '');
    const relative = rawPath.replace(/^\/+guias\//, '').replace(/^\/+/, '');
    return `${base}/payments/guides/${relative}`;
};

export const computeMxnBreakdown = (totalMxn) => {
    const total = Number(totalMxn) || 0;
    const subtotal = Math.round((total / 1.16) * 100) / 100;
    const tax = Math.round((total - subtotal) * 100) / 100;
    return { subtotal, tax, total };
};

export const formatCardNumber = (value) => {
    const digits = String(value || '').replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
};

export const formatCardExpiry = (value) => {
    const raw = String(value || '');
    const fourDigitYearMatch = raw.match(/^\s*(\d{1,2})\s*\/\s*20(\d{2})\s*$/);
    if (fourDigitYearMatch) {
        const month = fourDigitYearMatch[1].padStart(2, '0');
        return `${month}/${fourDigitYearMatch[2]}`;
    }
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    if (digits.length <= 2) return digits;
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
};

export const formatCardCvc = (value) => String(value || '').replace(/\D/g, '').slice(0, 4);

export const detectCardBrand = (digits) => {
    if (digits.startsWith('5')) return 'Mastercard';
    if (digits.startsWith('3')) return 'Amex';
    return 'Visa';
};

export const getCardExpiryError = (value) => {
    const expiry = String(value || '').trim();
    const expiryMatch = expiry.match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
    if (!expiryMatch) {
        return 'Usa formato MM/AA para la vigencia (mes 01 a 12).';
    }
    const expMonth = Number(expiryMatch[1]);
    const expYear = 2000 + Number(expiryMatch[2]);
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    if (expYear < currentYear || (expYear === currentYear && expMonth < currentMonth)) {
        return 'La vigencia de la tarjeta no puede estar vencida.';
    }
    return '';
};

export const validateCardInputs = ({ cardHolder, cardNumber, cardExpiry, cardCvc }) => {
    const holder = String(cardHolder || '').trim();
    const digits = String(cardNumber || '').replace(/\D/g, '');
    const expiry = String(cardExpiry || '').trim();
    const cvcDigits = String(cardCvc || '').replace(/\D/g, '');

    if (holder.length < 3) {
        return { error: 'Ingresa el nombre completo del titular.' };
    }
    if (digits.length < 15) {
        return { error: 'Ingresa los 15 o 16 dígitos de la tarjeta.' };
    }
    const expiryError = getCardExpiryError(expiry);
    if (expiryError) {
        return { error: expiryError };
    }
    if (cvcDigits.length < 3 || cvcDigits.length > 4) {
        return { error: 'Ingresa un código CVC numérico de 3 o 4 dígitos.' };
    }

    return {
        error: '',
        card_holder: holder,
        card_last4: digits.slice(-4),
        card_brand: detectCardBrand(digits),
    };
};

const FIELD_ERROR_LABELS = {
    primary_route: 'Plan de acceso principal',
    addon_routes: 'Planes de acceso adicionales',
    plan_code: 'Plan seleccionado',
    checkout_mode: 'Modalidad de compra',
    new_university_id: 'Universidad de destino',
    new_area_id: 'Área seleccionada',
    payment_method: 'Método de pago',
    card_holder: 'Titular de la tarjeta',
    card_last4: 'Últimos 4 dígitos de la tarjeta',
    card_brand: 'Marca de la tarjeta',
};

const normalizeDrfMessage = (rawMessage, fieldKey = '') => {
    const text = String(rawMessage || '').trim();
    if (!text) return '';
    const prefix = FIELD_ERROR_LABELS[fieldKey] ? `${FIELD_ERROR_LABELS[fieldKey]}: ` : '';
    if (/this field is required/i.test(text) || /may not be null/i.test(text) || /may not be blank/i.test(text)) {
        return prefix ? `Falta completar ${FIELD_ERROR_LABELS[fieldKey].toLowerCase()}.` : 'Completa los campos obligatorios para continuar.';
    }
    if (/is not a valid choice/i.test(text)) {
        return prefix ? `${prefix}la opción elegida no es válida.` : 'La opción seleccionada no es válida.';
    }
    if (/ensure this field has no more than/i.test(text)) {
        return prefix ? `${prefix}excede la longitud permitida.` : 'Uno de los campos excede la longitud permitida.';
    }
    if (/expected a dictionary/i.test(text) || /expected a list/i.test(text)) {
        return prefix ? `${prefix}formato de datos inválido.` : 'Verifica los datos enviados e intenta nuevamente.';
    }
    return text;
};

const findFirstErrorString = (node, fieldKey = '') => {
    if (!node) return '';
    if (typeof node === 'string') return normalizeDrfMessage(node, fieldKey);
    if (Array.isArray(node)) {
        for (const item of node) {
            const found = findFirstErrorString(item, fieldKey);
            if (found) return found;
        }
        return '';
    }
    if (typeof node === 'object') {
        for (const [key, val] of Object.entries(node)) {
            const nextKey = FIELD_ERROR_LABELS[key] ? key : fieldKey;
            const found = findFirstErrorString(val, nextKey);
            if (found) return found;
        }
    }
    return '';
};

export const extractApiErrorMessage = (err, fallback = 'No se pudo completar la operación.') => {
    const data = err?.response?.data;
    if (!data) return err?.message || fallback;
    if (typeof data === 'string') {
        const trimmed = data.trim();
        if (!trimmed || trimmed.startsWith('<')) return fallback;
        return normalizeDrfMessage(trimmed) || fallback;
    }
    const priorityKeys = [
        'detail',
        'non_field_errors',
        'primary_route',
        'addon_routes',
        'plan_code',
        'checkout_mode',
        'new_university_id',
        'new_area_id',
        'payment_method',
        'card_holder',
        'card_last4',
        'card_brand',
    ];
    for (const key of priorityKeys) {
        if (data[key] !== undefined) {
            const found = findFirstErrorString(data[key], key);
            if (found) return found;
        }
    }
    return findFirstErrorString(data) || fallback;
};

export const submitSandboxCheckout = async (payload) => {
    const response = await api.post('/payments/checkout/', payload);
    return response.data;
};

export const getPaymentsHistory = async () => {
    const response = await api.get('/payments/history/');
    return response.data;
};

export const switchRouteArea = async (routeId, newAreaId) => {
    const response = await api.post(`/payments/routes/${routeId}/switch-area/`, {
        new_area_id: newAreaId,
    });
    return response.data;
};

export const switchRouteUniversity = async (routeId, payload) => {
    const response = await api.post(`/payments/routes/${routeId}/switch-university/`, payload);
    return response.data;
};

export const assignRouteSlot = async (payload) => {
    const response = await api.post('/payments/routes/assign/', payload);
    return response.data;
};

export const formatDateTimeMx = (isoString) => {
    if (!isoString) return '—';
    const dt = new Date(isoString);
    if (Number.isNaN(dt.getTime())) return '—';
    return dt.toLocaleDateString('es-MX', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

export const downloadReceiptText = (tx, userEmail = '') => {
    if (!tx) return;
    const routesText =
        Array.isArray(tx.routes_summary) && tx.routes_summary.length > 0
            ? tx.routes_summary
                  .map((r) => `  - ${r.label}${r.is_addon ? ' (Add-on 30% DTO)' : ''}`)
                  .join('\n')
            : null;

    const lines = [
        '==================================================',
        '         UniEXAMínate · Comprobante de Pago       ',
        '==================================================',
        `Folio:             ${tx.folio}`,
        `Concepto:          ${tx.kind_label || tx.plan_name}`,
        `Modalidad:         ${tx.is_sandbox ? 'Demostración (activación sin cargo real)' : 'Activa'}`,
        `Fecha emisión:     ${formatDateTimeMx(tx.created_at)}`,
        userEmail ? `Cuenta:            ${userEmail}` : null,
        '--------------------------------------------------',
        `Plan / Movimiento: ${tx.plan_name} (${tx.duration_days} días)`,
        routesText ? `Accesos incluidos:\n${routesText}` : null,
        `Método de pago:    ${tx.method_label || tx.payment_method}`,
        tx.payment_details ? `Referencia:        ${tx.payment_details}` : null,
        `Vigencia desde:    ${formatDateTimeMx(tx.starts_at)}`,
        `Vigencia hasta:    ${formatDateTimeMx(tx.expires_at)}`,
        '--------------------------------------------------',
        `Subtotal:          $${Number(tx.subtotal_mxn).toFixed(2)} ${tx.currency || 'MXN'}`,
        `IVA (16%):         $${Number(tx.tax_mxn).toFixed(2)} ${tx.currency || 'MXN'}`,
        `Total pagado:      $${Number(tx.total_mxn).toFixed(2)} ${tx.currency || 'MXN'}`,
        `Estatus:           ${tx.status_label || tx.status}`,
        '==================================================',
    ]
        .filter(Boolean)
        .join('\n');

    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Comprobante_UniEXAMinate_${tx.folio}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};
