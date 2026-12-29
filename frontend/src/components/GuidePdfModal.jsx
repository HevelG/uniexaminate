import React, { useEffect } from 'react';
import { BookOpen, FileText } from 'lucide-react';
import CustomPDFViewer from './CustomPDFViewer';
import { getAreaResources, getSubjectGuideResource, resolveGuideLinkTarget } from '../data/knowledgeAreas';

/**
 * Modal visor de guías PDF de UniEXAMínate.
 * Incluye selector rápido para alternar entre la guía completa, el compendio
 * bibliográfico y las fichas individuales por asignatura del área activa.
 */
const GuidePdfModal = ({ resource, area, areaResources, onSelectResource, onClose }) => {
    useEffect(() => {
        if (!resource) return undefined;
        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [resource, onClose]);

    if (!resource) return null;

    const generalGuide = areaResources?.generalGuide?.pdfUrl ? areaResources.generalGuide : null;
    const fullGuide = areaResources?.guides?.find((g) => g.id === 'guia-area' && g.pdfUrl);
    const fullBib = areaResources?.references?.find((r) => r.id === 'bib-area' && r.pdfUrl);
    const subjects = area?.subjects || [];
    const isExani2 = area?.universityId === 'exani2' || String(resource.pdfUrl || '').includes('exani-ii');
    const usesThreeTierGuides = Boolean(generalGuide);

    const activeSubjectValue = resource.id?.startsWith('subj-') ? resource.id.replace('subj-', '') : '';

    return (
        <div className="qr-modal is-open guide-pdf-modal-wrap" onClick={onClose}>
            <div className="qr-modal__backdrop"></div>
            <div
                className="qr-modal__dialog guide-pdf-modal !p-3 sm:!p-4 !gap-2.5 !border-black/15 dark:!border-white/15 ring-1 ring-black/5 dark:ring-white/10"
                onClick={(e) => e.stopPropagation()}
            >
                <button type="button" className="qr-modal__close" onClick={onClose} aria-label="Cerrar visor PDF">
                    &times;
                </button>

                <div className="guide-pdf-modal__header !items-center !gap-2">
                    <div className="guide-pdf-modal__title-wrap !items-center !gap-2.5">
                        <FileText
                            size={20}
                            className="guide-pdf-modal__icon !mt-0"
                            style={{ color: 'var(--sph-primary)' }}
                        />
                        <div>
                            <span
                                className="propedeutico-detail__eyebrow !text-[10.5px] !leading-none block"
                                style={{ color: 'var(--sph-primary)' }}
                            >
                                {area?.number || 'Guía de Estudio'}
                            </span>
                            <h3 className="!text-base !leading-tight !mt-0.5">{resource.title}</h3>
                        </div>
                    </div>

                    {areaResources?.hasCompiledGuides && (
                        <div className="guide-pdf-modal__switcher" aria-label="Documentos del área">
                            {generalGuide && (
                                <button
                                    type="button"
                                    className={`guide-pdf-modal__pill ${
                                        resource.id === generalGuide.id
                                            ? 'is-active !text-white'
                                            : '!border-black/15 dark:!border-white/20 !text-[var(--sph-text-primary)] hover:!border-[var(--sph-accent)]'
                                    }`}
                                    style={
                                        resource.id === generalGuide.id
                                            ? {
                                                  backgroundColor: 'var(--sph-button-bg)',
                                                  borderColor: 'var(--sph-button-bg)',
                                                  color: '#ffffff',
                                              }
                                            : undefined
                                    }
                                    onClick={() =>
                                        onSelectResource({
                                            id: generalGuide.id,
                                            title: generalGuide.title,
                                            pdfUrl: generalGuide.pdfUrl,
                                            fileName: generalGuide.fileName,
                                        })
                                    }
                                >
                                    <BookOpen size={14} />
                                    <span>Guía General</span>
                                </button>
                            )}

                            {fullGuide && (
                                <button
                                    type="button"
                                    className={`guide-pdf-modal__pill ${
                                        resource.id === fullGuide.id
                                            ? 'is-active !text-white'
                                            : '!border-black/15 dark:!border-white/20 !text-[var(--sph-text-primary)] hover:!border-[var(--sph-accent)]'
                                    }`}
                                    style={
                                        resource.id === fullGuide.id
                                            ? {
                                                  backgroundColor: 'var(--sph-button-bg)',
                                                  borderColor: 'var(--sph-button-bg)',
                                                  color: '#ffffff',
                                              }
                                            : undefined
                                    }
                                    onClick={() =>
                                        onSelectResource({
                                            id: fullGuide.id,
                                            title: fullGuide.title,
                                            pdfUrl: fullGuide.pdfUrl,
                                            fileName: fullGuide.fileName,
                                        })
                                    }
                                >
                                    <FileText size={14} />
                                    <span>{usesThreeTierGuides ? 'Guía del Área' : 'Guía Completa'}</span>
                                </button>
                            )}

                            {fullBib && (
                                <button
                                    type="button"
                                    className={`guide-pdf-modal__pill ${
                                        resource.id === fullBib.id
                                            ? 'is-active !text-white'
                                            : '!border-black/15 dark:!border-white/20 !text-[var(--sph-text-primary)] hover:!border-[var(--sph-accent)]'
                                    }`}
                                    style={
                                        resource.id === fullBib.id
                                            ? {
                                                  backgroundColor: 'var(--sph-button-bg)',
                                                  borderColor: 'var(--sph-button-bg)',
                                                  color: '#ffffff',
                                              }
                                            : undefined
                                    }
                                    onClick={() =>
                                        onSelectResource({
                                            id: fullBib.id,
                                            title: fullBib.title,
                                            pdfUrl: fullBib.pdfUrl,
                                            fileName: fullBib.fileName,
                                        })
                                    }
                                >
                                    <span>Solo Bibliografía</span>
                                </button>
                            )}

                            <select
                                className="guide-pdf-modal__select !border-black/15 dark:!border-white/20 focus:!border-[var(--sph-accent)] focus:outline-none"
                                aria-label="Abrir guía por materia"
                                value={activeSubjectValue}
                                onChange={(e) => {
                                    const subj = subjects.find((s) => s.id === e.target.value);
                                    const subjRes = getSubjectGuideResource(area, subj);
                                    if (subjRes) {
                                        onSelectResource(subjRes);
                                    }
                                }}
                            >
                                <option value="">
                                    {usesThreeTierGuides ? 'Ir a Guía por Materia...' : 'Ir a ficha de asignatura...'}
                                </option>
                                {subjects.map((subj) => (
                                    <option key={subj.id} value={subj.id}>
                                        {subj.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                </div>

                <div className="guide-pdf-modal__body !border-black/15 dark:!border-white/15">
                    <CustomPDFViewer
                        pdfUrl={resource.pdfUrl}
                        initialPage={resource.initialPage || 1}
                        onInternalGuideLink={(targetPath) => {
                            const target = resolveGuideLinkTarget(targetPath, area);
                            if (!target) return;
                            if (target.targetArea) {
                                onSelectResource(target, {
                                    universityId: target.targetArea.universityId,
                                    areaId: target.targetArea.id,
                                    area: target.targetArea,
                                    areaResources: getAreaResources(target.targetArea),
                                });
                                return;
                            }
                            onSelectResource(target);
                        }}
                    />
                </div>
            </div>
        </div>
    );
};

export default GuidePdfModal;
