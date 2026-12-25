import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Layers, TrendingUp } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

const getSuiteHeaderStyles = (isDark) => ({
    headerVars: isDark
        ? {
              '--sph-divider': 'rgba(255, 255, 255, 0.14)',
          }
        : {
              '--sph-divider': 'rgba(31, 36, 43, 0.14)',
          },
    activePillStyle: isDark
        ? {
              backgroundColor: 'var(--sph-button-bg)',
              color: '#ffffff',
              borderColor: 'rgba(var(--proximity-glow-rgb), 0.55)',
              boxShadow: '0 8px 20px rgba(var(--proximity-glow-rgb), 0.28)',
          }
        : {
              backgroundColor: 'var(--sph-primary)',
              color: '#ffffff',
              borderColor: 'transparent',
              boxShadow: '0 8px 20px rgba(var(--sph-primary-rgb), 0.25)',
          },
    inactiveTabStyle: isDark
        ? {
              backgroundColor: 'var(--sph-surface)',
              color: 'var(--sph-text-secondary)',
              borderColor: 'rgba(255, 255, 255, 0.16)',
          }
        : {
              backgroundColor: 'var(--sph-surface)',
              color: 'var(--sph-text-secondary)',
              borderColor: 'rgba(31, 36, 43, 0.18)',
          },
});

/**
 * Encabezado unificado para Simulador y Práctica, Recursos y Guías, y Dashboard.
 */
const SimulatorSuiteHeader = ({
    title,
    activeSection = 'simuladores',
    onSelectSimuladores,
    onSelectRecursos,
}) => {
    const { theme, palette } = useTheme();
    const isDark = theme === 'dark';
    const { headerVars, activePillStyle, inactiveTabStyle } = getSuiteHeaderStyles(isDark);

    const isSimuladoresActive = activeSection === 'simuladores';
    const isRecursosActive = activeSection === 'recursos';
    const isDashboardActive = activeSection === 'dashboard';

    return (
        <div className="propedeutico-suite-header" style={headerVars} data-palette={palette} data-theme={theme}>
            <section className="propedeutico-hero">
                <h1 className="propedeutico-hero__title">{title}</h1>
            </section>

            <nav className="propedeutico-tabs" aria-label="Secciones del simulador">
                {onSelectSimuladores ? (
                    <button
                        type="button"
                        onClick={onSelectSimuladores}
                        className={`propedeutico-tab ${isSimuladoresActive ? 'is-active' : ''}`}
                        style={isSimuladoresActive ? activePillStyle : inactiveTabStyle}
                        aria-pressed={isSimuladoresActive}
                    >
                        <Layers size={18} />
                        <span>Simulador y Práctica</span>
                    </button>
                ) : (
                    <Link
                        to="/simulador"
                        className={`propedeutico-tab ${isSimuladoresActive ? 'is-active' : ''}`}
                        style={isSimuladoresActive ? activePillStyle : inactiveTabStyle}
                    >
                        <Layers size={18} />
                        <span>Simulador y Práctica</span>
                    </Link>
                )}

                {onSelectRecursos ? (
                    <button
                        type="button"
                        onClick={onSelectRecursos}
                        className={`propedeutico-tab ${isRecursosActive ? 'is-active' : ''}`}
                        style={isRecursosActive ? activePillStyle : inactiveTabStyle}
                        aria-pressed={isRecursosActive}
                    >
                        <BookOpen size={18} />
                        <span>Recursos y Guías</span>
                    </button>
                ) : (
                    <Link
                        to="/simulador?tab=recursos"
                        className={`propedeutico-tab ${isRecursosActive ? 'is-active' : ''}`}
                        style={isRecursosActive ? activePillStyle : inactiveTabStyle}
                    >
                        <BookOpen size={18} />
                        <span>Recursos y Guías</span>
                    </Link>
                )}

                {isDashboardActive ? (
                    <button
                        type="button"
                        className="propedeutico-tab is-active"
                        style={activePillStyle}
                        aria-pressed="true"
                    >
                        <TrendingUp size={18} />
                        <span>Dashboard</span>
                    </button>
                ) : (
                    <Link
                        to="/dashboard"
                        className="propedeutico-tab"
                        style={inactiveTabStyle}
                    >
                        <TrendingUp size={18} />
                        <span>Dashboard</span>
                    </Link>
                )}
            </nav>
        </div>
    );
};

export default SimulatorSuiteHeader;
