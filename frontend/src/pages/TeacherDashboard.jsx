import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    AlertCircle,
    CheckCircle2,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
    Download,
    Edit3,
    Filter,
    FolderPlus,
    Layers,
    Search,
    Trash2,
    Users,
    X,
} from 'lucide-react';
import GlowCard from '../components/GlowCard';
import SimulatorSuiteHeader from '../components/SimulatorSuiteHeader';
import PsychometricRadarChart from '../components/dashboard/PsychometricRadarChart';
import ScoreProgressionChart from '../components/dashboard/ScoreProgressionChart';
import StudyHeatmap42 from '../components/dashboard/StudyHeatmap42';
import { useTheme } from '../context/ThemeContext';
import {
    assignStudentsGroup,
    createGroup,
    deleteGroup,
    getStudentDetailForTeacher,
    getStudentsProgressForTeacher,
    renameGroup,
} from '../services/examDashboardService';
import {
    buildCsvAndDownload,
    computeEquivalentScore,
    extractApiErrorMessage,
    formatShortDate,
    resolveGoalAreaLabel,
    resolveUniversityLabel,
} from '../data/examDashboardConfig';

const PAGE_SIZE = 25;

const TeacherDashboard = () => {
    const { theme, palette } = useTheme();
    const [cohortData, setCohortData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Filtros y paginación
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedGroupId, setSelectedGroupId] = useState('all');
    const [selectedExamId, setSelectedExamId] = useState('all');
    const [onlyAtRisk, setOnlyAtRisk] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);

    // Ordenamiento
    const [sortField, setSortField] = useState('average_score_pct');
    const [sortAsc, setSortAsc] = useState(false);

    // Selección múltiple y fila inspeccionada bajo demanda (FERPA)
    const [selectedStudentIds, setSelectedStudentIds] = useState([]);
    const [expandedStudentId, setExpandedStudentId] = useState(null);
    const [studentDetailsById, setStudentDetailsById] = useState({});
    const [loadingDetailId, setLoadingDetailId] = useState(null);
    const [detailErrorById, setDetailErrorById] = useState({});

    // Modales y feedback de Grupo
    const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
    const [newGroupName, setNewGroupName] = useState('');
    const [isRenameGroupOpen, setIsRenameGroupOpen] = useState(false);
    const [renameGroupName, setRenameGroupName] = useState('');
    const [deleteGroupTarget, setDeleteGroupTarget] = useState(null);
    const [groupFeedback, setGroupFeedback] = useState('');
    const [actionNotice, setActionNotice] = useState(null);
    const [bulkGroupTarget, setBulkGroupTarget] = useState('');
    const [busyAction, setBusyAction] = useState(false);

    const searchTimerRef = useRef(null);
    const searchUsedServerRef = useRef(false);

    const loadCohort = useCallback(async (groupId, examId, page = 1, search = '') => {
        try {
            const data = await getStudentsProgressForTeacher(groupId, examId, {
                page,
                pageSize: PAGE_SIZE,
                search,
            });
            setError('');
            setCohortData(data);
        } catch (err) {
            console.error('Error loading instructor dashboard:', err);
            setError('No fue posible cargar las métricas académicas de los aspirantes.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        document.title = 'Panel Docente | UniEXAMínate';
        let cancelled = false;

        getStudentsProgressForTeacher('all', 'all', {
            page: 1,
            pageSize: PAGE_SIZE,
            search: '',
        })
            .then((data) => {
                if (cancelled) return;
                setError('');
                setCohortData(data);
            })
            .catch((err) => {
                if (cancelled) return;
                console.error('Error loading instructor dashboard:', err);
                setError('No fue posible cargar las métricas académicas de los aspirantes.');
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
            if (searchTimerRef.current) {
                window.clearTimeout(searchTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (!isCreateGroupOpen && !isRenameGroupOpen && !deleteGroupTarget) return undefined;
        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                setIsCreateGroupOpen(false);
                setIsRenameGroupOpen(false);
                setDeleteGroupTarget(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isCreateGroupOpen, isRenameGroupOpen, deleteGroupTarget]);

    const totalPages = cohortData?.pagination?.total_pages || 1;

    const handleSearchInputChange = (nextQuery) => {
        setSearchQuery(nextQuery);
        if (searchTimerRef.current) {
            window.clearTimeout(searchTimerRef.current);
        }
        const shouldQueryServer = totalPages > 1 || searchUsedServerRef.current;
        if (!shouldQueryServer) return;

        searchTimerRef.current = window.setTimeout(() => {
            searchUsedServerRef.current = Boolean(nextQuery.trim());
            setCurrentPage(1);
            loadCohort(selectedGroupId, selectedExamId, 1, nextQuery);
        }, 300);
    };

    const handleFilterChange = (nextGroup, nextExam) => {
        if (searchTimerRef.current) {
            window.clearTimeout(searchTimerRef.current);
        }
        searchUsedServerRef.current = false;
        setSelectedGroupId(nextGroup);
        setSelectedExamId(nextExam);
        setCurrentPage(1);
        setSelectedStudentIds([]);
        setExpandedStudentId(null);
        setStudentDetailsById({});
        setDetailErrorById({});
        setLoading(true);
        loadCohort(nextGroup, nextExam, 1, searchQuery);
    };

    const handlePageChange = (nextPage) => {
        if (nextPage < 1 || nextPage > totalPages || nextPage === currentPage) return;
        setCurrentPage(nextPage);
        setExpandedStudentId(null);
        setSelectedStudentIds([]);
        setLoading(true);
        loadCohort(selectedGroupId, selectedExamId, nextPage, searchUsedServerRef.current ? searchQuery : '');
    };

    const handleToggleInspectStudent = async (studentId) => {
        if (expandedStudentId === studentId) {
            setExpandedStudentId(null);
            return;
        }
        setExpandedStudentId(studentId);
        setLoadingDetailId(studentId);
        setDetailErrorById((prev) => ({ ...prev, [studentId]: '' }));
        try {
            const detail = await getStudentDetailForTeacher(studentId, selectedExamId);
            setStudentDetailsById((prev) => ({ ...prev, [studentId]: detail }));
        } catch (err) {
            console.error('Error loading student detail:', err);
            const msg =
                err?.response?.data?.detail ||
                'No fue posible cargar el expediente detallado de este estudiante.';
            setDetailErrorById((prev) => ({ ...prev, [studentId]: msg }));
        } finally {
            setLoadingDetailId((prev) => (prev === studentId ? null : prev));
        }
    };

    const filteredStudents = useMemo(() => {
        const list = cohortData?.students || [];
        const needle = searchQuery.trim().toLowerCase();

        const filtered = list.filter((student) => {
            if (onlyAtRisk && !student.summary?.is_at_risk) return false;
            if (!needle) return true;
            const hay = `${student.full_name} ${student.email} ${student.public_id} ${student.goal?.target_career || ''}`.toLowerCase();
            return hay.includes(needle);
        });

        const getSortValue = (s) => {
            switch (sortField) {
                case 'full_name':
                    return (s.full_name || '').toLowerCase();
                case 'average_score_pct':
                    return s.summary?.average_score_pct || 0;
                case 'completed_simulators_120':
                    return s.summary?.completed_simulators_120 || 0;
                case 'total_attempts':
                    return s.summary?.total_attempts || 0;
                case 'total_study_hours':
                    return s.summary?.total_study_hours || 0;
                default:
                    return 0;
            }
        };

        return [...filtered].sort((a, b) => {
            const valA = getSortValue(a);
            const valB = getSortValue(b);
            if (valA < valB) return sortAsc ? -1 : 1;
            if (valA > valB) return sortAsc ? 1 : -1;
            return 0;
        });
    }, [cohortData, searchQuery, onlyAtRisk, sortField, sortAsc]);

    const toggleSort = (field) => {
        if (sortField === field) {
            setSortAsc((prev) => !prev);
        } else {
            setSortField(field);
            setSortAsc(field === 'full_name');
        }
    };

    const toggleStudentSelect = (studentId) => {
        setSelectedStudentIds((prev) =>
            prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
        );
    };

    const toggleSelectAllVisible = () => {
        if (selectedStudentIds.length === filteredStudents.length && filteredStudents.length > 0) {
            setSelectedStudentIds([]);
        } else {
            setSelectedStudentIds(filteredStudents.map((s) => s.id));
        }
    };

    const handleCreateGroup = async (e) => {
        e.preventDefault();
        const cleanedName = newGroupName.trim();
        if (!cleanedName) return;
        setBusyAction(true);
        setGroupFeedback('');
        try {
            const created = await createGroup(cleanedName);
            setNewGroupName('');
            setIsCreateGroupOpen(false);
            setSelectedGroupId(created.id);
            setCurrentPage(1);
            setExpandedStudentId(null);
            setActionNotice({
                type: 'info',
                isEmptyGroupCreated: true,
                text: `Grupo "${created.name}" creado correctamente. Está vacío por ahora (0 alumnos): cambia a "Todos los grupos" o "Sin grupo asignado" para seleccionar estudiantes y asignarlos.`,
            });
            await loadCohort(created.id, selectedExamId, 1, '');
        } catch (err) {
            const msg = extractApiErrorMessage(err, 'No se pudo crear el grupo.', ['name']);
            setGroupFeedback(msg);
        } finally {
            setBusyAction(false);
        }
    };

    const handleRenameGroup = async (e) => {
        e.preventDefault();
        if (!selectedGroup) return;
        const cleanedName = renameGroupName.trim();
        if (!cleanedName) return;
        setBusyAction(true);
        setGroupFeedback('');
        try {
            const updated = await renameGroup(selectedGroup.id, cleanedName);
            setIsRenameGroupOpen(false);
            setRenameGroupName('');
            setActionNotice({
                type: 'success',
                text: `El grupo se renombró a "${updated.name}".`,
            });
            await loadCohort(selectedGroupId, selectedExamId, currentPage, totalPages > 1 ? searchQuery : '');
        } catch (err) {
            const msg = extractApiErrorMessage(err, 'No se pudo renombrar el grupo.', ['name']);
            setGroupFeedback(msg);
        } finally {
            setBusyAction(false);
        }
    };

    const handleDeleteGroup = async () => {
        if (!deleteGroupTarget) return;
        setBusyAction(true);
        setGroupFeedback('');
        try {
            const res = await deleteGroup(deleteGroupTarget.id);
            const removedName = res?.name || deleteGroupTarget.name;
            const detached = res?.unassigned_count ?? 0;
            setDeleteGroupTarget(null);
            setSelectedGroupId('all');
            setCurrentPage(1);
            setSelectedStudentIds([]);
            setExpandedStudentId(null);
            setBulkGroupTarget('');
            setActionNotice({
                type: 'success',
                text: `Grupo "${removedName}" eliminado. ${detached} estudiante(s) pasaron a "Sin grupo asignado".`,
            });
            await loadCohort('all', selectedExamId, 1, searchUsedServerRef.current ? searchQuery : '');
        } catch (err) {
            const msg = extractApiErrorMessage(err, 'No se pudo eliminar el grupo.');
            setGroupFeedback(msg);
        } finally {
            setBusyAction(false);
        }
    };

    const handleAssignGroup = async (ids, targetGroupId) => {
        if (!ids.length) return;
        setBusyAction(true);
        try {
            const normalizedTarget = targetGroupId === 'unassigned' || !targetGroupId ? null : targetGroupId;
            const res = await assignStudentsGroup(ids, normalizedTarget);
            setSelectedStudentIds([]);
            setBulkGroupTarget('');
            if (res.updated_count === 0) {
                setActionNotice({
                    type: 'info',
                    text: 'No se modificó ningún grupo (las cuentas de personal/staff no se asignan a grupos estudiantiles).',
                });
            } else if (res.group) {
                setActionNotice({
                    type: 'success',
                    text: `Se asignaron ${res.updated_count} estudiante(s) al grupo "${res.group.name}".`,
                });
            } else {
                setActionNotice({
                    type: 'success',
                    text: `Se retiró de su grupo a ${res.updated_count} estudiante(s).`,
                });
            }
            await loadCohort(selectedGroupId, selectedExamId, currentPage, totalPages > 1 ? searchQuery : '');
        } catch (err) {
            console.error('Error assigning group:', err);
            const msg = extractApiErrorMessage(err, 'No se pudo actualizar la asignación del grupo.', [
                'group_id',
                'student_ids',
            ]);
            setActionNotice({ type: 'error', text: msg });
        } finally {
            setBusyAction(false);
        }
    };

    const handleExportCohortCsv = () => {
        const headers = [
            'ID Público',
            'Nombre Completo',
            'Correo',
            'Grupo',
            'Universidad Meta',
            'Área Meta',
            'Evaluaciones Totales',
            'Simuladores 120',
            'Promedio (%)',
            'Equivalente /120',
            'Horas Estudio',
            'Racha (días)',
            'En Riesgo',
        ];
        const rows = filteredStudents.map((s) => [
            s.public_id,
            s.full_name,
            s.email,
            s.student_group?.name || 'Sin grupo',
            resolveUniversityLabel(s.goal?.target_university),
            resolveGoalAreaLabel(s.goal?.target_university, s.goal?.target_area_id),
            s.summary?.total_attempts || 0,
            s.summary?.completed_simulators_120 || 0,
            s.summary?.average_score_pct || 0,
            s.summary?.equivalent_120 || 0,
            s.summary?.total_study_hours || 0,
            s.summary?.streak_days || 0,
            s.summary?.is_at_risk ? 'Sí' : 'No',
        ]);
        buildCsvAndDownload(`reporte_aspirantes_uniexaminate_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    };

    const handleExportStudentCsv = (student, studentDetail) => {
        const headers = [
            'Fecha',
            'Título Evaluación',
            'Modalidad',
            'Universidad',
            'Área',
            'Aciertos',
            'Reactivos',
            'Puntaje (%)',
            'Equivalente /120',
        ];
        const attemptsSource = studentDetail?.attempts_history || student.attempts_history || [];
        const rows = attemptsSource.map((a) => [
            formatShortDate(a.created_at),
            a.title,
            a.exam_mode_label || a.exam_mode,
            resolveUniversityLabel(a.university_id),
            resolveGoalAreaLabel(a.university_id, a.area_id),
            a.correct_answers,
            a.total_questions,
            a.score_percent,
            a.equivalent_120,
        ]);
        buildCsvAndDownload(`expediente_${student.public_id || student.email}.csv`, headers, rows);
    };

    const kpis = cohortData?.cohort_kpis || {};
    const pagination = cohortData?.pagination || {};
    const groups = cohortData?.groups || [];
    const pendingEmails = cohortData?.pending_whitelist_emails || [];
    const selectedGroup = groups.find((grp) => grp.id === selectedGroupId) || null;
    const cohortAverageEq = computeEquivalentScore(
        kpis.avg_cohort_score_pct ?? 0,
        selectedExamId !== 'all' ? selectedExamId : 'unam'
    );

    return (
        <div
            className="teacher-dashboard min-h-screen bg-slate-950 text-slate-100 pt-[clamp(2rem,4vw,3rem)] pb-8 px-4 sm:px-6 lg:px-8 relative overflow-x-hidden"
            data-palette={palette}
            data-theme={theme}
        >
            <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
                <div className="absolute -top-24 -left-24 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl" />
                <div className="absolute bottom-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl" />
            </div>

            <div className="max-w-7xl mx-auto flex flex-col gap-6 relative z-10">
                <SimulatorSuiteHeader
                    title="Progreso en el Simulador de Examen"
                    activeSection="dashboard"
                />
                {/* Header & Global Controls */}
                <GlowCard className="p-6 md:p-7 backdrop-blur-md bg-slate-900/40 border border-slate-800 dark:ring-1 dark:ring-slate-700/70 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <span className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">
                            Panel Académico Docente · LFPDPPP / FERPA Auditado
                        </span>
                        <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
                            Seguimiento de Aspirantes y Grupos
                        </h1>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                            Monitorea precisión por áreas, simuladores de 120 reactivos, actividad real y asignación por grupo.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => {
                                setGroupFeedback('');
                                setIsCreateGroupOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 border border-slate-700/70 text-slate-200 hover:border-slate-500"
                        >
                            <FolderPlus className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                            Nuevo Grupo
                        </button>
                        <button
                            type="button"
                            onClick={handleExportCohortCsv}
                            disabled={filteredStudents.length === 0}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-700 text-slate-50 hover:bg-emerald-600 disabled:opacity-40"
                        >
                            <Download className="w-3.5 h-3.5" />
                            Exportar Reporte CSV
                        </button>
                    </div>
                </GlowCard>

                {/* KPI Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                    {[
                        { label: 'Aspirantes en Filtro', value: kpis.total_students ?? 0, sub: `${kpis.active_students_7d ?? 0} activos últimos 7 días` },
                        { label: 'Con Evaluaciones', value: kpis.students_with_attempts ?? 0, sub: 'Han iniciado diagnóstico o simulador' },
                        {
                            label: 'Promedio del Grupo',
                            value: `${kpis.avg_cohort_score_pct ?? 0}%`,
                            sub: `Eq. ${cohortAverageEq.equivalent}/${cohortAverageEq.scale} aciertos${selectedExamId === 'all' ? ' (base 120)' : ''}`,
                        },
                        { label: 'Simuladores 120 Completos', value: kpis.total_simulators_120 ?? 0, sub: 'Acumulado en este filtro' },
                        { label: 'Requieren Atención (<60%)', value: kpis.at_risk_count ?? 0, sub: 'Bajo rendimiento o inactividad prolongada', alert: (kpis.at_risk_count || 0) > 0 },
                    ].map((card) => (
                        <GlowCard key={card.label} className="p-4 bg-slate-900/40 border border-slate-800 dark:ring-1 dark:ring-slate-700/70 rounded-2xl flex flex-col gap-1">
                            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">{card.label}</span>
                            <span className={`text-2xl font-extrabold ${card.alert ? 'text-amber-700 dark:text-amber-400' : 'text-slate-900 dark:text-white'}`}>
                                {card.value}
                            </span>
                            <span className="text-[10px] text-slate-600 dark:text-slate-400">{card.sub}</span>
                        </GlowCard>
                    ))}
                </div>

                {/* Filtros y Barra de Acción Múltiple */}
                <GlowCard className="p-5 bg-slate-900/40 border border-slate-800 dark:ring-1 dark:ring-slate-700/70 rounded-2xl flex flex-col gap-4">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                        <div className="md:col-span-5 relative">
                            <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => handleSearchInputChange(e.target.value)}
                                placeholder="Buscar por nombre, correo, ID público o carrera..."
                                className="w-full bg-slate-900 border border-slate-700/70 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                            />
                        </div>

                        <div className="md:col-span-3 flex items-center gap-2">
                            <Layers className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                            <select
                                value={selectedGroupId}
                                onChange={(e) => handleFilterChange(e.target.value, selectedExamId)}
                                className="w-full bg-slate-900 border border-slate-700/70 rounded-xl px-3 py-2 text-xs text-white"
                            >
                                <option value="all">Todos los grupos</option>
                                <option value="unassigned">Sin grupo asignado</option>
                                {groups.map((grp) => (
                                    <option key={grp.id} value={grp.id}>
                                        {grp.name} ({grp.student_count})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="md:col-span-2 flex items-center gap-2">
                            <Filter className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                            <select
                                value={selectedExamId}
                                onChange={(e) => handleFilterChange(selectedGroupId, e.target.value)}
                                className="w-full bg-slate-900 border border-slate-700/70 rounded-xl px-3 py-2 text-xs text-white"
                            >
                                <option value="all">Todo examen</option>
                                <option value="unam">UNAM</option>
                                <option value="ipn">IPN</option>
                                <option value="exani2">EXANI-II</option>
                            </select>
                        </div>

                        <label className="md:col-span-2 flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={onlyAtRisk}
                                onChange={(e) => setOnlyAtRisk(e.target.checked)}
                                className="rounded border-slate-400 dark:border-slate-700"
                            />
                            Solo en riesgo
                        </label>
                    </div>

                    {selectedGroup && (
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/60 border border-slate-800/80 dark:border-slate-700/70 rounded-xl px-3.5 py-2.5 text-xs">
                            <span className="text-slate-700 dark:text-slate-300">
                                Grupo seleccionado: <strong className="text-slate-900 dark:text-white">{selectedGroup.name}</strong> ({selectedGroup.student_count} estudiante(s))
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setGroupFeedback('');
                                        setRenameGroupName(selectedGroup.name);
                                        setIsRenameGroupOpen(true);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold bg-slate-900 border border-slate-700 text-slate-200 hover:border-slate-500"
                                >
                                    <Edit3 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                                    Renombrar grupo
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setGroupFeedback('');
                                        setDeleteGroupTarget(selectedGroup);
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold bg-rose-50 border border-rose-300 text-rose-700 hover:bg-rose-100 dark:bg-rose-500/10 dark:border-rose-500/30 dark:text-rose-300 dark:hover:bg-rose-500/20"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Eliminar grupo
                                </button>
                            </div>
                        </div>
                    )}

                    {selectedStudentIds.length > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50 border border-emerald-300 dark:bg-emerald-500/10 dark:border-emerald-500/30 rounded-xl px-4 py-2.5 text-xs">
                            <span className="font-bold text-emerald-800 dark:text-emerald-400">
                                {selectedStudentIds.length} estudiante(s) seleccionado(s)
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    value={bulkGroupTarget}
                                    onChange={(e) => setBulkGroupTarget(e.target.value)}
                                    className="bg-slate-900 border border-slate-700/70 rounded-lg px-2.5 py-1.5 text-xs text-white"
                                >
                                    <option value="">Elegir acción de grupo...</option>
                                    <option value="unassigned">Quitar de su grupo actual</option>
                                    {groups.map((grp) => (
                                        <option key={grp.id} value={grp.id}>
                                            Asignar a: {grp.name}
                                        </option>
                                    ))}
                                </select>
                                <button
                                    type="button"
                                    disabled={!bulkGroupTarget || busyAction}
                                    onClick={() => handleAssignGroup(selectedStudentIds, bulkGroupTarget)}
                                    className="px-3 py-1.5 rounded-lg font-bold bg-emerald-700 text-slate-50 hover:bg-emerald-600 disabled:opacity-40"
                                >
                                    Aplicar en lote
                                </button>
                            </div>
                        </div>
                    )}
                </GlowCard>

                {/* Aviso de acciones de grupo */}
                {actionNotice && (
                    <div
                        role={actionNotice.type === 'error' ? 'alert' : 'status'}
                        className={`rounded-2xl border px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-3 ${
                            actionNotice.type === 'error'
                                ? 'bg-rose-50 border-rose-300 text-rose-800 dark:bg-rose-500/10 dark:border-rose-500/30 dark:text-rose-300'
                                : actionNotice.type === 'success'
                                ? 'bg-green-50 border-green-300 text-green-800 dark:bg-green-500/10 dark:border-green-500/30 dark:text-green-300'
                                : 'bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-300'
                        }`}
                    >
                        <div className="flex items-center gap-2">
                            {actionNotice.type === 'success' ? (
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                            ) : (
                                <AlertCircle className="w-4 h-4 shrink-0" />
                            )}
                            <span>{actionNotice.text}</span>
                        </div>
                        <div className="flex items-center gap-2">
                            {actionNotice.isEmptyGroupCreated && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setActionNotice(null);
                                        handleFilterChange('unassigned', selectedExamId);
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-700 text-slate-50 font-bold hover:bg-emerald-600"
                                >
                                    Ver sin grupo asignado
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setActionNotice(null)}
                                aria-label="Cerrar notificación"
                                className="p-1 opacity-80 hover:opacity-100"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                )}

                {/* Tabla Principal */}
                <GlowCard className="p-0 overflow-hidden bg-slate-900/40 border border-slate-800 dark:ring-1 dark:ring-slate-700/70 rounded-2xl">
                    {loading ? (
                        <div className="p-8 text-center text-xs text-slate-600 dark:text-slate-400">Cargando datos de los aspirantes...</div>
                    ) : error ? (
                        <div className="p-8 text-center space-y-3">
                            <p className="text-sm text-rose-700 dark:text-rose-400 font-semibold">{error}</p>
                            <button
                                type="button"
                                onClick={() => {
                                    setLoading(true);
                                    loadCohort(selectedGroupId, selectedExamId, currentPage, searchUsedServerRef.current ? searchQuery : '');
                                }}
                                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-700 text-slate-50 hover:bg-emerald-600"
                            >
                                Reintentar
                            </button>
                        </div>
                    ) : filteredStudents.length === 0 ? (
                        <div className="p-10 text-center flex flex-col items-center gap-2">
                            <Users className="w-7 h-7 text-slate-500 dark:text-slate-400" />
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">No hay estudiantes que coincidan con el filtro.</p>
                            <p className="text-xs text-slate-600 dark:text-slate-400">
                                {selectedGroupId !== 'all'
                                    ? 'Este grupo no tiene alumnos asignados todavía o no coinciden con tu búsqueda.'
                                    : 'Ajusta la búsqueda o cambia el filtro de grupo/universidad.'}
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 dark:border-slate-700/80 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                                            <th className="py-3.5 px-4 w-10">
                                                <input
                                                    type="checkbox"
                                                    checked={
                                                        filteredStudents.length > 0 &&
                                                        selectedStudentIds.length === filteredStudents.length
                                                    }
                                                    onChange={toggleSelectAllVisible}
                                                    aria-label="Seleccionar todos"
                                                />
                                            </th>
                                            <th
                                                className="py-3.5 px-3"
                                                aria-sort={sortField === 'full_name' ? (sortAsc ? 'ascending' : 'descending') : 'none'}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => toggleSort('full_name')}
                                                    className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-inherit hover:text-slate-900 dark:hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
                                                >
                                                    <span>Aspirante</span>
                                                    <span className="text-emerald-700 dark:text-emerald-400" aria-hidden="true">
                                                        {sortField === 'full_name' ? (sortAsc ? '↑' : '↓') : ''}
                                                    </span>
                                                </button>
                                            </th>
                                            <th className="py-3.5 px-3">Meta y Grupo</th>
                                            <th
                                                className="py-3.5 px-3"
                                                aria-sort={sortField === 'average_score_pct' ? (sortAsc ? 'ascending' : 'descending') : 'none'}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => toggleSort('average_score_pct')}
                                                    className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-inherit hover:text-slate-900 dark:hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
                                                >
                                                    <span>Promedio</span>
                                                    <span className="text-emerald-700 dark:text-emerald-400" aria-hidden="true">
                                                        {sortField === 'average_score_pct' ? (sortAsc ? '↑' : '↓') : ''}
                                                    </span>
                                                </button>
                                            </th>
                                            <th
                                                className="py-3.5 px-3"
                                                aria-sort={sortField === 'completed_simulators_120' ? (sortAsc ? 'ascending' : 'descending') : 'none'}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => toggleSort('completed_simulators_120')}
                                                    className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-inherit hover:text-slate-900 dark:hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
                                                >
                                                    <span>Simuladores 120</span>
                                                    <span className="text-emerald-700 dark:text-emerald-400" aria-hidden="true">
                                                        {sortField === 'completed_simulators_120' ? (sortAsc ? '↑' : '↓') : ''}
                                                    </span>
                                                </button>
                                            </th>
                                            <th
                                                className="py-3.5 px-3"
                                                aria-sort={sortField === 'total_study_hours' ? (sortAsc ? 'ascending' : 'descending') : 'none'}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => toggleSort('total_study_hours')}
                                                    className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-inherit hover:text-slate-900 dark:hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded"
                                                >
                                                    <span>Actividad Real</span>
                                                    <span className="text-emerald-700 dark:text-emerald-400" aria-hidden="true">
                                                        {sortField === 'total_study_hours' ? (sortAsc ? '↑' : '↓') : ''}
                                                    </span>
                                                </button>
                                            </th>
                                            <th className="py-3.5 px-4 text-right">Detalle</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-800/40 dark:divide-slate-700/50 text-xs">
                                        {filteredStudents.map((student) => {
                                            const isExpanded = expandedStudentId === student.id;
                                            const studentDetail = studentDetailsById[student.id];
                                            const isLoadingDetail = loadingDetailId === student.id;
                                            const detailError = detailErrorById[student.id];
                                            const avg = student.summary?.average_score_pct || 0;
                                            const rowUniversity =
                                                selectedExamId !== 'all' ? selectedExamId : student.goal?.target_university;
                                            const rowEq = computeEquivalentScore(avg, rowUniversity);
                                            const rowEqValue =
                                                rowEq.scale === 120 ? student.summary?.equivalent_120 || 0 : rowEq.equivalent;
                                            return (
                                                <React.Fragment key={student.id}>
                                                    <tr className={`transition-colors ${isExpanded ? 'bg-slate-900/10' : 'hover:bg-slate-900/30'}`}>
                                                        <td className="py-3.5 px-4">
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedStudentIds.includes(student.id)}
                                                                onChange={() => toggleStudentSelect(student.id)}
                                                                aria-label={`Seleccionar a ${student.full_name}`}
                                                            />
                                                        </td>
                                                        <td className="py-3.5 px-3">
                                                            <div className="flex items-center gap-2.5">
                                                                <div className="w-8 h-8 rounded-full bg-emerald-50 border border-emerald-300 text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-500/30 flex items-center justify-center font-bold dark:text-emerald-400 shrink-0">
                                                                    {(student.full_name || student.email || 'U')[0].toUpperCase()}
                                                                </div>
                                                                <div>
                                                                    <div className="font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5">
                                                                        <span>{student.full_name}</span>
                                                                        {student.summary?.is_at_risk && (
                                                                            <span
                                                                                title="Atención prioritaria: promedio menor a 60% o inactividad prolongada"
                                                                                className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-400 dark:border-amber-500/30"
                                                                            >
                                                                                Riesgo
                                                                            </span>
                                                                        )}
                                                                        {student.is_directory_hidden && (
                                                                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                                                                Directorio oculto
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <div className="text-[11px] text-slate-600 dark:text-slate-400">{student.email}</div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="py-3.5 px-3">
                                                            <div className="font-semibold text-slate-900 dark:text-white">
                                                                {resolveUniversityLabel(student.goal?.target_university)} ·{' '}
                                                                {resolveGoalAreaLabel(student.goal?.target_university, student.goal?.target_area_id)}
                                                            </div>
                                                            <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                                                                Grupo: {student.student_group?.name || 'Sin asignar'}
                                                            </div>
                                                        </td>
                                                        <td className="py-3.5 px-3">
                                                            <span className="font-extrabold text-sm text-slate-900 dark:text-white">{avg}%</span>
                                                            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                                                Eq. {rowEqValue}/{rowEq.scale} ({student.summary?.total_attempts || 0} eval.)
                                                            </div>
                                                        </td>
                                                        <td className="py-3.5 px-3 font-bold text-slate-900 dark:text-white">
                                                            {student.summary?.completed_simulators_120 || 0}
                                                        </td>
                                                        <td className="py-3.5 px-3">
                                                            <div className="font-semibold text-slate-900 dark:text-white">
                                                                {student.summary?.total_study_hours || 0} h · Racha {student.summary?.streak_days || 0}d
                                                            </div>
                                                            <div className="text-[11px] text-slate-600 dark:text-slate-400">
                                                                Últ. acceso: {formatShortDate(student.login_stats?.last_login)}
                                                            </div>
                                                        </td>
                                                        <td className="py-3.5 px-4 text-right">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleToggleInspectStudent(student.id)}
                                                                aria-expanded={isExpanded}
                                                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-bold border transition-colors ${
                                                                    isExpanded
                                                                        ? 'bg-emerald-50 border-emerald-400 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-500/40 dark:text-emerald-300'
                                                                        : 'bg-slate-900 border-slate-700/70 text-slate-300 hover:border-slate-500'
                                                                }`}
                                                            >
                                                                {isExpanded ? (
                                                                    <>
                                                                        Ocultar <ChevronUp className="w-3.5 h-3.5" />
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        Inspeccionar <ChevronDown className="w-3.5 h-3.5" />
                                                                    </>
                                                                )}
                                                            </button>
                                                        </td>
                                                    </tr>

                                                    {isExpanded && (
                                                        <tr>
                                                            <td colSpan={7} className="p-4 md:p-6 bg-slate-950/50 border-l-2 border-emerald-600 dark:border-emerald-500/60">
                                                                <div className="flex flex-col gap-5">
                                                                    {/* Quick Student Controls */}
                                                                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/60 dark:border-slate-700/60">
                                                                        <div className="text-xs text-slate-600 dark:text-slate-400 flex flex-wrap gap-4">
                                                                            <span>ID: <strong className="text-slate-900 dark:text-white">{student.public_id}</strong></span>
                                                                            <span>Accesos (126d): <strong className="text-slate-900 dark:text-white">{(studentDetail?.login_stats?.total_logins ?? student.login_stats?.total_logins) || 0}</strong></span>
                                                                            <span>Días activos: <strong className="text-slate-900 dark:text-white">{(studentDetail?.login_stats?.active_days_126 ?? student.login_stats?.active_days_126) || 0}</strong></span>
                                                                            <span>Guías consultadas: <strong className="text-slate-900 dark:text-white">{(studentDetail?.summary?.guide_views_count ?? student.summary?.guide_views_count) || 0}</strong></span>
                                                                        </div>
                                                                        <div className="flex flex-wrap items-center gap-2">
                                                                            <select
                                                                                value={student.student_group?.id || 'unassigned'}
                                                                                onChange={(e) => handleAssignGroup([student.id], e.target.value)}
                                                                                disabled={busyAction}
                                                                                aria-label={`Asignar grupo para ${student.full_name}`}
                                                                                className="bg-slate-900 border border-slate-700/70 rounded-xl px-2.5 py-1.5 text-xs text-white"
                                                                            >
                                                                                <option value="unassigned">Sin grupo</option>
                                                                                {groups.map((grp) => (
                                                                                    <option key={grp.id} value={grp.id}>
                                                                                        Grupo: {grp.name}
                                                                                    </option>
                                                                                ))}
                                                                            </select>
                                                                            <button
                                                                                type="button"
                                                                                disabled={!studentDetail}
                                                                                onClick={() => handleExportStudentCsv(student, studentDetail)}
                                                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-900 border border-slate-700/70 text-slate-200 hover:border-slate-500 disabled:opacity-40"
                                                                            >
                                                                                <Download className="w-3.5 h-3.5" />
                                                                                CSV Individual
                                                                            </button>
                                                                        </div>
                                                                    </div>

                                                                    {isLoadingDetail && !studentDetail ? (
                                                                        <div className="py-6 text-center text-xs text-slate-600 dark:text-slate-400">
                                                                            Cargando expediente académico y registrando auditoría FERPA...
                                                                        </div>
                                                                    ) : detailError && !studentDetail ? (
                                                                        <div className="rounded-xl bg-rose-50 border border-rose-300 text-rose-800 dark:bg-rose-500/10 dark:border-rose-500/30 p-4 flex flex-wrap items-center justify-between gap-3 text-xs dark:text-rose-300">
                                                                            <span>{detailError}</span>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleToggleInspectStudent(student.id)}
                                                                                className="px-3 py-1.5 rounded-lg bg-emerald-700 text-slate-50 font-bold hover:bg-emerald-600"
                                                                            >
                                                                                Reintentar
                                                                            </button>
                                                                        </div>
                                                                    ) : studentDetail ? (
                                                                        <>
                                                                            {/* Fila 1: Avance por Áreas */}
                                                                            <PsychometricRadarChart
                                                                                radar={studentDetail.radar}
                                                                                weakTopics={studentDetail.weak_topics}
                                                                                targetScorePct={studentDetail.goal?.target_score_pct || 80}
                                                                                compact
                                                                            />

                                                                            {/* Fila 2: Evolución + Mapa de Calor Real */}
                                                                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                                                                <ScoreProgressionChart
                                                                                    attempts={studentDetail.score_progression}
                                                                                    targetScorePct={studentDetail.goal?.target_score_pct || 80}
                                                                                    targetUniversity={
                                                                                        selectedExamId !== 'all'
                                                                                            ? selectedExamId
                                                                                            : studentDetail.goal?.target_university ||
                                                                                              student.goal?.target_university ||
                                                                                              'unam'
                                                                                    }
                                                                                    height={165}
                                                                                />
                                                                                <StudyHeatmap42 engagementHistory={studentDetail.engagement_history} />
                                                                            </div>
                                                                        </>
                                                                    ) : null}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </React.Fragment>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {pagination.total_pages > 1 && (
                                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-800 dark:border-slate-700/70 text-xs text-slate-600 dark:text-slate-400">
                                    <span>
                                        Página <strong className="text-slate-900 dark:text-white">{pagination.page}</strong> de{' '}
                                        <strong className="text-slate-900 dark:text-white">{pagination.total_pages}</strong> ({pagination.total_count} aspirantes)
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={!pagination.has_previous}
                                            onClick={() => handlePageChange(currentPage - 1)}
                                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700/70 text-slate-300 disabled:opacity-40 hover:border-slate-500"
                                        >
                                            <ChevronLeft className="w-3.5 h-3.5" />
                                            Anterior
                                        </button>
                                        <button
                                            type="button"
                                            disabled={!pagination.has_next}
                                            onClick={() => handlePageChange(currentPage + 1)}
                                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700/70 text-slate-300 disabled:opacity-40 hover:border-slate-500"
                                        >
                                            Siguiente
                                            <ChevronRight className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </GlowCard>

                {/* Correos pagados aún sin registro */}
                {pendingEmails.length > 0 && (
                    <GlowCard className="p-5 bg-slate-900/40 border border-slate-800 dark:ring-1 dark:ring-slate-700/70 rounded-2xl flex flex-col gap-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-400">
                            <AlertCircle className="w-4 h-4" />
                            <span>Correos en lista de acceso autorizado pendientes de registro ({pendingEmails.length})</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {pendingEmails.map((email) => (
                                <span
                                    key={email}
                                    className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700/70 text-slate-700 dark:text-slate-300"
                                >
                                    {email}
                                </span>
                            ))}
                        </div>
                    </GlowCard>
                )}
            </div>

            {/* Modal Crear Grupo */}
            {isCreateGroupOpen && (
                <div
                    className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
                    onClick={() => setIsCreateGroupOpen(false)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="create-group-modal-title"
                        className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-6 shadow-2xl space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between">
                            <h2 id="create-group-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                                Crear Grupo de Estudio
                            </h2>
                            <button
                                type="button"
                                onClick={() => setIsCreateGroupOpen(false)}
                                aria-label="Cerrar"
                                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <form onSubmit={handleCreateGroup} className="space-y-4">
                            <div>
                                <label
                                    htmlFor="new-group-name-input"
                                    className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5"
                                >
                                    Nombre del grupo
                                </label>
                                <input
                                    id="new-group-name-input"
                                    type="text"
                                    required
                                    value={newGroupName}
                                    onChange={(e) => setNewGroupName(e.target.value)}
                                    placeholder="Ej. UNAM Área I · Turno Matutino"
                                    className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700/80 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white"
                                />
                            </div>
                            {groupFeedback && (
                                <p role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                                    {groupFeedback}
                                </p>
                            )}
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setIsCreateGroupOpen(false)}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 border border-slate-300 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-700"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={busyAction}
                                    className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-700 text-slate-50 hover:bg-emerald-600 disabled:opacity-50"
                                >
                                    Crear grupo
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Renombrar Grupo */}
            {isRenameGroupOpen && selectedGroup && (
                <div
                    className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
                    onClick={() => setIsRenameGroupOpen(false)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="rename-group-modal-title"
                        className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-6 shadow-2xl space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between">
                            <h2 id="rename-group-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                                Renombrar Grupo
                            </h2>
                            <button
                                type="button"
                                onClick={() => setIsRenameGroupOpen(false)}
                                aria-label="Cerrar"
                                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <form onSubmit={handleRenameGroup} className="space-y-4">
                            <div>
                                <label
                                    htmlFor="rename-group-name-input"
                                    className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5"
                                >
                                    Nuevo nombre del grupo
                                </label>
                                <input
                                    id="rename-group-name-input"
                                    type="text"
                                    required
                                    value={renameGroupName}
                                    onChange={(e) => setRenameGroupName(e.target.value)}
                                    className="w-full bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700/80 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white"
                                />
                            </div>
                            {groupFeedback && (
                                <p role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                                    {groupFeedback}
                                </p>
                            )}
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setIsRenameGroupOpen(false)}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 border border-slate-300 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-700"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    disabled={busyAction}
                                    className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-700 text-slate-50 hover:bg-emerald-600 disabled:opacity-50"
                                >
                                    Guardar nombre
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Confirmar Eliminación de Grupo */}
            {deleteGroupTarget && (
                <div
                    className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
                    onClick={() => setDeleteGroupTarget(null)}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delete-group-modal-title"
                        className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-6 shadow-2xl space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between">
                            <h2 id="delete-group-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                                Eliminar Grupo
                            </h2>
                            <button
                                type="button"
                                onClick={() => setDeleteGroupTarget(null)}
                                aria-label="Cerrar"
                                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                            ¿Confirmas eliminar el grupo <strong className="text-slate-900 dark:text-white">{deleteGroupTarget.name}</strong>?{' '}
                            {deleteGroupTarget.student_count > 0
                                ? `Sus ${deleteGroupTarget.student_count} estudiante(s) conservarán sus cuentas y avances, pasando a "Sin grupo asignado".`
                                : 'Actualmente no tiene estudiantes asignados.'}
                        </p>
                        {groupFeedback && (
                            <p role="alert" className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                                {groupFeedback}
                            </p>
                        )}
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setDeleteGroupTarget(null)}
                                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 border border-slate-300 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                disabled={busyAction}
                                onClick={handleDeleteGroup}
                                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 text-slate-50 hover:bg-rose-500 disabled:opacity-50"
                            >
                                Eliminar grupo
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TeacherDashboard;
