import { Atom, Compass, Layers, Palette, HeartPulse, Scale } from 'lucide-react';

export const AREA_ICONS = {
    'area-1': Atom,
    'area-2': HeartPulse,
    'area-3': Scale,
    'area-4': Palette,
};

export const UNIVERSITY_ICONS = {
    unam: Layers,
    ipn: Atom,
    exani2: Compass,
};

export const GUIDE_AREA_ICONS = {
    ...AREA_ICONS,
    'ipn-iycfm': Atom,
    'ipn-cmb': HeartPulse,
    'ipn-csa': Scale,
    'exani2-ing': Atom,
    'exani2-salud': HeartPulse,
    'exani2-sociales': Scale,
    'exani2-humanidades': Palette,
};

export const getSimuladorPalette = (isDark) => ({
    pageVars: isDark
        ? {
              '--sph-divider': 'rgba(255, 255, 255, 0.14)',
          }
        : {
              '--sph-divider': 'rgba(31, 36, 43, 0.14)',
          },
    cardBorder: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(31, 36, 43, 0.14)',
    activeCardVars: isDark
        ? {
              '--sph-divider': 'rgba(var(--sph-primary-rgb), 0.58)',
              boxShadow:
                  '0 14px 30px rgba(var(--proximity-glow-rgb), 0.16), 0 0 0 1px rgba(var(--sph-primary-rgb), 0.35)',
          }
        : {
              '--sph-divider': 'rgba(var(--sph-primary-rgb), 0.45)',
              boxShadow:
                  '0 12px 28px rgba(var(--proximity-glow-rgb), 0.14), 0 0 0 1px rgba(var(--sph-primary-rgb), 0.25)',
          },
    activePillStyle: isDark
        ? {
              backgroundColor: 'var(--sph-button-bg)',
              color: '#ffffff',
              borderColor: 'var(--sph-pill-border)',
          }
        : {
              backgroundColor: 'var(--sph-button-bg)',
              color: '#ffffff',
              borderColor: 'transparent',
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
    inactiveBadgeStyle: isDark
        ? {
              backgroundColor: 'var(--sph-surface-muted)',
              color: 'var(--sph-text-secondary)',
              borderColor: 'rgba(255, 255, 255, 0.16)',
          }
        : {
              backgroundColor: 'var(--sph-bg)',
              color: 'var(--sph-text-secondary)',
              borderColor: 'rgba(31, 36, 43, 0.16)',
          },
    routeUnlockedStyle: {
        backgroundColor: 'var(--sph-pill-bg)',
        borderColor: 'var(--sph-pill-border)',
        color: 'var(--sph-primary)',
    },
    routeLockedStyle: isDark
        ? {
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              borderColor: 'rgba(255, 255, 255, 0.2)',
              color: 'var(--sph-text-secondary)',
          }
        : {
              backgroundColor: 'rgba(31, 36, 43, 0.08)',
              borderColor: 'rgba(31, 36, 43, 0.22)',
              color: 'var(--sph-text-secondary)',
          },
    ghostButtonStyle: isDark
        ? {
              color: 'var(--sph-text)',
              borderColor: 'rgba(255, 255, 255, 0.24)',
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
          }
        : {
              color: 'var(--sph-primary)',
              borderColor: 'rgba(var(--sph-primary-rgb), 0.42)',
              backgroundColor: 'rgba(var(--sph-primary-rgb), 0.04)',
          },
    modeBoxStyle: isDark
        ? {
              backgroundColor: 'var(--sph-surface-muted)',
              borderColor: 'rgba(255, 255, 255, 0.14)',
          }
        : {
              backgroundColor: 'var(--sph-bg)',
              borderColor: 'rgba(31, 36, 43, 0.14)',
          },
    highlightModeBoxStyle: isDark
        ? {
              background: 'linear-gradient(180deg, rgba(var(--proximity-glow-rgb), 0.14) 0%, var(--sph-surface-muted) 100%)',
              borderColor: 'rgba(var(--sph-primary-rgb), 0.45)',
          }
        : {
              background: 'linear-gradient(180deg, rgba(var(--proximity-glow-rgb), 0.09) 0%, var(--sph-bg) 100%)',
              borderColor: 'rgba(var(--sph-primary-rgb), 0.38)',
          },
    modalDialogStyle: isDark
        ? {
              backgroundColor: 'var(--sph-surface)',
              borderColor: 'rgba(255, 255, 255, 0.18)',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.72)',
          }
        : {
              backgroundColor: 'var(--sph-surface)',
              borderColor: 'rgba(31, 36, 43, 0.18)',
          },
    modalCloseStyle: isDark
        ? {
              backgroundColor: 'var(--sph-button-bg)',
              color: '#ffffff',
              border: '1px solid var(--sph-pill-border)',
          }
        : {
              backgroundColor: 'var(--sph-button-bg)',
              color: '#ffffff',
          },
    routeDividerStyle: {
        background:
            'linear-gradient(90deg, transparent 0%, rgba(var(--sph-primary-rgb), 0.42) 18%, rgba(var(--proximity-glow-rgb), 0.62) 50%, rgba(var(--sph-primary-rgb), 0.42) 82%, transparent 100%)',
    },
});
