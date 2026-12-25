import api from './apiClient';
import { extractApiErrorMessage } from '../data/examDashboardConfig';

const PENDING_ACTIVITY_QUEUE_KEY = 'eu_pending_exam_activity_queue';
const MAX_OFFLINE_QUEUE = 100;

const getOfflineQueue = () => {
    try {
        const raw = localStorage.getItem(PENDING_ACTIVITY_QUEUE_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch {
        return [];
    }
};

const enqueueOfflineEvent = (eventType, payload) => {
    try {
        const queue = getOfflineQueue();
        if (queue.length >= MAX_OFFLINE_QUEUE) return;
        queue.push({ eventType, payload, queuedAt: new Date().toISOString() });
        localStorage.setItem(PENDING_ACTIVITY_QUEUE_KEY, JSON.stringify(queue));
    } catch {
        // Ignore storage quota errors cleanly
    }
};

let activeSyncPromise = null;

export const syncPendingStudyQueue = async () => {
    if (activeSyncPromise) return activeSyncPromise;

    activeSyncPromise = (async () => {
        const queue = getOfflineQueue();
        if (!queue.length) {
            return { syncedCount: 0, remainingCount: 0, droppedCount: 0, errors: [] };
        }

        const results = await Promise.allSettled(
            queue.map(async (item) => {
                if (item.eventType === 'study-activity') {
                    await api.post('/exams/study-activity/', item.payload);
                    return item;
                }
                if (item.eventType === 'attempt') {
                    await api.post('/exams/attempts/', item.payload);
                    return item;
                }
                throw new Error(`Unsupported queued event type: ${item?.eventType}`);
            })
        );

        const remaining = [];
        const errors = [];
        let syncedCount = 0;

        results.forEach((result, index) => {
            if (result.status === 'fulfilled') {
                syncedCount += 1;
                return;
            }
            const err = result.reason;
            const status = err?.response?.status;
            if (!err?.response || status >= 500 || status === 429 || status === 401) {
                remaining.push(queue[index]);
                return;
            }
            const detail = extractApiErrorMessage(
                err,
                `No se pudo sincronizar un registro pendiente (HTTP ${status || 'error'}).`,
                ['non_field_errors', 'target_area_id', 'correct_answers', 'total_questions']
            );
            console.warn('[ExamSync] Registro pendiente descartado por error del servidor:', status, detail);
            errors.push({
                status,
                detail,
                eventType: queue[index]?.eventType,
            });
        });

        try {
            if (remaining.length > 0) {
                localStorage.setItem(PENDING_ACTIVITY_QUEUE_KEY, JSON.stringify(remaining));
            } else {
                localStorage.removeItem(PENDING_ACTIVITY_QUEUE_KEY);
            }
        } catch {
            // Ignore storage errors
        }

        return {
            syncedCount,
            remainingCount: remaining.length,
            droppedCount: errors.length,
            errors,
        };
    })().finally(() => {
        activeSyncPromise = null;
    });

    return activeSyncPromise;
};

export const getStudentDashboard = async ({ universityId, areaId } = {}) => {
    const params = {};
    if (universityId) params.university_id = universityId;
    if (areaId) params.area_id = areaId;
    const response = await api.get('/exams/student-dashboard/', { params });
    return response.data;
};

export const updateStudentGoal = async (goalData) => {
    const response = await api.patch('/exams/student-goal/', goalData);
    return response.data;
};

export const getExamAttempts = async () => {
    const response = await api.get('/exams/attempts/');
    return response.data;
};

export const recordExamAttempt = async (attemptPayload) => {
    try {
        const response = await api.post('/exams/attempts/', attemptPayload);
        return response.data;
    } catch (error) {
        if (!error?.response) {
            enqueueOfflineEvent('attempt', attemptPayload);
        }
        throw error;
    }
};

export const logStudyActivity = async (activityPayload) => {
    try {
        const response = await api.post('/exams/study-activity/', activityPayload);
        return response.data;
    } catch (error) {
        const status = error?.response?.status;
        if (!error?.response || status >= 500 || status === 429) {
            enqueueOfflineEvent('study-activity', activityPayload);
        }
        return null;
    }
};

export const getStudentsProgressForTeacher = async (
    groupId = 'all',
    examId = 'all',
    { page = 1, pageSize = 25, search = '' } = {}
) => {
    const encodedGroup = encodeURIComponent(groupId || 'all');
    const path = encodedGroup === 'all'
        ? '/exams/instructor/students-progress/'
        : `/exams/instructor/students-progress/${encodedGroup}/`;
    const params = {
        exam_id: examId || 'all',
        page,
        page_size: pageSize,
    };
    if (search && search.trim()) {
        params.search = search.trim();
    }
    const response = await api.get(path, { params });
    return response.data;
};

export const getStudentDetailForTeacher = async (studentId, examId = 'all') => {
    const response = await api.get(`/exams/instructor/students/${studentId}/`, {
        params: { exam_id: examId || 'all' },
    });
    return response.data;
};

export const getGroups = async () => {
    const response = await api.get('/exams/instructor/groups/');
    return response.data;
};

export const createGroup = async (name) => {
    const response = await api.post('/exams/instructor/groups/', { name });
    return response.data;
};

export const renameGroup = async (groupId, name) => {
    const response = await api.patch(`/exams/instructor/groups/${encodeURIComponent(groupId)}/`, { name });
    return response.data;
};

export const deleteGroup = async (groupId) => {
    const response = await api.delete(`/exams/instructor/groups/${encodeURIComponent(groupId)}/`);
    return response.data;
};

export const assignStudentsGroup = async (studentIds, groupId) => {
    const ids = Array.isArray(studentIds) ? studentIds : [studentIds];
    const response = await api.post('/exams/instructor/assign-group/', {
        student_ids: ids,
        group_id: groupId,
    });
    return response.data;
};

export const generateExamSession = async (launchParams) => {
    const response = await api.post('/exams/generate-session/', launchParams);
    return response.data;
};
