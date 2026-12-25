/**
 * Áreas del Conocimiento para la preparación de ingreso a nivel superior:
 * estructura base de 120 reactivos de opción múltiple (4 opciones) con duración de 3 horas.
 */
export const AREA_ACCENT_PALETTE = {
    'area-1': {
        accentColor: 'var(--sph-text-secondary)',
        accentColorLight: 'var(--sph-text-secondary)',
        accentColorDark: 'var(--sph-text-secondary)',
    },
    'area-2': {
        accentColor: 'var(--sph-accent)',
        accentColorLight: 'var(--sph-primary-deep)',
        accentColorDark: 'var(--sph-primary)',
    },
    'area-3': {
        accentColor: 'var(--sph-accent-mid)',
        accentColorLight: 'var(--sph-primary)',
        accentColorDark: 'var(--sph-accent-mid)',
    },
    'area-4': {
        accentColor: 'var(--sph-text-secondary)',
        accentColorLight: 'var(--sph-text)',
        accentColorDark: 'var(--sph-text)',
    },
};

export const knowledgeAreas = [
    {
        id: 'area-1',
        number: 'Área I',
        shortTitle: 'Ciencias Físico-Matemáticas e Ingenierías',
        title: 'Área I: Ciencias Físico-Matemáticas e Ingenierías',
        description: 'Orientada a carreras como Ingeniería en Computación, Civil, Mecánica, Arquitectura, Física, Matemáticas y Actuaría. Aumentan los reactivos de Matemáticas y Física.',
        totalQuestions: 120,
        durationMinutes: 180,
        ...AREA_ACCENT_PALETTE['area-1'],
        careersSample: ['Ingenierías', 'Arquitectura', 'Física', 'Matemáticas', 'Actuaría'],
        subjects: [
            { id: 'matematicas', name: 'Matemáticas', questions: 26, highlight: true },
            { id: 'espanol', name: 'Español', questions: 18, highlight: false },
            { id: 'fisica', name: 'Física', questions: 16, highlight: true },
            { id: 'quimica', name: 'Química', questions: 10, highlight: false },
            { id: 'biologia', name: 'Biología', questions: 10, highlight: false },
            { id: 'historia-universal', name: 'Historia Universal', questions: 10, highlight: false },
            { id: 'historia-mexico', name: 'Historia de México', questions: 10, highlight: false },
            { id: 'literatura', name: 'Literatura', questions: 10, highlight: false },
            { id: 'geografia', name: 'Geografía', questions: 10, highlight: false },
        ],
    },
    {
        id: 'area-2',
        number: 'Área II',
        shortTitle: 'Ciencias Biológicas, Químicas y de la Salud',
        title: 'Área II: Ciencias Biológicas, Químicas y de la Salud',
        description: 'Orientada a carreras como Médico Cirujano, Enfermería, Odontología, Biología, Psicología, Química y Veterinaria. Aumentan los reactivos de Biología, Química y Física.',
        totalQuestions: 120,
        durationMinutes: 180,
        ...AREA_ACCENT_PALETTE['area-2'],
        careersSample: ['Medicina', 'Enfermería', 'Psicología', 'Biología', 'Odontología'],
        subjects: [
            { id: 'matematicas', name: 'Matemáticas', questions: 24, highlight: false },
            { id: 'espanol', name: 'Español', questions: 18, highlight: false },
            { id: 'biologia', name: 'Biología', questions: 13, highlight: true },
            { id: 'quimica', name: 'Química', questions: 13, highlight: true },
            { id: 'fisica', name: 'Física', questions: 12, highlight: false },
            { id: 'historia-universal', name: 'Historia Universal', questions: 10, highlight: false },
            { id: 'historia-mexico', name: 'Historia de México', questions: 10, highlight: false },
            { id: 'literatura', name: 'Literatura', questions: 10, highlight: false },
            { id: 'geografia', name: 'Geografía', questions: 10, highlight: false },
        ],
    },
    {
        id: 'area-3',
        number: 'Área III',
        shortTitle: 'Ciencias Sociales',
        title: 'Área III: Ciencias Sociales',
        description: 'Orientada a carreras como Derecho, Economía, Administración, Contaduría, Relaciones Internacionales y Ciencias Políticas. Aumentan los reactivos de Historia Universal e Historia de México.',
        totalQuestions: 120,
        durationMinutes: 180,
        ...AREA_ACCENT_PALETTE['area-3'],
        careersSample: ['Derecho', 'Administración', 'Economía', 'Contaduría', 'Relaciones Int.'],
        subjects: [
            { id: 'matematicas', name: 'Matemáticas', questions: 24, highlight: false },
            { id: 'espanol', name: 'Español', questions: 18, highlight: false },
            { id: 'historia-universal', name: 'Historia Universal', questions: 14, highlight: true },
            { id: 'historia-mexico', name: 'Historia de México', questions: 14, highlight: true },
            { id: 'fisica', name: 'Física', questions: 10, highlight: false },
            { id: 'quimica', name: 'Química', questions: 10, highlight: false },
            { id: 'biologia', name: 'Biología', questions: 10, highlight: false },
            { id: 'literatura', name: 'Literatura', questions: 10, highlight: false },
            { id: 'geografia', name: 'Geografía', questions: 10, highlight: false },
        ],
    },
    {
        id: 'area-4',
        number: 'Área IV',
        shortTitle: 'Humanidades y de las Artes',
        title: 'Área IV: Humanidades y de las Artes',
        description: 'Orientada a carreras como Filosofía, Pedagogía, Diseño y Comunicación Visual, Música, Letras Hispánicas e Historia. Aumentan los reactivos de Filosofía al ser la única área que la incorpora.',
        totalQuestions: 120,
        durationMinutes: 180,
        ...AREA_ACCENT_PALETTE['area-4'],
        careersSample: ['Pedagogía', 'Diseño Gráfico', 'Filosofía', 'Letras', 'Artes Visuales'],
        subjects: [
            { id: 'matematicas', name: 'Matemáticas', questions: 22, highlight: false },
            { id: 'espanol', name: 'Español', questions: 18, highlight: false },
            { id: 'filosofia', name: 'Filosofía', questions: 10, highlight: true },
            { id: 'literatura', name: 'Literatura', questions: 10, highlight: true },
            { id: 'fisica', name: 'Física', questions: 10, highlight: false },
            { id: 'quimica', name: 'Química', questions: 10, highlight: false },
            { id: 'biologia', name: 'Biología', questions: 10, highlight: false },
            { id: 'historia-universal', name: 'Historia Universal', questions: 10, highlight: false },
            { id: 'historia-mexico', name: 'Historia de México', questions: 10, highlight: false },
            { id: 'geografia', name: 'Geografía', questions: 10, highlight: false },
        ],
    },
];

export const subjectTopics = {
    matematicas: ['Álgebra y ecuaciones', 'Funciones y trigonometría', 'Geometría analítica', 'Cálculo diferencial e integral'],
    espanol: ['Comprensión de lectura', 'Funciones de la lengua y redacción', 'Ortografía y sintaxis'],
    fisica: ['Cinemática y dinámica', 'Energía, trabajo y termodinámica', 'Ondas, electromagnetismo y óptica'],
    quimica: ['Estructura atómica y enlaces', 'Estequiometría y disoluciones', 'Química orgánica y equilibrio'],
    biologia: ['Célula y metabolismo', 'Genética, herencia y evolución', 'Ecología y biodiversidad'],
    'historia-universal': ['Revoluciones burguesas e industrialización', 'Conflictos mundiales del siglo XX', 'Mundo contemporáneo'],
    'historia-mexico': ['Conquista, Virreinato e Independencia', 'Reforma, Porfiriato y Revolución', 'México contemporáneo'],
    literatura: ['Géneros y corrientes literarias', 'Análisis de texto narrativo y poético', 'Autores hispanoamericanos'],
    geografia: ['La Tierra como sistema y cartografía', 'Recursos naturales y población', 'Geografía económica y política'],
    filosofia: ['Lógica y argumentación', 'Ética y valores', 'Corrientes filosóficas'],
};

const AREA_SUBJECT_TOPICS_OVERRIDE = {
    'area-3': {
        matematicas: [
            'Álgebra, ecuaciones y desigualdades',
            'Funciones algebraicas, exponenciales y logarítmicas',
            'Trigonometría y recta en el plano',
            'Cónicas y ecuación general de segundo grado',
        ],
    },
    'area-4': {
        matematicas: [
            'Álgebra, ecuaciones y desigualdades',
            'Funciones algebraicas, exponenciales y logarítmicas',
            'Trigonometría y recta en el plano',
            'Cónicas y ecuación general de segundo grado',
        ],
    },
};

export const getAreaSubjectTopics = (areaId, subjectId) =>
    AREA_SUBJECT_TOPICS_OVERRIDE[areaId]?.[subjectId] || subjectTopics[subjectId] || [];

const AREA_SUPPORT_GUIDE = {
    'area-1': {
        title: 'Formularios de Matemáticas y Física',
        detail: 'Síntesis de fórmulas, identidades trigonométricas, derivadas, integrales y leyes físicas.',
        badge: 'Material de Consulta',
    },
    'area-2': {
        title: 'Formularios y Esquemas de Ciencias',
        detail: 'Fórmulas clave de Matemáticas y Física, rutas metabólicas en Biología y tabla de Química.',
        badge: 'Material de Consulta',
    },
    'area-3': {
        title: 'Líneas de Tiempo y Síntesis Histórica',
        detail: 'Resúmenes cronológicos de Historia Universal y de México junto con conceptos económicos y sociales.',
        badge: 'Material de Consulta',
    },
    'area-4': {
        title: 'Cuadro de Corrientes Literarias y Filosóficas',
        detail: 'Autores clave, periodos históricos, argumentación lógica y análisis de textos.',
        badge: 'Material de Consulta',
    },
};

const AREA_PDF_RESOURCES = {
    'area-1': {
        guideUrl: '/guias/area-1/Guia_Estudio_Area_I.pdf',
        guideFileName: 'Guia_Estudio_UniEXAMinate_Area_I.pdf',
        guideBadge: 'PDF · 69 págs.',
        bibliographyUrl: '/guias/area-1/Bibliografia_Area_I.pdf',
        bibliographyFileName: 'Bibliografia_Recomendada_UniEXAMinate_Area_I.pdf',
        bibliographyBadge: 'PDF · 30 págs.',
        subjectBasePath: '/guias/area-1/materias',
    },
    'area-2': {
        guideUrl: '/guias/area-2/Guia_Estudio_Area_II.pdf',
        guideFileName: 'Guia_Estudio_UniEXAMinate_Area_II.pdf',
        guideBadge: 'PDF · 70 págs.',
        bibliographyUrl: '/guias/area-2/Bibliografia_Area_II.pdf',
        bibliographyFileName: 'Bibliografia_Recomendada_UniEXAMinate_Area_II.pdf',
        bibliographyBadge: 'PDF · 30 págs.',
        subjectBasePath: '/guias/area-2/materias',
    },
    'area-3': {
        guideUrl: '/guias/area-3/Guia_Estudio_Area_III.pdf',
        guideFileName: 'Guia_Estudio_UniEXAMinate_Area_III.pdf',
        guideBadge: 'PDF · 69 págs.',
        bibliographyUrl: '/guias/area-3/Bibliografia_Area_III.pdf',
        bibliographyFileName: 'Bibliografia_Recomendada_UniEXAMinate_Area_III.pdf',
        bibliographyBadge: 'PDF · 30 págs.',
        subjectBasePath: '/guias/area-3/materias',
    },
    'area-4': {
        guideUrl: '/guias/area-4/Guia_Estudio_Area_IV.pdf',
        guideFileName: 'Guia_Estudio_UniEXAMinate_Area_IV.pdf',
        guideBadge: 'PDF · 76 págs.',
        bibliographyUrl: '/guias/area-4/Bibliografia_Area_IV.pdf',
        bibliographyFileName: 'Bibliografia_Recomendada_UniEXAMinate_Area_IV.pdf',
        bibliographyBadge: 'PDF · 33 págs.',
        subjectBasePath: '/guias/area-4/materias',
    },
};

export const getSubjectGuideResource = (area, subject) => {
    const config = area?.pdfConfig || AREA_PDF_RESOURCES[area?.id];
    if (!config?.subjectBasePath || !subject?.id) {
        return null;
    }
    return {
        id: `subj-${subject.id}`,
        title: `${subject.name} · ${area.shortBadge || area.number}`,
        pdfUrl: `${config.subjectBasePath}/${subject.id}.pdf`,
        fileName: `Guia_${area.id}_${subject.id}.pdf`,
        badge: 'Ficha PDF',
    };
};

export const getAreaResources = (area) => {
    const specificGuide = area?.supportCard || AREA_SUPPORT_GUIDE[area.id] || AREA_SUPPORT_GUIDE['area-1'];
    const pdfConfig = area?.pdfConfig || AREA_PDF_RESOURCES[area.id];
    const isExani = area?.universityId === 'exani2';
    const isIpn = area?.universityId === 'ipn';

    const thirdGuideItem = isExani
        ? {
              id: 'multi-universidad',
              title: 'Módulos Disciplinares y Estructura EXANI-II (120)',
              detail:
                  area?.profileModules?.join(' · ') ||
                  'Configura el Tronco Transversal más los 2 módulos disciplinares de tu universidad en el simulador.',
              badge: 'Perfil EXANI-II',
              actionKind: 'preset',
          }
        : isIpn
          ? {
                id: 'multi-universidad',
                title: 'Estructura Oficial IPN (140 → 120)',
                detail:
                    'Distribución oficial proporcional de tu área IPN con sus 8 asignaturas reglamentarias y Física diferenciada.',
                badge: 'Estructura IPN',
                actionKind: 'open-guide',
            }
          : {
                id: 'multi-universidad',
                title: 'Estructura Oficial UNAM (120 reactivos)',
                detail: `Distribución oficial fija de ${area.shortBadge || area.number} calibrada sobre las asignaturas vigentes de la DGAE UNAM.`,
                badge: 'Estructura UNAM',
                actionKind: 'open-guide',
            };

    return {
        hasCompiledGuides: Boolean(pdfConfig),
        guides: [
            {
                id: 'guia-area',
                title: `Guía de Estudio · ${area.shortBadge || area.number}`,
                detail: `Temario oficial por unidades y bibliografía para ${area.shortTitle}.`,
                badge: pdfConfig ? pdfConfig.guideBadge : 'Guía Digital',
                pdfUrl: pdfConfig?.guideUrl || null,
                fileName: pdfConfig?.guideFileName || null,
            },
            {
                id: 'material-area',
                ...specificGuide,
                actionKind: 'open-guide',
            },
            thirdGuideItem,
        ],
        references: [
            {
                id: 'bib-area',
                title: isIpn
                    ? `Bibliografía y Respaldo · ${area.shortBadge || area.number}`
                    : `Bibliografía Recomendada · ${area.shortBadge || area.number}`,
                detail: isIpn
                    ? 'Alcance de fuente gratuita del IPN más obras conceptuales de respaldo verificadas con alertas en rojo.'
                    : `Obras clave y fuentes académicas de referencia para profundizar en los temas de ${area.shortTitle}.`,
                badge: pdfConfig ? pdfConfig.bibliographyBadge : 'Bibliografía Base',
                pdfUrl: pdfConfig?.bibliographyUrl || null,
                fileName: pdfConfig?.bibliographyFileName || null,
            },
            {
                id: 'err-practica',
                title: 'Retroalimentación por Tema y Soluciones',
                detail: 'Análisis paso a paso de reactivos fallados y práctica dirigida hacia las unidades que debes reforzar.',
                badge: 'Repaso Dirigido',
                actionKind: 'go-practice',
            },
        ],
    };
};

export const CUSTOM_EXAM_TOTAL_QUESTIONS = 120;

export const CUSTOM_EXAM_CATEGORIES = [
    { id: 'all', label: 'Todas' },
    { id: 'base', label: 'Base UNAM' },
    { id: 'transversal', label: 'Habilidades e Idiomas' },
    { id: 'especifico', label: 'Módulos Específicos' },
];

/**
 * Catálogo unificado de asignaturas y módulos vigentes (alcance v1):
 * UNAM, IPN y EXANI-II (Nivel Superior).
 * Las asignaturas exclusivas de otros exámenes (UAM, BUAP, PAA, EXHCOBA, ECOEMS, EXANI-I)
 * fueron depuradas temporalmente; ver DRAFT_ALCANCE_EXAMENES_Y_REACTIVOS.md.
 */
export const customExamSubjects = [
    // Base UNAM y tronco común general
    { id: 'matematicas', name: 'Matemáticas', category: 'base', exams: ['UNAM', 'IPN'] },
    { id: 'espanol', name: 'Español', category: 'base', exams: ['UNAM'] },
    { id: 'fisica', name: 'Física', category: 'base', exams: ['UNAM', 'IPN', 'EXANI-II'] },
    { id: 'quimica', name: 'Química', category: 'base', exams: ['UNAM', 'IPN', 'EXANI-II'] },
    { id: 'biologia', name: 'Biología', category: 'base', exams: ['UNAM', 'IPN', 'EXANI-II'] },
    { id: 'historia-universal', name: 'Historia Universal', category: 'base', exams: ['UNAM', 'IPN', 'EXANI-II'] },
    { id: 'historia-mexico', name: 'Historia de México', category: 'base', exams: ['UNAM', 'IPN', 'EXANI-II'] },
    { id: 'literatura', name: 'Literatura', category: 'base', exams: ['UNAM', 'EXANI-II'] },
    { id: 'geografia', name: 'Geografía', category: 'base', exams: ['UNAM'] },
    { id: 'filosofia', name: 'Filosofía', category: 'base', exams: ['UNAM Área IV', 'EXANI-II'] },

    // Habilidades transversales, razonamiento e idiomas
    { id: 'comprension-lectora', name: 'Comprensión Lectora / Lectura Crítica', category: 'transversal', exams: ['EXANI-II', 'IPN'] },
    { id: 'redaccion-indirecta', name: 'Redacción Indirecta / Competencia Escrita', category: 'transversal', exams: ['EXANI-II', 'IPN'] },
    { id: 'pensamiento-matematico', name: 'Pensamiento y Razonamiento Matemático', category: 'transversal', exams: ['EXANI-II'] },
    { id: 'ingles', name: 'Inglés (Diagnóstico)', category: 'transversal', exams: ['EXANI-II', 'IPN'] },

    // Módulos disciplinares específicos y especialidad
    { id: 'administracion', name: 'Administración', category: 'especifico', exams: ['EXANI-II'] },
    { id: 'aritmetica', name: 'Aritmética Disciplinar', category: 'especifico', exams: ['EXANI-II'] },
    { id: 'calculo', name: 'Cálculo Diferencial e Integral', category: 'especifico', exams: ['EXANI-II'] },
    { id: 'ciencias-salud', name: 'Ciencias de la Salud', category: 'especifico', exams: ['EXANI-II'] },
    { id: 'premedicina', name: 'Premedicina', category: 'especifico', exams: ['EXANI-II'] },
    { id: 'derecho', name: 'Derecho', category: 'especifico', exams: ['EXANI-II'] },
    { id: 'economia', name: 'Economía', category: 'especifico', exams: ['EXANI-II'] },
    { id: 'matematicas-financieras', name: 'Matemáticas Financieras', category: 'especifico', exams: ['EXANI-II'] },
    { id: 'probabilidad-estadistica', name: 'Probabilidad y Estadística', category: 'especifico', exams: ['EXANI-II'] },
    { id: 'psicologia', name: 'Psicología', category: 'especifico', exams: ['EXANI-II'] },
    { id: 'ciencias-experimentales', name: 'Ciencias Experimentales (Módulo General)', category: 'especifico', exams: ['EXANI-II'] },
    { id: 'ciencias-sociales', name: 'Ciencias Sociales (Módulo General)', category: 'especifico', exams: ['EXANI-II'] },
];

const SUBJECT_META_BY_ID = Object.fromEntries(customExamSubjects.map((item) => [item.id, item]));

export const CUSTOM_EXAM_PRESET_GROUPS = [
    {
        id: 'unam',
        label: 'UNAM',
        shortBadge: 'Base UNAM',
        note: 'Distribución oficial exacta del examen UNAM (120 reactivos).',
        defaultVariantByArea: {
            'area-1': 'area-1',
            'area-2': 'area-2',
            'area-3': 'area-3',
            'area-4': 'area-4',
        },
        variants: knowledgeAreas.map((area) => ({
            id: area.id,
            label: `${area.number} · ${area.shortTitle}`,
            shortLabel: area.number,
            distribution: area.subjects.map((subj) => ({ id: subj.id, questions: subj.questions })),
        })),
    },
    {
        id: 'ipn',
        label: 'IPN',
        shortBadge: 'Base IPN (140→120)',
        note: 'Escala proporcional a 120 reactivos de las 3 áreas oficiales del IPN (140 reactivos reales).',
        defaultVariantByArea: {
            'area-1': 'ipn-iycfm',
            'area-2': 'ipn-cmb',
            'area-3': 'ipn-csa',
            'area-4': 'ipn-csa',
        },
        variants: [
            {
                id: 'ipn-iycfm',
                label: 'Área 1 · Ingeniería y Físico-Matemáticas (IyCFM)',
                shortLabel: 'IyCFM',
                distribution: [
                    { id: 'matematicas', questions: 32 },
                    { id: 'comprension-lectora', questions: 17 },
                    { id: 'redaccion-indirecta', questions: 17 },
                    { id: 'fisica', questions: 15 },
                    { id: 'quimica', questions: 14 },
                    { id: 'ingles', questions: 9 },
                    { id: 'historia-mexico', questions: 8 },
                    { id: 'biologia', questions: 8 },
                ],
            },
            {
                id: 'ipn-cmb',
                label: 'Área 2 · Ciencias Médico-Biológicas (CMB)',
                shortLabel: 'CMB',
                distribution: [
                    { id: 'matematicas', questions: 28 },
                    { id: 'comprension-lectora', questions: 17 },
                    { id: 'redaccion-indirecta', questions: 17 },
                    { id: 'quimica', questions: 15 },
                    { id: 'biologia', questions: 15 },
                    { id: 'fisica', questions: 11 },
                    { id: 'ingles', questions: 9 },
                    { id: 'historia-mexico', questions: 8 },
                ],
            },
            {
                id: 'ipn-csa',
                label: 'Área 3 · Ciencias Sociales y Administrativas (CSA)',
                shortLabel: 'CSA',
                distribution: [
                    { id: 'matematicas', questions: 30 },
                    { id: 'redaccion-indirecta', questions: 21 },
                    { id: 'comprension-lectora', questions: 17 },
                    { id: 'historia-mexico', questions: 13 },
                    { id: 'fisica', questions: 11 },
                    { id: 'quimica', questions: 10 },
                    { id: 'biologia', questions: 9 },
                    { id: 'ingles', questions: 9 },
                ],
            },
        ],
    },
    {
        id: 'exani2',
        label: 'EXANI-II',
        shortBadge: 'Base EXANI-II (138)',
        note: 'Estructura oficial EXANI-II: 90 reactivos transversales + 2 módulos disciplinares de 24 (o Premedicina 48); puedes sumar Inglés diagnóstico (+30).',
        defaultVariantByArea: {
            'area-1': 'exani2-ing',
            'area-2': 'exani2-salud',
            'area-3': 'exani2-sociales',
            'area-4': 'exani2-humanidades',
        },
        variants: [
            {
                id: 'exani2-ing',
                label: 'Ingenierías y Exactas (Cálculo + Física)',
                shortLabel: 'Ingenierías',
                distribution: [
                    { id: 'comprension-lectora', questions: 30 },
                    { id: 'redaccion-indirecta', questions: 30 },
                    { id: 'pensamiento-matematico', questions: 30 },
                    { id: 'calculo', questions: 24 },
                    { id: 'fisica', questions: 24 },
                ],
            },
            {
                id: 'exani2-salud',
                label: 'Ciencias de la Salud (Premedicina 48)',
                shortLabel: 'Premedicina',
                distribution: [
                    { id: 'comprension-lectora', questions: 30 },
                    { id: 'redaccion-indirecta', questions: 30 },
                    { id: 'pensamiento-matematico', questions: 30 },
                    { id: 'premedicina', questions: 48 },
                ],
            },
            {
                id: 'exani2-sociales',
                label: 'Económico-Admin. (Administración + Economía)',
                shortLabel: 'Admin. y Economía',
                distribution: [
                    { id: 'comprension-lectora', questions: 30 },
                    { id: 'redaccion-indirecta', questions: 30 },
                    { id: 'pensamiento-matematico', questions: 30 },
                    { id: 'administracion', questions: 24 },
                    { id: 'economia', questions: 24 },
                ],
            },
            {
                id: 'exani2-humanidades',
                label: 'Humanidades (Literatura + Filosofía)',
                shortLabel: 'Humanidades',
                distribution: [
                    { id: 'comprension-lectora', questions: 30 },
                    { id: 'redaccion-indirecta', questions: 30 },
                    { id: 'pensamiento-matematico', questions: 30 },
                    { id: 'literatura', questions: 24 },
                    { id: 'filosofia', questions: 24 },
                ],
            },
        ],
    },
];

export const getPresetGroupById = (examId) =>
    CUSTOM_EXAM_PRESET_GROUPS.find((g) => g.id === examId) || CUSTOM_EXAM_PRESET_GROUPS[0];

export const getDefaultVariantForArea = (examId, areaId) => {
    const group = getPresetGroupById(examId);
    return group.defaultVariantByArea?.[areaId] || group.variants[0].id;
};

export const getCustomExamPresetMeta = (examId, variantId) => {
    const group = getPresetGroupById(examId);
    const variant = group.variants.find((v) => v.id === variantId) || group.variants[0];
    return { group, variant };
};

export const buildCustomExamPreset = (examId, variantId) => {
    const { variant } = getCustomExamPresetMeta(examId, variantId);
    return variant.distribution
        .map((entry) => {
            const meta = SUBJECT_META_BY_ID[entry.id];
            if (!meta) return null;
            return {
                id: meta.id,
                name: meta.name,
                questions: entry.questions,
                exams: meta.exams,
                category: meta.category,
            };
        })
        .filter(Boolean);
};

export const buildBaseAllocationsFromArea = (area) =>
    buildCustomExamPreset('unam', area?.id || 'area-1');

export const EXANI2_TOTAL_SCORED_QUESTIONS = 138;
export const EXANI2_MODULES_REQUIRED_QUESTIONS = 48;

export const EXANI2_TRANSVERSAL_ALLOCATIONS = [
    { id: 'comprension-lectora', name: 'Comprensión Lectora', questions: 30 },
    { id: 'redaccion-indirecta', name: 'Redacción Indirecta', questions: 30 },
    { id: 'pensamiento-matematico', name: 'Pensamiento Matemático', questions: 30 },
];

export const EXANI2_ENGLISH_ALLOCATION = {
    id: 'ingles',
    name: 'Inglés (Diagnóstico B1)',
    questions: 30,
};

export const EXANI2_SPECIFIC_MODULES = [
    { id: 'premedicina', name: 'Premedicina', questions: 48, note: 'Equivale a 2 módulos' },
    { id: 'administracion', name: 'Administración', questions: 24 },
    { id: 'aritmetica', name: 'Aritmética', questions: 24 },
    { id: 'biologia', name: 'Biología', questions: 24 },
    { id: 'calculo', name: 'Cálculo Diferencial e Integral', questions: 24 },
    { id: 'ciencias-salud', name: 'Ciencias de la Salud', questions: 24 },
    { id: 'derecho', name: 'Derecho', questions: 24 },
    { id: 'economia', name: 'Economía', questions: 24 },
    { id: 'filosofia', name: 'Filosofía', questions: 24 },
    { id: 'fisica', name: 'Física', questions: 24 },
    { id: 'historia', name: 'Historia', questions: 24 },
    { id: 'literatura', name: 'Literatura', questions: 24 },
    { id: 'matematicas-financieras', name: 'Matemáticas Financieras', questions: 24 },
    { id: 'probabilidad-estadistica', name: 'Probabilidad y Estadística', questions: 24 },
    { id: 'psicologia', name: 'Psicología', questions: 24 },
    { id: 'quimica', name: 'Química', questions: 24 },
];

const EXANI2_MODULE_BY_ID = Object.fromEntries(EXANI2_SPECIFIC_MODULES.map((m) => [m.id, m]));

export const buildExaniExamAllocations = (selectedModuleIds = [], includeEnglish = false) => {
    const base = EXANI2_TRANSVERSAL_ALLOCATIONS.map((entry) => ({
        id: entry.id,
        name: entry.name,
        questions: entry.questions,
    }));
    const modules = (selectedModuleIds || [])
        .map((id) => EXANI2_MODULE_BY_ID[id])
        .filter(Boolean)
        .map((mod) => ({
            id: mod.id,
            name: mod.name,
            questions: mod.questions,
        }));
    const english = includeEnglish ? [{ ...EXANI2_ENGLISH_ALLOCATION }] : [];
    return [...base, ...modules, ...english];
};

/* =========================================================================
 * Catálogo unificado de Guías de Estudio y Temarios por Universidad
 * (UNAM · 4 áreas, IPN · 3 áreas, EXANI-II · Tronco Transversal + 4 perfiles)
 * ========================================================================= */

export const GUIDE_UNIVERSITIES = [
    {
        id: 'unam',
        label: 'UNAM',
        fullName: 'Universidad Nacional Autónoma de México',
        meta: '4 áreas · 120 reactivos · 45 PDFs',
        description: 'Guías completas, compendios bibliográficos y fichas por asignatura calibradas para Área I–IV.',
    },
    {
        id: 'ipn',
        label: 'IPN',
        fullName: 'Instituto Politécnico Nacional',
        meta: '3 áreas · 140 reactivos · 30 PDFs',
        description: 'Temario oficial vigente por área (IyCFM, CMB y CSA), incluida Física diferenciada y respaldo conceptual.',
    },
    {
        id: 'exani2',
        label: 'EXANI-II',
        fullName: 'Ceneval · Admisión Educación Superior',
        meta: 'Tronco transversal + 4 perfiles · 6 PDFs',
        description: 'Cobertura del Tronco Transversal (90 reactivos transversales + 30 de Inglés diagnóstico) y mapa de módulos específicos.',
    },
];

const IPN_COMMON_TOPICS = {
    matematicas: [
        'Pensamiento matemático y álgebra real/fraccionaria',
        'Geometría, trigonometría, analítica y coordenadas polares',
        'Cálculo diferencial, cálculo integral y probabilidad (Bayes)',
    ],
    'competencia-lectora': [
        'Textos informativos (expositivos y argumentativos)',
        'Textos literarios (narrativa, poesía y figuras retóricas)',
        'Texto periodístico (estructura de noticia y opinión)',
    ],
    'competencia-escrita': [
        'Gramática, concordancia (nominal, verbal y de polaridad) y cohesión',
        'Semántica y normativa ortográfica vigente',
        'Vicios del lenguaje, conectores y aparato crítico APA',
    ],
    ingles: [
        'Vínculos familiares, descripciones y rutinas (My Daily Environment)',
        'Lectura selectiva en reseñas, compras, avisos y reservaciones',
        'Comprensión de noticias, relatos y material informativo breve',
    ],
    historia: [
        'Historia de México Contemporáneo (Independencia a Neoliberalismo)',
        'Modos de producción, Crisis de 1929 y orden geopolítico de postguerra',
        'Modelos económicos en México, globalización y estructura constitucional',
    ],
    biologia: [
        'Biología básica, celular, microscopía y biomoléculas',
        'Biología humana: histología, aparatos, sistemas endócrino y nervioso',
        'Continuidad biológica: genética postmendeliana, Hardy-Weinberg y evolución',
    ],
    quimica: [
        'Química I y II: estructura atómica, enlace, nomenclatura y estequiometría',
        'Química II y III: carbono (sp³, sp², sp), nomenclatura IUPAC, benceno y electroquímica',
        'Química IV: termoquímica, pH, equilibrio químico, tecnología química y LGEEPA',
    ],
};

const IPN_PHYSICS_TOPICS_BY_AREA = {
    'ipn-iycfm': [
        'Mediciones, álgebra vectorial, estática y dinámica con leyes de Newton',
        'Mecánica de fluidos (Pascal, Bernoulli, Torricelli) y termodinámica',
        'Electrostática (Gauss), electrodinámica (Kirchhoff), electromagnetismo y ondas',
    ],
    'ipn-cmb': [
        'Método experimental, álgebra vectorial, mecánica y sólidos',
        'Fluidomecánica biológica (capilaridad, difusión, ósmosis, Pitot y Venturi)',
        'Termodinámica, acústica médica, electricidad, circuitos LRC/Maxwell y óptica geométrica',
    ],
    'ipn-csa': [
        'Sistemas de unidades, cantidades vectoriales y condiciones de equilibrio',
        'Cinemática (MRU, MRUV, caída libre, parabólico) y leyes de Newton',
        'Propiedades de la materia, calorimetría, ondas, luz y ley de Ohm básica',
    ],
};

const EXANI2_TRANSVERSAL_TOPICS = {
    'comprension-lectora': [
        'Ámbito de estudio: textos argumentativo-periodísticos y ensayos académicos',
        'Ámbito literario: interpretación y recursos retóricos en cuento y poema',
        'Ámbito de participación social: rastreo de requisitos en noticias y documentos',
    ],
    'redaccion-indirecta': [
        'Dimensión comunicativa: adecuación de registro y estructura por género textual',
        'Dimensión gramatical y semántica: concordancia, cohesión y precisión léxica',
        'Dimensión ortográfica: grafofonética, signos de puntuación y acentuación',
    ],
    'pensamiento-matematico': [
        'Comprensión de lo matemático: conexiones, estimación y sentido numérico',
        'Matematización: desarrollo de usos (cuadráticas, trigonometría, dispersión)',
        'Lenguaje matemático y resignificaciones (sistemas 2×2/3×3, variación tabular y cuartiles)',
    ],
    'ingles-diagnostico': [
        'Comprensión lectora MCER B1: orientación global (skimming) y rastreo de argumentos',
        'Redacción indirecta creativa: tiempos verbales, cohesión y vocabulario expresivo',
        'Redacción de reportes y ensayos breves: conectores lógicos y registro académico',
    ],
};

const EXANI2_SPECIFIC_TOPICS = {
    administracion: [
        'Subárea 1. Fundamentos (10 reactivos): teorías administrativas, clasificación de empresas y recursos',
        'Subárea 2. Proceso administrativo (14 reactivos): planeación, organización, dirección y control',
    ],
    aritmetica: [
        'Subárea 1. Principios de números reales (14 reactivos): operaciones básicas, enteros, fracciones, potencias y jerarquía',
        'Subárea 2. Problemas con números racionales (10 reactivos): razón, proporción, variaciones y porcentaje',
    ],
    biologia: [
        'Subárea 1. La célula (12 reactivos): teoría celular, organelos, metabolismo y división celular',
        'Subárea 2. Biodiversidad (12 reactivos): genética mendeliana, mecanismos evolutivos y ecología',
    ],
    calculo: [
        'Subárea 1. Cálculo diferencial (12 reactivos): límites, continuidad, derivada y optimización',
        'Subárea 2. Cálculo integral (12 reactivos): antiderivada, técnicas de integración y área bajo la curva',
    ],
    'ciencias-salud': [
        'Subárea 1. Proceso salud-enfermedad (11 reactivos): tríada ecológica e historia natural de la enfermedad',
        'Subárea 2. Morfofisiología humana (13 reactivos): planimetría y anatomía funcional de aparatos y sistemas',
    ],
    derecho: [
        'Subárea 1. Nociones de Derecho (10 reactivos): fuentes, clasificación de normas y conceptos fundamentales',
        'Subárea 2. Ramas del derecho (14 reactivos): constitucional, civil, penal, laboral, mercantil y procesal',
    ],
    economia: [
        'Subárea 1. Principios de economía (10 reactivos): escasez, factores productivos y pensamiento económico',
        'Subárea 2. Microeconomía y Macroeconomía (14 reactivos): oferta, demanda, PIB, inflación y política económica',
    ],
    filosofia: [
        'Subárea 1. Fundamentos (10 reactivos): asombro filosófico, filosofía clásica y tradiciones de México',
        'Subárea 2. Quehacer filosófico (14 reactivos): ética, bioética, epistemología, lógica y discursos culturales',
    ],
    fisica: [
        'Subárea 1. Mecánica (10 reactivos): estática, fuerzas coplanares, movimiento circular y conservación del momento',
        'Subárea 2. Óptica, ondas y electromagnetismo (14 reactivos): circuitos, magnetismo, sonido y luz',
    ],
    historia: [
        'Subárea 1. Historia de México (14 reactivos): México prehispánico, Colonia, Reforma, Revolución y siglo XX',
        'Subárea 2. Historia Universal (10 reactivos): imperialismo, guerras mundiales, Guerra Fría y mundo contemporáneo',
    ],
    literatura: [
        'Subárea 1. Ubicación espacio temporal (10 reactivos): épocas, corrientes y autores clásicos y modernos',
        'Subárea 2. Géneros literarios (14 reactivos): narrativa, lírica, dramaturgia y figuras retóricas',
    ],
    'matematicas-financieras': [
        'Subárea 1. Elementos financieros básicos (14 reactivos): razones, proporciones, porcentajes y descuentos',
        'Subárea 2. Interés simple (10 reactivos): capital, tasa, plazo, monto y saldo insoluto',
    ],
    premedicina: [
        'Subárea 1. Salud pública y medicina comunitaria (10 reactivos): tríada ecológica y niveles de prevención',
        'Subárea 2. Anatomía y fisiología (18 reactivos): planimetría y homeostasis sistémica',
        'Subárea 3. Biología celular y microbiología (10 reactivos): organelos, bacterias, virus y parásitos',
        'Subárea 4. Bioquímica y biología molecular (10 reactivos): membrana, transporte celular y biomoléculas',
    ],
    'probabilidad-estadistica': [
        'Subárea 1. Estadística (12 reactivos): variables, medidas de tendencia central, dispersión y distribución normal',
        'Subárea 2. Probabilidad (12 reactivos): conjuntos, combinatoria, eventos y axiomas de probabilidad',
    ],
    psicologia: [
        'Subárea 1. Bases biopsicosociales (14 reactivos): sistema nervioso, sensopercepción, memoria, emoción y motivación',
        'Subárea 2. Aportaciones de la Psicología (10 reactivos): aprendizaje, desarrollo cognitivo y enfoques terapéuticos',
    ],
    quimica: [
        'Subárea 1. Fundamentos generales (14 reactivos): enlaces químicos, soluciones, estequiometría, pH y equilibrio',
        'Subárea 2. Química orgánica (10 reactivos): hibridación del carbono, grupos funcionales y biomoléculas',
    ],
};

const IPN_PDF_META = {
    'ipn-iycfm': {
        areaId: 'ipn-iycfm',
        number: 'IPN · Área 1',
        shortBadge: 'IPN Área 1 (IyCFM)',
        shortTitle: 'Ingeniería y Ciencias Físico-Matemáticas',
        title: 'IPN Área 1: Ingeniería y Ciencias Físico-Matemáticas (IyCFM)',
        description:
            'Orientada a ingenierías (ESIME, ESIA, ESIQIE, UPIITA, ESCOM) y Física/Matemáticas (ESFM). Integra Matemáticas con Cálculo, Química I–IV y Física para ICFM.',
        careersSummary: ['ESIME', 'ESIA', 'ESIQIE', 'UPIITA', 'ESCOM', 'ESFM'],
        totalLabel: '140 reactivos oficiales · Simulador 120',
        guideUrl: '/guias/ipn-iycfm/Guia_Estudio_IPN_IyCFM.pdf',
        guideFileName: 'Guia_Estudio_UniEXAMinate_IPN_IyCFM.pdf',
        guideBadge: 'PDF · 42 págs.',
        bibliographyUrl: '/guias/ipn-iycfm/Bibliografia_IPN_IyCFM.pdf',
        bibliographyFileName: 'Bibliografia_Respaldo_UniEXAMinate_IPN_IyCFM.pdf',
        bibliographyBadge: 'PDF · 14 págs.',
        subjectBasePath: '/guias/ipn-iycfm/materias',
        supportCard: {
            title: 'Programa Diferenciado · Física para ICFM',
            detail: '12 bloques específicos del Área 1: Ley de Gauss, circuitos Kirchhoff, Biot-Savart, histéresis y fluidos.',
            badge: 'Especificidad IyCFM',
        },
        subjects: [
            { id: 'matematicas', name: 'Matemáticas', countLabel: '37/140 IPN · 32 en sim. 120', weightSummary: '37 de 140 reactivos oficiales · 32 en simulador de 120' },
            { id: 'competencia-lectora', name: 'Competencia Lectora', countLabel: '20/140 IPN · 17 en sim. 120', weightSummary: '20 de 140 reactivos oficiales · 17 en simulador de 120' },
            { id: 'competencia-escrita', name: 'Competencia Escrita', countLabel: '20/140 IPN · 17 en sim. 120', weightSummary: '20 de 140 reactivos oficiales · 17 en simulador de 120' },
            { id: 'fisica', name: 'Física para ICFM', countLabel: '17/140 IPN · 15 en sim. 120', weightSummary: '17 de 140 reactivos oficiales · 15 en simulador de 120' },
            { id: 'quimica', name: 'Química', countLabel: '17/140 IPN · 14 en sim. 120', weightSummary: '17 de 140 reactivos oficiales · 14 en simulador de 120' },
            { id: 'ingles', name: 'Inglés', countLabel: '10/140 IPN · 9 en sim. 120', weightSummary: '10 de 140 reactivos oficiales · 9 en simulador de 120' },
            { id: 'historia', name: 'Historia y Entorno Socioeconómico', countLabel: '10/140 IPN · 8 en sim. 120', weightSummary: '10 de 140 reactivos oficiales · 8 en simulador de 120' },
            { id: 'biologia', name: 'Biología', countLabel: '9/140 IPN · 8 en sim. 120', weightSummary: '9 de 140 reactivos oficiales · 8 en simulador de 120' },
        ],
    },
    'ipn-cmb': {
        areaId: 'ipn-cmb',
        number: 'IPN · Área 2',
        shortBadge: 'IPN Área 2 (CMB)',
        shortTitle: 'Ciencias Médico-Biológicas',
        title: 'IPN Área 2: Ciencias Médico-Biológicas (CMB)',
        description:
            'Orientada a Medicina, Homeopatía, Odontología, Enfermería, Nutrición y Ciencias Biológicas (ESM, ENMH, CICS, ENCB). Refuerza Biología, Química y Física para CMB.',
        careersSummary: ['ESM', 'ENMH', 'CICS Medicina', 'ENCB', 'Enfermería'],
        totalLabel: '140 reactivos oficiales · Simulador 120',
        guideUrl: '/guias/ipn-cmb/Guia_Estudio_IPN_CMB.pdf',
        guideFileName: 'Guia_Estudio_UniEXAMinate_IPN_CMB.pdf',
        guideBadge: 'PDF · 41 págs.',
        bibliographyUrl: '/guias/ipn-cmb/Bibliografia_IPN_CMB.pdf',
        bibliographyFileName: 'Bibliografia_Respaldo_UniEXAMinate_IPN_CMB.pdf',
        bibliographyBadge: 'PDF · 14 págs.',
        subjectBasePath: '/guias/ipn-cmb/materias',
        supportCard: {
            title: 'Programa Diferenciado · Física para CMB',
            detail: '12 bloques orientados a ciencias de la salud: ósmosis, capilaridad, Pitot/Venturi, acústica médica y óptica.',
            badge: 'Especificidad CMB',
        },
        subjects: [
            { id: 'matematicas', name: 'Matemáticas', countLabel: '33/140 IPN · 28 en sim. 120', weightSummary: '33 de 140 reactivos oficiales · 28 en simulador de 120' },
            { id: 'competencia-lectora', name: 'Competencia Lectora', countLabel: '20/140 IPN · 17 en sim. 120', weightSummary: '20 de 140 reactivos oficiales · 17 en simulador de 120' },
            { id: 'competencia-escrita', name: 'Competencia Escrita', countLabel: '20/140 IPN · 17 en sim. 120', weightSummary: '20 de 140 reactivos oficiales · 17 en simulador de 120' },
            { id: 'biologia', name: 'Biología', countLabel: '17/140 IPN · 15 en sim. 120', weightSummary: '17 de 140 reactivos oficiales · 15 en simulador de 120' },
            { id: 'quimica', name: 'Química', countLabel: '17/140 IPN · 15 en sim. 120', weightSummary: '17 de 140 reactivos oficiales · 15 en simulador de 120' },
            { id: 'fisica', name: 'Física para CMB', countLabel: '13/140 IPN · 11 en sim. 120', weightSummary: '13 de 140 reactivos oficiales · 11 en simulador de 120' },
            { id: 'ingles', name: 'Inglés', countLabel: '10/140 IPN · 9 en sim. 120', weightSummary: '10 de 140 reactivos oficiales · 9 en simulador de 120' },
            { id: 'historia', name: 'Historia y Entorno Socioeconómico', countLabel: '10/140 IPN · 8 en sim. 120', weightSummary: '10 de 140 reactivos oficiales · 8 en simulador de 120' },
        ],
    },
    'ipn-csa': {
        areaId: 'ipn-csa',
        number: 'IPN · Área 3',
        shortBadge: 'IPN Área 3 (CSA)',
        shortTitle: 'Ciencias Sociales y Administrativas',
        title: 'IPN Área 3: Ciencias Sociales y Administrativas (CSA)',
        description:
            'Orientada a Contaduría, Negocios Internacionales, Economía, Turismo y Psicología/Trabajo Social en CICS (ESCA, ESE, EST, CICS-UST). Mayor énfasis en Escrita e Historia.',
        careersSummary: ['ESCA', 'ESE Economía', 'EST Turismo', 'CICS Psicología'],
        totalLabel: '140 reactivos oficiales · Simulador 120',
        guideUrl: '/guias/ipn-csa/Guia_Estudio_IPN_CSA.pdf',
        guideFileName: 'Guia_Estudio_UniEXAMinate_IPN_CSA.pdf',
        guideBadge: 'PDF · 40 págs.',
        bibliographyUrl: '/guias/ipn-csa/Bibliografia_IPN_CSA.pdf',
        bibliographyFileName: 'Bibliografia_Respaldo_UniEXAMinate_IPN_CSA.pdf',
        bibliographyBadge: 'PDF · 13 págs.',
        subjectBasePath: '/guias/ipn-csa/materias',
        supportCard: {
            title: 'Programa Diferenciado · Física para CSA',
            detail: '8 unidades introductorias de mecánica, calorimetría, ondas y electricidad básica más Entorno Socioeconómico.',
            badge: 'Especificidad CSA',
        },
        subjects: [
            { id: 'matematicas', name: 'Matemáticas', countLabel: '30 en sim. 120 (escala IPN 140)', weightSummary: '30 de 120 reactivos en simulador (proporcional a 140 oficiales)' },
            { id: 'competencia-escrita', name: 'Competencia Escrita', countLabel: '21 en sim. 120 (escala IPN 140)', weightSummary: '21 de 120 reactivos en simulador (proporcional a 140 oficiales)' },
            { id: 'competencia-lectora', name: 'Competencia Lectora', countLabel: '17 en sim. 120 (escala IPN 140)', weightSummary: '17 de 120 reactivos en simulador (proporcional a 140 oficiales)' },
            { id: 'historia', name: 'Historia y Entorno Socioeconómico', countLabel: '13 en sim. 120 (escala IPN 140)', weightSummary: '13 de 120 reactivos en simulador (proporcional a 140 oficiales)' },
            { id: 'fisica', name: 'Física para CSA', countLabel: '11 en sim. 120 (escala IPN 140)', weightSummary: '11 de 120 reactivos en simulador (proporcional a 140 oficiales)' },
            { id: 'quimica', name: 'Química', countLabel: '10 en sim. 120 (escala IPN 140)', weightSummary: '10 de 120 reactivos en simulador (proporcional a 140 oficiales)' },
            { id: 'biologia', name: 'Biología', countLabel: '9 en sim. 120 (escala IPN 140)', weightSummary: '9 de 120 reactivos en simulador (proporcional a 140 oficiales)' },
            { id: 'ingles', name: 'Inglés', countLabel: '9 en sim. 120 (escala IPN 140)', weightSummary: '9 de 120 reactivos en simulador (proporcional a 140 oficiales)' },
        ],
    },
};

const EXANI2_PROFILE_DETAILS = {
    'exani2-ing': {
        shortTitle: 'Ingenierías y Exactas',
        title: 'EXANI-II · Tronco Transversal + Perfil Ingenierías y Exactas',
        description:
            'Prepara los 90 reactivos del Tronco Transversal obligatorio (65.22 % del puntaje global) e Inglés B1 para ingenierías, computación, arquitectura y ciencias exactas.',
        careersSummary: ['Ingenierías', 'Sistemas / IA', 'Arquitectura'],
        profileModules: ['Cálculo Diferencial e Integral (24 reactivos)', 'Física (24 reactivos)'],
    },
    'exani2-salud': {
        shortTitle: 'Ciencias de la Salud',
        title: 'EXANI-II · Tronco Transversal + Perfil Ciencias de la Salud',
        description:
            'Cubre al 100 % el Tronco Transversal e Inglés diagnóstico B1 para Medicina, Enfermería, Odontología, Nutrición y Psicología.',
        careersSummary: ['Medicina', 'Enfermería', 'Psicología'],
        profileModules: ['Premedicina (módulo único de 48 reactivos) o Biología + Ciencias de la Salud'],
    },
    'exani2-sociales': {
        shortTitle: 'Económico-Administrativa',
        title: 'EXANI-II · Tronco Transversal + Perfil Económico-Administrativo',
        description:
            'Domina Comprensión lectora, Redacción indirecta y Pensamiento matemático (90 reactivos globales) para Administración, Derecho, Contaduría y Economía.',
        careersSummary: ['Administración', 'Derecho', 'Economía'],
        profileModules: ['Administración (24 reactivos)', 'Economía / Derecho (24 reactivos)'],
    },
    'exani2-humanidades': {
        shortTitle: 'Humanidades y Artes',
        title: 'EXANI-II · Tronco Transversal + Perfil Humanidades y Artes',
        description:
            'Consolida habilidades verbales, argumentación escrita, razonamiento matemático e Inglés B1 para Pedagogía, Comunicación, Diseño y Letras.',
        careersSummary: ['Pedagogía', 'Diseño', 'Letras'],
        profileModules: ['Literatura (24 reactivos)', 'Filosofía (24 reactivos)'],
    },
};

const EXANI2_SHARED_SUBJECTS = [
    { id: 'comprension-lectora', name: 'Comprensión Lectora', countLabel: '30 transversales', weightSummary: '30 de 138 reactivos con puntaje (21.74 %)' },
    { id: 'redaccion-indirecta', name: 'Redacción Indirecta', countLabel: '30 transversales', weightSummary: '30 de 138 reactivos con puntaje (21.74 %)' },
    { id: 'pensamiento-matematico', name: 'Pensamiento Matemático', countLabel: '30 transversales', weightSummary: '30 de 138 reactivos con puntaje (21.74 %)' },
    { id: 'ingles-diagnostico', name: 'Inglés (Diagnóstico B1)', countLabel: '30 diagnósticos (B1)', weightSummary: '30 reactivos diagnósticos (no cuentan en puntaje global)' },
    { id: 'premedicina', name: 'Premedicina', countLabel: 'Módulo · 48 reactivos', weightSummary: 'Módulo específico equivalente a 2 módulos (48 de 138 globales)' },
    { id: 'administracion', name: 'Administración', countLabel: 'Módulo · 24 reactivos', weightSummary: 'Módulo específico EXANI-II (24 de 138 reactivos)' },
    { id: 'aritmetica', name: 'Aritmética', countLabel: 'Módulo · 24 reactivos', weightSummary: 'Módulo específico EXANI-II (24 de 138 reactivos)' },
    { id: 'biologia', name: 'Biología', countLabel: 'Módulo · 24 reactivos', weightSummary: 'Módulo específico EXANI-II (24 de 138 reactivos)' },
    { id: 'calculo', name: 'Cálculo Diferencial e Integral', countLabel: 'Módulo · 24 reactivos', weightSummary: 'Módulo específico EXANI-II (24 de 138 reactivos)' },
    { id: 'ciencias-salud', name: 'Ciencias de la Salud', countLabel: 'Módulo · 24 reactivos', weightSummary: 'Módulo específico EXANI-II (24 de 138 reactivos)' },
    { id: 'derecho', name: 'Derecho', countLabel: 'Módulo · 24 reactivos', weightSummary: 'Módulo específico EXANI-II (24 de 138 reactivos)' },
    { id: 'economia', name: 'Economía', countLabel: 'Módulo · 24 reactivos', weightSummary: 'Módulo específico EXANI-II (24 de 138 reactivos)' },
    { id: 'filosofia', name: 'Filosofía', countLabel: 'Módulo · 24 reactivos', weightSummary: 'Módulo específico EXANI-II (24 de 138 reactivos)' },
    { id: 'fisica', name: 'Física', countLabel: 'Módulo · 24 reactivos', weightSummary: 'Módulo específico EXANI-II (24 de 138 reactivos)' },
    { id: 'historia', name: 'Historia', countLabel: 'Módulo · 24 reactivos', weightSummary: 'Módulo específico EXANI-II (24 de 138 reactivos)' },
    { id: 'literatura', name: 'Literatura', countLabel: 'Módulo · 24 reactivos', weightSummary: 'Módulo específico EXANI-II (24 de 138 reactivos)' },
    { id: 'matematicas-financieras', name: 'Matemáticas Financieras', countLabel: 'Módulo · 24 reactivos', weightSummary: 'Módulo específico EXANI-II (24 de 138 reactivos)' },
    { id: 'probabilidad-estadistica', name: 'Probabilidad y Estadística', countLabel: 'Módulo · 24 reactivos', weightSummary: 'Módulo específico EXANI-II (24 de 138 reactivos)' },
    { id: 'psicologia', name: 'Psicología', countLabel: 'Módulo · 24 reactivos', weightSummary: 'Módulo específico EXANI-II (24 de 138 reactivos)' },
    { id: 'quimica', name: 'Química', countLabel: 'Módulo · 24 reactivos', weightSummary: 'Módulo específico EXANI-II (24 de 138 reactivos)' },
];

export const getAreaAccentPalette = (areaOrGuideId) => {
    const baseId =
        areaOrGuideId === 'ipn-iycfm' || areaOrGuideId === 'exani2-ing'
            ? 'area-1'
            : areaOrGuideId === 'ipn-cmb' || areaOrGuideId === 'exani2-salud'
              ? 'area-2'
              : areaOrGuideId === 'ipn-csa' || areaOrGuideId === 'exani2-sociales'
                ? 'area-3'
                : areaOrGuideId === 'exani2-humanidades'
                  ? 'area-4'
                  : AREA_ACCENT_PALETTE[areaOrGuideId]
                    ? areaOrGuideId
                    : 'area-1';
    return AREA_ACCENT_PALETTE[baseId] || AREA_ACCENT_PALETTE['area-1'];
};

export const getGuideCatalogForUniversity = (universityId) => {
    if (universityId === 'ipn') {
        return ['ipn-iycfm', 'ipn-cmb', 'ipn-csa'].map((areaId) => {
            const item = IPN_PDF_META[areaId];
            return {
                id: item.areaId,
                universityId: 'ipn',
                number: item.number,
                shortBadge: item.shortBadge,
                shortTitle: item.shortTitle,
                title: item.title,
                description: item.description,
                careersSample: item.careersSummary,
                totalLabel: item.totalLabel,
                ...getAreaAccentPalette(item.areaId),
                pdfConfig: {
                    guideUrl: item.guideUrl,
                    guideFileName: item.guideFileName,
                    guideBadge: item.guideBadge,
                    bibliographyUrl: item.bibliographyUrl,
                    bibliographyFileName: item.bibliographyFileName,
                    bibliographyBadge: item.bibliographyBadge,
                    subjectBasePath: item.subjectBasePath,
                },
                supportCard: item.supportCard,
                subjects: item.subjects,
                examPreset: { examId: 'ipn', variantId: item.areaId },
            };
        });
    }

    if (universityId === 'exani2') {
        return ['exani2-ing', 'exani2-salud', 'exani2-sociales', 'exani2-humanidades'].map((variantId) => {
            const profile = EXANI2_PROFILE_DETAILS[variantId];
            return {
                id: variantId,
                universityId: 'exani2',
                number: 'EXANI-II · Transversal',
                shortBadge: `EXANI-II · ${profile.shortTitle}`,
                shortTitle: profile.shortTitle,
                title: profile.title,
                description: profile.description,
                careersSample: profile.careersSummary,
                profileModules: profile.profileModules,
                totalLabel: '138 con puntaje (90 transversales + 48 módulos) + 30 Inglés B1',
                ...getAreaAccentPalette(variantId),
                pdfConfig: {
                    guideUrl: '/guias/exani-ii/Guia_Estudio_EXANI_II_Transversal.pdf',
                    guideFileName: 'Guia_Estudio_UniEXAMinate_EXANI_II_Transversal.pdf',
                    guideBadge: 'PDF · 21 págs.',
                    bibliographyUrl: '/guias/exani-ii/Bibliografia_EXANI_II_Transversal.pdf',
                    bibliographyFileName: 'Bibliografia_Recomendada_UniEXAMinate_EXANI_II.pdf',
                    bibliographyBadge: 'PDF · 6 págs.',
                    subjectBasePath: '/guias/exani-ii/materias',
                },
                supportCard: {
                    title: 'Mapa de 18 Módulos Específicos y Tiempos',
                    detail: 'Tabla oficial de los 18 módulos disciplinares de Ceneval y equivalencia de tiempo 270 vs 180 minutos.',
                    badge: 'En Guía Transversal',
                },
                subjects: EXANI2_SHARED_SUBJECTS,
                examPreset: { examId: 'exani2', variantId },
            };
        });
    }

    return knowledgeAreas.map((area) => {
        const pdfConfig = AREA_PDF_RESOURCES[area.id];
        const supportCard = AREA_SUPPORT_GUIDE[area.id] || AREA_SUPPORT_GUIDE['area-1'];
        return {
            id: area.id,
            universityId: 'unam',
            number: `UNAM · ${area.number}`,
            shortBadge: area.number,
            shortTitle: area.shortTitle,
            title: area.title,
            description: area.description,
            careersSample: area.careersSample,
            totalLabel: '120 reactivos · 180 min',
            ...getAreaAccentPalette(area.id),
            pdfConfig,
            supportCard,
            subjects: area.subjects.map((subj) => ({
                ...subj,
                countLabel: `${subj.questions} reactivos`,
                weightSummary: `${subj.questions} de 120 reactivos`,
            })),
            examPreset: { examId: 'unam', variantId: area.id },
        };
    });
};

export const mapBaseAreaToGuideAreaId = (universityId, baseAreaId) => {
    if (universityId === 'ipn') {
        return getDefaultVariantForArea('ipn', baseAreaId);
    }
    if (universityId === 'exani2') {
        return getDefaultVariantForArea('exani2', baseAreaId);
    }
    return baseAreaId || 'area-1';
};

export const mapGuideAreaToBaseAreaId = (guideAreaId) => {
    if (guideAreaId === 'ipn-iycfm' || guideAreaId === 'exani2-ing') return 'area-1';
    if (guideAreaId === 'ipn-cmb' || guideAreaId === 'exani2-salud') return 'area-2';
    if (guideAreaId === 'ipn-csa' || guideAreaId === 'exani2-sociales') return 'area-3';
    if (guideAreaId === 'exani2-humanidades') return 'area-4';
    if (knowledgeAreas.some((a) => a.id === guideAreaId)) return guideAreaId;
    return 'area-1';
};

export const getGuideSubjectTopics = (universityId, guideAreaId, subjectId) => {
    if (universityId === 'ipn') {
        if (subjectId === 'fisica') {
            return IPN_PHYSICS_TOPICS_BY_AREA[guideAreaId] || IPN_PHYSICS_TOPICS_BY_AREA['ipn-iycfm'];
        }
        return IPN_COMMON_TOPICS[subjectId] || [];
    }
    if (universityId === 'exani2') {
        return EXANI2_TRANSVERSAL_TOPICS[subjectId] || EXANI2_SPECIFIC_TOPICS[subjectId] || [];
    }
    return getAreaSubjectTopics(guideAreaId, subjectId);
};
