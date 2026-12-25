import React, { useState } from 'react';
import { GraduationCap, Users } from 'lucide-react';
import ProtectedRoute from '../components/ProtectedRoute';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import StudentDashboard from './StudentDashboard';
import TeacherDashboard from './TeacherDashboard';

const Dashboard = () => {
    const { user, isLoading } = useAuth();
    const { theme, palette } = useTheme();
    const hasVipAccess = Boolean(
        user &&
            (user.is_superuser ||
                user.is_staff ||
                user.role === 'mentor' ||
                user.role === 'dev' ||
                user.is_professor)
    );

    const [manualRoleView, setManualRoleView] = useState(null);
    const activeRoleView = !isLoading && hasVipAccess ? manualRoleView ?? 'teacher' : 'student';

    return (
        <ProtectedRoute view="dashboard-student" label="Dashboard UniEXAMínate">
            {hasVipAccess && (
                <div
                    className="dashboard-role-bar eu-dash-role-bar"
                    data-palette={palette}
                    data-theme={theme}
                >
                    <div className="eu-dash-role-bar__inner">
                        <span className="eu-dash-role-bar__label">
                            Acceso autorizado de instructor/colaborador:
                        </span>
                        <div className="eu-dash-role-bar__switch">
                            <button
                                type="button"
                                onClick={() => setManualRoleView('student')}
                                className={`eu-dash-role-bar__btn ${activeRoleView === 'student' ? 'is-active' : ''}`}
                            >
                                <GraduationCap size={14} />
                                <span>Vista Estudiante</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setManualRoleView('teacher')}
                                className={`eu-dash-role-bar__btn ${activeRoleView === 'teacher' ? 'is-active' : ''}`}
                            >
                                <Users size={14} />
                                <span>Panel Docente</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {hasVipAccess && activeRoleView === 'teacher' ? <TeacherDashboard /> : <StudentDashboard />}
        </ProtectedRoute>
    );
};

export default Dashboard;
