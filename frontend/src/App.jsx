import React, { Suspense, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import ScrollToTop from './components/ScrollToTop';
import useIdleTimeout from './hooks/useIdleTimeout';
import useProximityGlow from './hooks/useProximityGlow';

import Header from './components/Header';
import Footer from './components/Footer';
import ErrorBoundary from './components/ErrorBoundary';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import { useAuth } from './context/AuthContext';
import { resolveHouseFromUser, useTheme } from './context/ThemeContext';
import lazyWithRetry from './utils/lazyWithRetry';

const Register = lazyWithRetry(() => import('./pages/Register'), 'register');
const AccountPage = lazyWithRetry(() => import('./pages/AccountPage'), 'account');
const Pricing = lazyWithRetry(() => import('./pages/Pricing'), 'pricing');
const Simulador = lazyWithRetry(() => import('./pages/Simulador'), 'simulador');
const Dashboard = lazyWithRetry(() => import('./pages/Dashboard'), 'dashboard');
const StudentDashboard = lazyWithRetry(() => import('./pages/StudentDashboard'), 'student-dashboard');
const TeacherDashboard = lazyWithRetry(() => import('./pages/TeacherDashboard'), 'teacher-dashboard');
const AccessDenied = lazyWithRetry(() => import('./pages/AccessDenied'), 'access-denied');
const PaymentsHistory = lazyWithRetry(() => import('./pages/PaymentsHistory'), 'payments-history');
const Contacto_soporte = lazyWithRetry(() => import('./pages/Contacto_soporte'), 'contacto-soporte');
const Suggestions = lazyWithRetry(() => import('./pages/Suggestions'), 'suggestions');
const ConfirmEmail = lazyWithRetry(() => import('./pages/ConfirmEmail'), 'confirm-email');
const ResetPassword = lazyWithRetry(() => import('./pages/ResetPassword'), 'reset-password');
const TermsAndConditions = lazyWithRetry(() => import('./pages/TermsAndConditions'), 'terms');
const PrivacyPolicy = lazyWithRetry(() => import('./pages/PrivacyPolicy'), 'privacy');
const NotFound = lazyWithRetry(() => import('./pages/NotFound'), 'not-found');

const RouteLoadingFallback = () => (
  <div className="route-loading-fallback" role="status" aria-live="polite">
    <div className="route-loading-fallback__spinner" aria-hidden="true" />
    <span>Cargando sección...</span>
  </div>
);

function App() {
  useIdleTimeout();
  useProximityGlow();
  const location = useLocation();
  const { isAuthenticated, user, isLoading: authLoading } = useAuth();
  const { themeNotice, themePulse, setActiveUniversity } = useTheme();

  useEffect(() => {
    const params = new URLSearchParams(location.search || '');
    let urlUni = String(params.get('university') || '').trim().toLowerCase();
    if (!urlUni && params.get('origin')) {
      try {
        const originSearch = String(params.get('origin')).split('?')[1] || '';
        const originParams = new URLSearchParams(originSearch);
        urlUni = String(originParams.get('university') || '').trim().toLowerCase();
      } catch {
        urlUni = '';
      }
    }

    if (location.pathname === '/' && !urlUni) {
      setActiveUniversity('base', null, { announce: true });
      return;
    }

    if (urlUni === 'unam' || urlUni === 'ipn' || urlUni === 'exani2') {
      setActiveUniversity(urlUni, null, { announce: true });
      return;
    }

    if (
      !authLoading &&
      isAuthenticated &&
      user &&
      (location.pathname === '/simulador' || location.pathname.startsWith('/dashboard'))
    ) {
      const userHouse = resolveHouseFromUser(user);
      if (userHouse && userHouse !== 'base') {
        setActiveUniversity(userHouse, null, { announce: true });
      }
    }
  }, [location.pathname, location.search, authLoading, isAuthenticated, user, setActiveUniversity]);

  return (
    <div className="app-container">
      <ScrollToTop />
      {themePulse && (
        <div
          key={themePulse.id}
          className="theme-pulse-overlay"
          style={{ '--pulse-x': themePulse.x, '--pulse-y': themePulse.y }}
          aria-hidden="true"
        >
          <span className="theme-pulse-bar" />
          <span className="theme-pulse-ring theme-pulse-ring--outer" />
          <span className="theme-pulse-ring theme-pulse-ring--inner" />
        </div>
      )}
      {themeNotice && (
        <div
          key={themeNotice.timestamp}
          className="theme-house-toast"
          role="status"
          aria-live="polite"
        >
          <span className="theme-house-toast__dot" aria-hidden="true" />
          <span>{themeNotice.shortLabel}</span>
        </div>
      )}
      <Header />
      <div className="app-main">
        <ErrorBoundary>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route
                path="/simulador"
                element={
                  <ProtectedRoute view="simulador" label="Simulador">
                    <Simulador />
                  </ProtectedRoute>
                }
              />
              <Route path="/propedeutico" element={<Navigate to="/simulador" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route
                path="/dashboard_student"
                element={
                  <ProtectedRoute view="dashboard-student" label="Dashboard Estudiante">
                    <StudentDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard_teacher"
                element={
                  <ProtectedRoute view="dashboard-teacher" label="Panel Docente">
                    <TeacherDashboard />
                  </ProtectedRoute>
                }
              />
              <Route path="/precios" element={<Pricing />} />
              <Route path="/register" element={<Register />} />
              <Route path="/cuenta" element={<AccountPage />} />
              <Route path="/acceso-restringido" element={<AccessDenied />} />
              <Route path="/confirm-email" element={<ConfirmEmail />} />
              <Route path="/password-reset" element={<ResetPassword />} />
              <Route path="/historial-pagos" element={<PaymentsHistory />} />
              <Route path="/Contacto_soporte" element={<Contacto_soporte />} />
              <Route path="/contacto-soporte" element={<Navigate to="/Contacto_soporte" replace />} />
              <Route path="/Sugerencias" element={<Suggestions />} />
              <Route path="/sugerencias" element={<Navigate to="/Sugerencias" replace />} />
              <Route path="/terminos" element={<TermsAndConditions />} />
              <Route path="/privacidad" element={<PrivacyPolicy />} />

              {/* Redirecciones de rutas comunes */}
              <Route path="/about" element={<Navigate to="/#who-we-are" replace />} />
              <Route path="/about-us" element={<Navigate to="/#who-we-are" replace />} />
              <Route path="/who-we-are" element={<Navigate to="/#who-we-are" replace />} />
              <Route path="/quienes-somos" element={<Navigate to="/#who-we-are" replace />} />
              <Route path="/nosotros" element={<Navigate to="/#who-we-are" replace />} />

              {/* Ruta comodín para cualquier URL no mapeada */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </div>
      <Footer />
    </div>
  );
}

export default App;
