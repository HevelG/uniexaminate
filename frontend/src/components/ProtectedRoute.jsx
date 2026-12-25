import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PrivacyConsentModal from './PrivacyConsentModal';

const ProtectedRoute = ({ children, view, label, isBlocked, courseName, resourceName, requiresPaid }) => {
    const { isAuthenticated, isLoading, user } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return null;
    }

    // MAINTENANCE NOTE (UNAUTHENTICATED ACCESS):
    // Evaluate authentication first so anonymous visitors are always prompted to log in
    // before checking plan/role entitlements.
    if (!isAuthenticated) {
        const origin = `${location.pathname}${location.search}${location.hash}`;
        const params = new URLSearchParams({
            view: view || 'default',
            label: label || '',
            origin
        });
        return <Navigate to={`/acceso-restringido?${params.toString()}`} replace />;
    }

    const hasVipAccess = Boolean(
        user &&
            (user.is_superuser ||
                user.is_staff ||
                user.role === 'mentor' ||
                user.role === 'dev' ||
                user.is_professor)
    );
    const isPaid = Boolean(user && user.is_paid);
    const resolvedLabel = resourceName || courseName || label || '';

    if (isBlocked && !hasVipAccess) {
        const params = new URLSearchParams({
            view: view || 'default',
            label: resolvedLabel,
            reason: 'construction'
        });
        return <Navigate to={`/acceso-restringido?${params.toString()}`} replace />;
    }

    if (requiresPaid && !isPaid && !hasVipAccess) {
        const params = new URLSearchParams({
            view: view || 'default',
            label: resolvedLabel,
            reason: 'premium'
        });
        return <Navigate to={`/acceso-restringido?${params.toString()}`} replace />;
    }

    // MAINTENANCE NOTE (TEACHER DASHBOARD ACCESS):
    // We block teacher dashboard access unless the user is whitelisted (VIP)
    // to show the "Request Access" variant to non-whitelisted users.
    const isTeacherDashboard = view === 'dashboard-teacher';
    if (isTeacherDashboard && !hasVipAccess) {
        const params = new URLSearchParams({
            view: view,
            label: label || '',
            reason: 'request-access'
        });
        return <Navigate to={`/acceso-restringido?${params.toString()}`} replace />;
    }

    return (
        <>
            <PrivacyConsentModal />
            {children}
        </>
    );
};

export default ProtectedRoute;
