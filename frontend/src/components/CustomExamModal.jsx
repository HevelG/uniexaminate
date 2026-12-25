import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Lock, Plus, RotateCcw, Search, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import {
    buildExaniExamAllocations,
    EXANI2_ENGLISH_ALLOCATION,
    EXANI2_MODULES_REQUIRED_QUESTIONS,
    EXANI2_SPECIFIC_MODULES,
    EXANI2_TOTAL_SCORED_QUESTIONS,
    EXANI2_TRANSVERSAL_ALLOCATIONS,
} from '../data/knowledgeAreas';

const getCustomExamPalette = (isDark) => {
    const border = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(31, 36, 43, 0.14)';
    const strongBorder = isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(31, 36, 43, 0.22)';
    return {
        border,
        strongBorder,
        dialogStyle: isDark
            ? {
                  '--sph-surface': '#161b22',
                  '--sph-surface-muted': '#11161c',
                  '--sph-divider': border,
                  backgroundColor: '#161b22',
                  borderColor: strongBorder,
                  boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.72)',
              }
            : {
                  '--sph-surface': '#F8F8F8',
                  '--sph-surface-muted': '#E1E2E2',
                  '--sph-divider': border,
                  backgroundColor: '#F8F8F8',
                  borderColor: strongBorder,
              },
        closeBtnStyle: isDark
            ? {
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  borderColor: strongBorder,
                  color: '#f5f5f5',
              }
            : {
                  backgroundColor: '#E1E2E2',
                  borderColor: strongBorder,
                  color: '#1f242b',
              },
        paneStyle: isDark
            ? { backgroundColor: '#11161c', borderColor: border }
            : { backgroundColor: '#EAEBEB', borderColor: border },
        rowStyle: isDark
            ? { backgroundColor: '#161b22', borderColor: border }
            : { backgroundColor: '#F8F8F8', borderColor: border },
        fixedRowStyle: isDark
            ? { backgroundColor: '#15181d', borderColor: border }
            : { backgroundColor: '#ffffff', borderColor: border },
        inputStyle: isDark
            ? { backgroundColor: '#0e1116', borderColor: strongBorder, color: '#f5f5f5' }
            : { backgroundColor: '#ffffff', borderColor: strongBorder, color: '#1f242b' },
        resetBtnStyle: isDark
            ? { backgroundColor: 'rgba(255, 255, 255, 0.07)', borderColor: strongBorder, color: '#d4d6d8' }
            : { backgroundColor: '#E1E2E2', borderColor: strongBorder, color: '#4b525e' },
        ghostBtnStyle: isDark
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
        badgeMutedStyle: isDark
            ? {
                  backgroundColor: 'rgba(255, 255, 255, 0.08)',
                  borderColor: border,
                  color: '#d4d6d8',
              }
            : {
                  backgroundColor: '#E1E2E2',
                  borderColor: border,
                  color: '#4b525e',
              },
        budget: {
            exact: {
                box: isDark
                    ? {
                          backgroundColor: 'rgba(var(--sph-primary-rgb), 0.12)',
                          borderColor: 'rgba(var(--sph-primary-rgb), 0.48)',
                      }
                    : {
                          backgroundColor: 'rgba(var(--sph-primary-rgb), 0.09)',
                          borderColor: 'rgba(var(--sph-primary-rgb), 0.36)',
                      },
                text: 'var(--sph-primary)',
                fill: isDark ? 'var(--sph-accent)' : 'var(--sph-primary)',
            },
            under: {
                box: isDark
                    ? {
                          backgroundColor: 'rgba(245, 158, 11, 0.12)',
                          borderColor: 'rgba(251, 191, 36, 0.48)',
                      }
                    : {
                          backgroundColor: 'rgba(217, 119, 6, 0.09)',
                          borderColor: 'rgba(217, 119, 6, 0.42)',
                      },
                text: isDark ? '#fcd34d' : '#92400e',
                fill: isDark ? '#f59e0b' : '#d97706',
            },
        },
    };
};

/**
 * Configurador oficial de EXANI-II:
 * Tronco Común fijo (90 reactivos: 30 × 3) + 2 módulos disciplinares de 24 (o Premedicina 48) = 138 reactivos.
 * Permite sumar opcionalmente los 30 reactivos diagnósticos de Inglés B1.
 */
const CustomExamModal = ({
    isOpen,
    onClose,
    selectedModules = [],
    includeEnglish = false,
    onChangeSelection,
    onResetBase,
    onLaunchCustomExam,
}) => {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const ui = getCustomExamPalette(isDark);
    const [searchQuery, setSearchQuery] = useState('');

    const chosenModuleObjects = useMemo(
        () =>
            selectedModules
                .map((id) => EXANI2_SPECIFIC_MODULES.find((mod) => mod.id === id))
                .filter(Boolean),
        [selectedModules]
    );

    const modulesQuestions = useMemo(
        () => chosenModuleObjects.reduce((sum, mod) => sum + mod.questions, 0),
        [chosenModuleObjects]
    );
    const remainingModuleQuestions = Math.max(0, EXANI2_MODULES_REQUIRED_QUESTIONS - modulesQuestions);
    const scoredTotal = 90 + modulesQuestions;
    const isReadyToLaunch = modulesQuestions === EXANI2_MODULES_REQUIRED_QUESTIONS;

    const filteredCatalogModules = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return EXANI2_SPECIFIC_MODULES;
        return EXANI2_SPECIFIC_MODULES.filter((mod) => mod.name.toLowerCase().includes(q));
    }, [searchQuery]);

    const handleClose = useCallback(() => {
        setSearchQuery('');
        onClose();
    }, [onClose]);

    useEffect(() => {
        if (!isOpen) return undefined;
        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                handleClose();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, handleClose]);

    if (!isOpen) return null;

    const handleToggleModule = (mod) => {
        const alreadySelected = selectedModules.includes(mod.id);
        if (alreadySelected) {
            onChangeSelection({
                selectedModules: selectedModules.filter((id) => id !== mod.id),
                includeEnglish,
            });
            return;
        }
        if (modulesQuestions + mod.questions > EXANI2_MODULES_REQUIRED_QUESTIONS) {
            return;
        }
        onChangeSelection({
            selectedModules: [...selectedModules, mod.id],
            includeEnglish,
        });
    };

    const handleToggleEnglish = () => {
        onChangeSelection({
            selectedModules,
            includeEnglish: !includeEnglish,
        });
    };

    const handleLaunch = () => {
        if (!isReadyToLaunch) return;
        const allocations = buildExaniExamAllocations(selectedModules, includeEnglish);
        setSearchQuery('');
        onLaunchCustomExam(allocations);
    };

    const progressPct = Math.min(100, Math.round((scoredTotal / EXANI2_TOTAL_SCORED_QUESTIONS) * 100));
    const statusKey = isReadyToLaunch ? 'exact' : 'under';
    const budgetTheme = ui.budget[statusKey];
    const remainingSlots = Math.floor(remainingModuleQuestions / 24);

    const statusMessage = isReadyToLaunch
        ? includeEnglish
            ? '138 con puntaje + 30 Inglés diagnóstico · Listo para iniciar'
            : 'Listo para iniciar'
        : remainingModuleQuestions === 48
          ? 'Elige 2 módulos de 24 reactivos o Premedicina (48).'
          : 'Elige 1 módulo específico más (24 reactivos).';

    return (
        <div className="qr-modal is-open" onClick={handleClose}>
            <div className="qr-modal__backdrop"></div>
            <div
                className="qr-modal__dialog custom-exam-modal"
                style={ui.dialogStyle}
                role="dialog"
                aria-modal="true"
                aria-label="Configurar Simulación EXANI-II"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="custom-exam-modal__header">
                    <div className="custom-exam-modal__top-bar">
                        <div className="custom-exam-modal__title-wrap">
                            <SlidersHorizontal
                                size={20}
                                className="custom-exam-modal__icon"
                                style={{ color: 'var(--sph-primary)' }}
                            />
                            <div>
                                <h3>Configurar Simulación</h3>
                                <p>EXANI-II · Tronco Común (90) + módulos de tu universidad (48)</p>
                            </div>
                        </div>

                        <div className="custom-exam-modal__top-actions">
                            {selectedModules.length > 0 && (
                                <button
                                    type="button"
                                    className="custom-exam-reset-btn hover:!border-[var(--sph-accent)]"
                                    style={ui.resetBtnStyle}
                                    onClick={onResetBase}
                                    title="Limpiar los módulos específicos elegidos"
                                >
                                    <RotateCcw size={14} />
                                    <span>Limpiar módulos</span>
                                </button>
                            )}
                            <button
                                type="button"
                                className="exam-player__close-btn hover:!border-red-500/60 hover:!text-red-600 dark:hover:!border-red-400/60 dark:hover:!text-red-300"
                                style={ui.closeBtnStyle}
                                onClick={handleClose}
                                aria-label="Cerrar configuración"
                            >
                                Cerrar
                            </button>
                        </div>
                    </div>

                    <div className={`custom-exam-budget ${isReadyToLaunch ? 'is-exact' : 'is-under'}`} style={budgetTheme.box}>
                        <div className="custom-exam-budget__top">
                            <strong>
                                {scoredTotal} / {EXANI2_TOTAL_SCORED_QUESTIONS} reactivos
                                {includeEnglish ? ' (+30 Inglés)' : ''}
                            </strong>
                            <span style={{ color: budgetTheme.text }}>{statusMessage}</span>
                        </div>
                        <div
                            className="custom-exam-budget__bar"
                            style={{
                                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(31, 36, 43, 0.14)',
                            }}
                        >
                            <div
                                className="custom-exam-budget__fill"
                                style={{ width: `${progressPct}%`, backgroundColor: budgetTheme.fill }}
                            />
                        </div>
                    </div>
                </div>

                <div className="custom-exam-modal__body">
                    <div className="custom-exam-pane" style={ui.paneStyle}>
                        <div className="custom-exam-pane__head">
                            <h4>Estructura EXANI-II ({scoredTotal} con puntaje)</h4>
                        </div>

                        <ul className="custom-exam-selected-list">
                            {EXANI2_TRANSVERSAL_ALLOCATIONS.map((item) => (
                                <li key={item.id} className="custom-exam-selected-row" style={ui.fixedRowStyle}>
                                    <div className="custom-exam-selected-row__info">
                                        <strong>{item.name}</strong>
                                    </div>
                                    <span className="custom-exam-count-pill" style={ui.badgeMutedStyle}>
                                        <Lock size={11} aria-hidden="true" />
                                        <span>{item.questions} reactivos</span>
                                    </span>
                                </li>
                            ))}

                            {chosenModuleObjects.map((mod) => (
                                <li key={mod.id} className="custom-exam-selected-row" style={ui.rowStyle}>
                                    <div className="custom-exam-selected-row__info">
                                        <strong>{mod.name}</strong>
                                    </div>
                                    <div className="custom-exam-module-actions">
                                        <span
                                            className="custom-exam-count-pill is-accent"
                                            style={{
                                                backgroundColor: 'var(--sph-pill-bg)',
                                                borderColor: 'var(--sph-pill-border)',
                                                color: 'var(--sph-primary)',
                                            }}
                                        >
                                            {mod.questions} reactivos
                                        </span>
                                        <button
                                            type="button"
                                            style={{
                                                backgroundColor: isDark ? 'rgba(239, 68, 68, 0.12)' : '#fef2f2',
                                                borderColor: isDark
                                                    ? 'rgba(248, 113, 113, 0.4)'
                                                    : 'rgba(220, 38, 38, 0.3)',
                                            }}
                                            className="custom-exam-remove-btn dark:!text-red-400 dark:hover:!bg-red-500/15 dark:hover:!border-red-400/60"
                                            aria-label={`Quitar módulo ${mod.name}`}
                                            title="Quitar módulo"
                                            onClick={() => handleToggleModule(mod)}
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </li>
                            ))}

                            {Array.from({ length: remainingSlots }).map((_, idx) => (
                                <li key={`slot-empty-${idx}`} className="custom-exam-slot-empty">
                                    <span>Módulo pendiente · 24 reactivos (elige a la derecha)</span>
                                </li>
                            ))}
                        </ul>

                        <label className="custom-exam-english-toggle" style={ui.rowStyle}>
                            <input
                                type="checkbox"
                                checked={includeEnglish}
                                onChange={handleToggleEnglish}
                                style={{ accentColor: 'var(--sph-primary)' }}
                            />
                            <span>
                                Incluir <strong>{EXANI2_ENGLISH_ALLOCATION.name}</strong> (+30 reactivos diagnósticos)
                            </span>
                        </label>
                    </div>

                    <div className="custom-exam-pane" style={ui.paneStyle}>
                        <div className="custom-exam-pane__head">
                            <h4>Módulos específicos ({EXANI2_SPECIFIC_MODULES.length})</h4>
                        </div>

                        <div className="custom-exam-search">
                            <Search size={15} className="custom-exam-search__icon" />
                            <input
                                type="text"
                                style={ui.inputStyle}
                                placeholder="Buscar módulo..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>

                        {filteredCatalogModules.length === 0 ? (
                            <p className="custom-exam-empty">No hay módulos que coincidan con la búsqueda.</p>
                        ) : (
                            <ul className="custom-exam-catalog-list">
                                {filteredCatalogModules.map((mod) => {
                                    const isSelected = selectedModules.includes(mod.id);
                                    const fitsRemaining = modulesQuestions + mod.questions <= EXANI2_MODULES_REQUIRED_QUESTIONS;
                                    const isDisabled = !isSelected && !fitsRemaining;
                                    return (
                                        <li key={mod.id} className="custom-exam-catalog-row" style={ui.rowStyle}>
                                            <div className="custom-exam-catalog-row__info">
                                                <span>{mod.name}</span>
                                                <small className="custom-exam-catalog-row__weight">
                                                    {mod.questions} reactivos
                                                    {mod.note ? ` · ${mod.note}` : ''}
                                                </small>
                                            </div>
                                            {isSelected ? (
                                                <button
                                                    type="button"
                                                    className="custom-exam-add-btn is-selected"
                                                    style={{
                                                        backgroundColor: 'var(--sph-pill-bg)',
                                                        borderColor: 'var(--sph-pill-border)',
                                                        color: 'var(--sph-primary)',
                                                    }}
                                                    onClick={() => handleToggleModule(mod)}
                                                >
                                                    <CheckCircle2 size={14} />
                                                    <span>Elegido</span>
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    disabled={isDisabled}
                                                    className="custom-exam-add-btn hover:!bg-[var(--sph-button-bg)] hover:!border-[var(--sph-button-bg)] hover:!text-white disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:!bg-transparent disabled:hover:!text-current"
                                                    style={{
                                                        borderColor: 'var(--sph-primary)',
                                                        color: 'var(--sph-primary)',
                                                    }}
                                                    onClick={() => handleToggleModule(mod)}
                                                >
                                                    <Plus size={14} />
                                                    <span>Elegir</span>
                                                </button>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>
                </div>

                <div className="custom-exam-modal__footer" style={{ borderTopColor: ui.border }}>
                    <button
                        type="button"
                        className="button button--ghost"
                        style={ui.ghostBtnStyle}
                        onClick={handleClose}
                    >
                        Guardar selección
                    </button>
                    <button
                        type="button"
                        className="button"
                        disabled={!isReadyToLaunch}
                        onClick={handleLaunch}
                    >
                        {isReadyToLaunch
                            ? 'Iniciar Simulación'
                            : `Faltan ${remainingModuleQuestions} reactivos de módulos`}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default CustomExamModal;
