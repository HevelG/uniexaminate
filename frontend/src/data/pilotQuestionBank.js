import { buildCustomExamPreset, getGuideCatalogForUniversity, knowledgeAreas } from './knowledgeAreas.js';

/**
 * Banco piloto curado de reactivos tipo examen de admisión (4 opciones A-D)
 * con explicación didáctica y referencia al temario/guía oficial de UniEXAMínate.
 * NOTA: Cada sesión del prototipo toma subconjuntos únicos sin duplicar reactivos.
 */
export const PILOT_QUESTION_BANK = [
    // ================= MATEMÁTICAS =================
    {
        id: 'mat-01',
        subjectId: 'matematicas',
        subjectName: 'Matemáticas',
        topic: 'Álgebra y ecuaciones lineales',
        stem: 'Si 3(2x − 4) + 5 = 2x + 9, ¿cuál es el valor de x?',
        options: ['x = 4', 'x = 2', 'x = −4', 'x = 8'],
        correctIndex: 0,
        explanation: 'Desarrollando el paréntesis: 6x − 12 + 5 = 2x + 9 → 6x − 7 = 2x + 9 → 4x = 16 → x = 4.',
        guideSubjectId: 'matematicas',
    },
    {
        id: 'mat-02',
        subjectId: 'matematicas',
        subjectName: 'Matemáticas',
        topic: 'Ecuaciones cuadráticas y factorización',
        stem: '¿Cuáles son las raíces de la ecuación x² − 9x + 20 = 0?',
        options: ['x₁ = −4, x₂ = −5', 'x₁ = 4, x₂ = 5', 'x₁ = 2, x₂ = 10', 'x₁ = −2, x₂ = 10'],
        correctIndex: 1,
        explanation: 'Buscamos dos números que sumen −9 y multipliquen +20: −4 y −5. Así (x − 4)(x − 5) = 0, dando x₁ = 4 y x₂ = 5.',
        guideSubjectId: 'matematicas',
    },
    {
        id: 'mat-03',
        subjectId: 'matematicas',
        subjectName: 'Matemáticas',
        topic: 'Geometría analítica (distancia entre puntos)',
        stem: 'Calcula la distancia euclidiana entre los puntos A(1, 2) y B(4, 6) en el plano cartesiano.',
        options: ['4 unidades', '5 unidades', '7 unidades', '√13 unidades'],
        correctIndex: 1,
        explanation: 'Aplicando d = √[(4 − 1)² + (6 − 2)²] = √(3² + 4²) = √(9 + 16) = √25 = 5 unidades.',
        guideSubjectId: 'matematicas',
    },
    {
        id: 'mat-04',
        subjectId: 'matematicas',
        subjectName: 'Matemáticas',
        topic: 'Funciones y recta en el plano',
        stem: '¿Cuál es la ecuación ordinaria de la recta que tiene pendiente m = −2 y corta al eje Y en (0, 3)?',
        options: ['y = 3x − 2', 'y = −2x + 3', 'y = 2x + 3', 'y = −2x − 3'],
        correctIndex: 1,
        explanation: 'En la forma pendiente-ordenada al origen y = mx + b, sustituimos m = −2 y b = 3: y = −2x + 3.',
        guideSubjectId: 'matematicas',
    },
    {
        id: 'mat-05',
        subjectId: 'matematicas',
        subjectName: 'Matemáticas',
        topic: 'Trigonometría básica',
        stem: 'En un triángulo rectángulo, el cateto opuesto al ángulo θ mide 6 cm y la hipotenusa mide 10 cm. ¿Cuánto vale cos(θ)?',
        options: ['0.6', '0.8', '1.25', '0.75'],
        correctIndex: 1,
        explanation: 'Por Pitágoras, el cateto adyacente es √(10² − 6²) = √64 = 8 cm. Luego cos(θ) = adyacente / hipotenusa = 8/10 = 0.8.',
        guideSubjectId: 'matematicas',
    },
    {
        id: 'mat-06',
        subjectId: 'matematicas',
        subjectName: 'Matemáticas',
        topic: 'Cálculo diferencial (derivadas polinómicas)',
        stem: 'Obtén la primera derivada f\'(x) de la función f(x) = 3x⁴ − 5x² + 7.',
        options: ['12x³ − 10x + 7', '12x³ − 10x', '7x³ − 7x', '12x⁴ − 10x'],
        correctIndex: 1,
        explanation: 'Por la regla de la potencia: d/dx(3x⁴) = 12x³, d/dx(−5x²) = −10x y la derivada de la constante 7 es 0.',
        guideSubjectId: 'matematicas',
    },

    // ================= ESPAÑOL / LECTURA / REDACCIÓN =================
    {
        id: 'esp-01',
        subjectId: 'espanol',
        subjectName: 'Español',
        topic: 'Funciones de la lengua',
        stem: '¿Qué función de la lengua predomina en el enunciado: "Revisa la bibliografía del capítulo 3 antes de responder el cuestionario"?',
        options: ['Función referencial', 'Función apelativa', 'Función fática', 'Función metalingüística'],
        correctIndex: 1,
        explanation: 'La función apelativa (o conativa) busca influir en la conducta del receptor mediante órdenes, sugerencias o instrucciones.',
        guideSubjectId: 'espanol',
    },
    {
        id: 'esp-02',
        subjectId: 'espanol',
        subjectName: 'Español',
        topic: 'Ortografía y acentuación (tilde diacrítica)',
        stem: 'Selecciona la oración que emplea correctamente la acentuación diacrítica.',
        options: [
            'Aún no se sí vendrá el tutor a la sesión.',
            'Él me aseguró que sí estudiará para él examen.',
            'Tú sabes que aún puedes mejorar tu puntaje si practicas más.',
            'Dé ese libro a quien te lo pida con mas cortesía.',
        ],
        correctIndex: 2,
        explanation: '"Tú" lleva tilde como pronombre personal; "aún" equivale a "todavía" y lleva tilde; "tu" determinante posesivo y "más" de cantidad cumplen la norma en la opción C.',
        guideSubjectId: 'espanol',
    },
    {
        id: 'esp-03',
        subjectId: 'espanol',
        subjectName: 'Español',
        topic: 'Modos discursivos y estructura textual',
        stem: 'Un texto que defiende una postura mediante razones verificables, refutando objeciones contrarias, corresponde al discurso:',
        options: ['Descriptivo', 'Narrativo', 'Argumentativo', 'Poético'],
        correctIndex: 2,
        explanation: 'El discurso argumentativo expone una tesis sustentada en evidencias, datos y contraargumentos para persuadir racionalmente.',
        guideSubjectId: 'espanol',
    },
    {
        id: 'esp-04',
        subjectId: 'espanol',
        subjectName: 'Español',
        topic: 'Sintaxis y concordancia',
        stem: 'Identifica la oración redactada sin error de concordancia gramatical ni anacoluto.',
        options: [
            'Hubieron muchas personas esperando la convocatoria.',
            'La mayoría de los aspirantes entregó su registro a tiempo.',
            'Se los dije a tus compañeros ayer por la tarde.',
            'Cerca tuyo colocaron los resultados oficiales.',
        ],
        correctIndex: 1,
        explanation: '"La mayoría de + sustantivo plural" admite concordancia en singular ("entregó"); "hubo" es impersonal singular y "se lo dije" evita pluralizar "le" indebidamente.',
        guideSubjectId: 'espanol',
    },

    // ================= FÍSICA =================
    {
        id: 'fis-01',
        subjectId: 'fisica',
        subjectName: 'Física',
        topic: 'Cinemática (MRUA)',
        stem: 'Un móvil parte con velocidad inicial de 4 m/s y acelera uniformemente a razón de 3 m/s² durante 4 s. ¿Qué velocidad alcanza al término de ese intervalo?',
        options: ['12 m/s', '16 m/s', '19 m/s', '28 m/s'],
        correctIndex: 1,
        explanation: 'En movimiento rectilíneo uniformemente acelerado, v_f = v₀ + a·t = 4 + (3)(4) = 16 m/s.',
        guideSubjectId: 'fisica',
    },
    {
        id: 'fis-02',
        subjectId: 'fisica',
        subjectName: 'Física',
        topic: 'Trabajo y energía mecánica',
        stem: 'Se aplica una fuerza constante horizontal de 50 N para desplazar una caja 6 m sobre una superficie recta sin cambio de dirección. ¿Qué trabajo mecánico se realiza?',
        options: ['8.3 J', '56 J', '300 J', '150 J'],
        correctIndex: 2,
        explanation: 'W = F · d · cos(0°) = 50 N × 6 m × 1 = 300 Joules.',
        guideSubjectId: 'fisica',
    },
    {
        id: 'fis-03',
        subjectId: 'fisica',
        subjectName: 'Física',
        topic: 'Electrodinámica (Ley de Ohm)',
        stem: 'Por una resistencia eléctrica de 4 Ω se aplica una diferencia de potencial de 12 V. ¿Cuál es la intensidad de corriente eléctrica?',
        options: ['0.33 A', '3 A', '8 A', '48 A'],
        correctIndex: 1,
        explanation: 'Por la Ley de Ohm, I = V / R = 12 V / 4 Ω = 3 Amperes.',
        guideSubjectId: 'fisica',
    },
    {
        id: 'fis-04',
        subjectId: 'fisica',
        subjectName: 'Física',
        topic: 'Termodinámica y escalas térmicas',
        stem: 'Según la Primera Ley de la Termodinámica (ΔU = Q − W), si un gas absorbe 500 J de calor y realiza un trabajo de 200 J sobre el entorno, ¿cómo cambia su energía interna?',
        options: ['Disminuye 300 J', 'Aumenta 300 J', 'Aumenta 700 J', 'Permanece constante'],
        correctIndex: 1,
        explanation: 'ΔU = +500 J − 200 J = +300 J; por lo tanto la energía interna aumenta 300 Joules.',
        guideSubjectId: 'fisica',
    },

    // ================= QUÍMICA =================
    {
        id: 'qui-01',
        subjectId: 'quimica',
        subjectName: 'Química',
        topic: 'Estructura atómica',
        stem: 'Un átomo neutro de sodio se representa como ²³₁₁Na. ¿Cuántos protones, electrones y neutrones posee?',
        options: [
            '11 protones, 11 electrones, 12 neutrones',
            '12 protones, 11 electrones, 11 neutrones',
            '11 protones, 12 electrones, 23 neutrones',
            '23 protones, 11 electrones, 12 neutrones',
        ],
        correctIndex: 0,
        explanation: 'El número atómico Z = 11 indica 11 protones (y 11 electrones por ser neutro); neutrones N = A − Z = 23 − 11 = 12.',
        guideSubjectId: 'quimica',
    },
    {
        id: 'qui-02',
        subjectId: 'quimica',
        subjectName: 'Química',
        topic: 'Estequiometría y masa molar',
        stem: 'Considerando masas atómicas H = 1, S = 32 y O = 16 g/mol, ¿cuál es la masa molar del ácido sulfúrico (H₂SO₄)?',
        options: ['49 g/mol', '82 g/mol', '98 g/mol', '114 g/mol'],
        correctIndex: 2,
        explanation: 'M(H₂SO₄) = 2(1) + 1(32) + 4(16) = 2 + 32 + 64 = 98 g/mol.',
        guideSubjectId: 'quimica',
    },
    {
        id: 'qui-03',
        subjectId: 'quimica',
        subjectName: 'Química',
        topic: 'Ácidos, bases y escala pH',
        stem: 'Una disolución acuosa a 25 °C tiene un pH = 3. En comparación con una disolución neutra (pH = 7), podemos afirmar que es:',
        options: [
            'Básica con exceso de iones OH⁻',
            'Ácida con mayor concentración de iones H⁺',
            'Anfótera sin ionización',
            'Neutra tamponada',
        ],
        correctIndex: 1,
        explanation: 'Valores de pH menores a 7 indican carácter ácido, asociado a mayor concentración de iones hidrógeno [H⁺] / hidronio [H₃O⁺].',
        guideSubjectId: 'quimica',
    },
    {
        id: 'qui-04',
        subjectId: 'quimica',
        subjectName: 'Química',
        topic: 'Química del carbono y grupos funcionales',
        stem: '¿Qué grupo funcional caracteriza a los ácidos carboxílicos en química orgánica?',
        options: ['−OH (hidroxilo)', '−CHO (formilo)', '−COOH (carboxilo)', '−O− (oxi)'],
        correctIndex: 2,
        explanation: 'El grupo carboxilo (−COOH) combina un carbonilo (C=O) y un hidroxilo (−OH) sobre el mismo átomo de carbono.',
        guideSubjectId: 'quimica',
    },

    // ================= BIOLOGÍA =================
    {
        id: 'bio-01',
        subjectId: 'biologia',
        subjectName: 'Biología',
        topic: 'Célula y organelos celulares',
        stem: '¿En qué organelo de la célula eucarionte se lleva a cabo principalmente el ciclo de Krebs y la fosforilación oxidativa para sintetizar ATP?',
        options: ['Ribosoma', 'Mitocondria', 'Aparato de Golgi', 'Lisosoma'],
        correctIndex: 1,
        explanation: 'La mitocondria es la sede de la respiración celular aerobia (ciclo de Krebs en la matriz y cadena respiratoria en crestas).',
        guideSubjectId: 'biologia',
    },
    {
        id: 'bio-02',
        subjectId: 'biologia',
        subjectName: 'Biología',
        topic: 'Genética y ácidos nucleicos',
        stem: 'Durante la replicación y estructura del ADN de doble hélice, ¿cuál es el emparejamiento complementario correcto de bases nitrogenadas?',
        options: ['Adenina–Citosina y Guanina–Timina', 'Adenina–Timina y Guanina–Citosina', 'Adenina–Uracilo y Guanina–Citosina', 'Timina–Guanina y Uracilo–Citosina'],
        correctIndex: 1,
        explanation: 'En el ADN, la Adenina (A) se une con la Timina (T) por 2 puentes de hidrógeno, y la Guanina (G) con la Citosina (C) por 3 puentes. (El uracilo pertenece al ARN).',
        guideSubjectId: 'biologia',
    },
    {
        id: 'bio-03',
        subjectId: 'biologia',
        subjectName: 'Biología',
        topic: 'Metabolismo y fotosíntesis',
        stem: 'En la fase luminosa de la fotosíntesis (en tilacoides), la fotólisis del agua libera directamente hacia el ambiente:',
        options: ['Dióxido de carbono (CO₂)', 'Oxígeno molecular (O₂)', 'Glucosa (C₆H₁₂O₆)', 'Ácido pirúvico'],
        correctIndex: 1,
        explanation: 'Al romperse la molécula de agua con energía luminosa se generan electrones, protones H⁺ y oxígeno molecular (O₂) liberado como subproducto.',
        guideSubjectId: 'biologia',
    },
    {
        id: 'bio-04',
        subjectId: 'biologia',
        subjectName: 'Biología',
        topic: 'División celular (mitosis vs meiosis)',
        stem: '¿Qué proceso de división celular produce cuatro células hijas genéticamente distintas con número haploide (n) de cromosomas?',
        options: ['Mitosis', 'Fisión binaria', 'Meiosis', 'Gemación'],
        correctIndex: 2,
        explanation: 'La meiosis consta de dos divisiones sucesivas con entrecruzamiento en profase I, generando 4 gametos haploides genéticamente variables.',
        guideSubjectId: 'biologia',
    },

    // ================= HISTORIA UNIVERSAL =================
    {
        id: 'hu-01',
        subjectId: 'historia-universal',
        subjectName: 'Historia Universal',
        topic: 'Revolución Industrial y Liberalismo',
        stem: '¿Qué combinación técnica y energética impulsó la Primera Revolución Industrial iniciada en Gran Bretaña en el siglo XVIII?',
        options: [
            'Electricidad, motor de combustión interna y acero',
            'Máquina de vapor, carbón mineral e industria textil',
            'Energía nuclear, automatización y robótica',
            'Telégrafo inalámbrico, petróleo y aluminio',
        ],
        correctIndex: 1,
        explanation: 'La Primera Revolución Industrial se apoyó en el carbón mineral, la máquina de vapor (Watt) y la mecanización textil.',
        guideSubjectId: 'historia-universal',
    },
    {
        id: 'hu-02',
        subjectId: 'historia-universal',
        subjectName: 'Historia Universal',
        topic: 'Primera Guerra Mundial',
        stem: 'El detonante inmediato del estallido de la Primera Guerra Mundial en junio de 1914 fue:',
        options: [
            'La caída de la Bolsa de Nueva York',
            'El asesinato del archiduque Francisco Fernando en Sarajevo',
            'La invasión alemana a Polonia',
            'La Revolución Rusa de octubre',
        ],
        correctIndex: 1,
        explanation: 'El atentado contra el heredero austrohúngaro en Sarajevo activó el sistema de alianzas europeas entre la Triple Entente y los Imperios Centrales.',
        guideSubjectId: 'historia-universal',
    },
    {
        id: 'hu-03',
        subjectId: 'historia-universal',
        subjectName: 'Historia Universal',
        topic: 'Guerra Fría',
        stem: 'Durante la Guerra Fría, ¿qué alianza militar crearon los Estados Unidos y países de Europa Occidental en 1949 frente al bloque soviético?',
        options: ['Pacto de Varsovia', 'Organización del Tratado del Atlántico Norte (OTAN)', 'Sociedad de Naciones', 'Movimiento de Países No Alineados'],
        correctIndex: 1,
        explanation: 'La OTAN nació en 1949 como alianza de defensa colectiva occidental; su contraparte soviética, el Pacto de Varsovia, surgió en 1955.',
        guideSubjectId: 'historia-universal',
    },

    // ================= HISTORIA DE MÉXICO =================
    {
        id: 'hm-01',
        subjectId: 'historia-mexico',
        subjectName: 'Historia de México',
        topic: 'Leyes de Reforma y República Restaurada',
        stem: '¿Qué principio establecieron las Leyes de Reforma impulsadas durante el gobierno de Benito Juárez (1859–1860)?',
        options: [
            'La creación del sistema ejidal y reparto agrario cardenista',
            'La separación entre la Iglesia y el Estado, nacionalización de bienes eclesiásticos y Registro Civil',
            'La supresión del voto femenino en elecciones locales',
            'La reelección presidencial indefinida por decreto',
        ],
        correctIndex: 1,
        explanation: 'Las Leyes de Reforma consolidaron el Estado laico mediante la separación Iglesia-Estado, Registro Civil y libertad de cultos.',
        guideSubjectId: 'historia-mexico',
    },
    {
        id: 'hm-02',
        subjectId: 'historia-mexico',
        subjectName: 'Historia de México',
        topic: 'Revolución Mexicana y Constitución de 1917',
        stem: '¿Qué artículo de la Constitución Política de los Estados Unidos Mexicanos de 1917 consagró los derechos laborales (jornada de 8 horas, salario mínimo y huelga)?',
        options: ['Artículo 3°', 'Artículo 27', 'Artículo 123', 'Artículo 130'],
        correctIndex: 2,
        explanation: 'En la Carta Magna de 1917: Art. 3° trata educación, Art. 27 propiedad/tierras, Art. 123 trabajo y previsión social, Art. 130 materia religiosa.',
        guideSubjectId: 'historia-mexico',
    },
    {
        id: 'hm-03',
        subjectId: 'historia-mexico',
        subjectName: 'Historia de México',
        topic: 'México Contemporáneo (Desarrollo Estabilizador)',
        stem: 'El periodo económico mexicano comprendido aproximadamente entre 1954 y 1970, caracterizado por alto crecimiento del PIB y baja inflación, se conoce como:',
        options: ['Neoliberalismo comercial', 'Desarrollo Estabilizador', 'Sustitución caótica', 'Porfiriato tardío'],
        correctIndex: 1,
        explanation: 'El Desarrollo Estabilizador logró crecimiento sostenido con estabilidad cambiaria (12.50 pesos por dólar) e impulso industrial.',
        guideSubjectId: 'historia-mexico',
    },

    // ================= LITERATURA =================
    {
        id: 'lit-01',
        subjectId: 'literatura',
        subjectName: 'Literatura',
        topic: 'Figuras retóricas',
        stem: 'En el verso "Sus cabellos eran hilos de oro bajo la tarde", ¿qué figura retórica se utiliza al identificar directamente dos elementos sin nexo comparativo?',
        options: ['Símil', 'Metáfora', 'Anáfora', 'Hipérbaton'],
        correctIndex: 1,
        explanation: 'La metáfora sustituye o identifica un término real ("cabellos") con uno imaginario ("hilos de oro") sin usar nexos como "como" o "cual" (propios del símil).',
        guideSubjectId: 'literatura',
    },
    {
        id: 'lit-02',
        subjectId: 'literatura',
        subjectName: 'Literatura',
        topic: 'Géneros literarios',
        stem: '¿Cuál de las siguientes obras y autores representa al Modernismo hispanoamericano de finales del siglo XIX?',
        options: ['"Azul…" de Rubén Darío', '"Pedro Páramo" de Juan Rulfo', '"El Cantar de Mio Cid" (Anónimo)', '"Fuenteovejuna" de Lope de Vega'],
        correctIndex: 0,
        explanation: '"Azul…" (1888) de Rubén Darío es la obra fundacional del Modernismo hispanoamericano.',
        guideSubjectId: 'literatura',
    },
    {
        id: 'lit-03',
        subjectId: 'literatura',
        subjectName: 'Literatura',
        topic: 'Género dramático y narrativo',
        stem: 'En el texto dramático, ¿cómo se llaman las indicaciones entre paréntesis que señalan gestos, entradas, iluminación o escenografía para los actores?',
        options: ['Soliloquios', 'Acotaciones', 'Estrofas', 'Epígrafes'],
        correctIndex: 1,
        explanation: 'Las acotaciones guían la puesta en escena teatral y no se pronuncian en voz alta durante la representación.',
        guideSubjectId: 'literatura',
    },

    // ================= GEOGRAFÍA =================
    {
        id: 'geo-01',
        subjectId: 'geografia',
        subjectName: 'Geografía',
        topic: 'Tectónica de placas en México',
        stem: 'La intensa actividad sísmica en la costa del Pacífico sur de México (Oaxaca, Guerrero, Chiapas) se origina principalmente por la subducción de:',
        options: [
            'La placa de Cocos debajo de la placa Norteamericana',
            'La placa Euroasiática bajo la placa Antártica',
            'La placa Africana frente a la placa del Caribe',
            'La placa Indoaustraliana sobre el Eje Neovolcánico',
        ],
        correctIndex: 0,
        explanation: 'La placa oceánica de Cocos se subduce bajo la placa continental Norteamericana en la trinchera Mesoamericana.',
        guideSubjectId: 'geografia',
    },
    {
        id: 'geo-02',
        subjectId: 'geografia',
        subjectName: 'Geografía',
        topic: 'Coordenadas geográficas',
        stem: '¿Qué parámetro geográfico mide la distancia angular en grados (0° a 90° Norte o Sur) desde el Ecuador hasta cualquier punto de la superficie terrestre?',
        options: ['Longitud', 'Altitud', 'Latitud', 'Huso horario'],
        correctIndex: 2,
        explanation: 'La latitud se mide respecto al Ecuador (0° hacia los polos N/S), mientras la longitud se mide respecto al meridiano de Greenwich (Este/Oeste).',
        guideSubjectId: 'geografia',
    },
    {
        id: 'geo-03',
        subjectId: 'geografia',
        subjectName: 'Geografía',
        topic: 'Geografía económica y población',
        stem: 'Las actividades económicas enfocadas en la transformación industrial de materias primas en productos manufacturados pertenecen al sector:',
        options: ['Primario', 'Secundario', 'Terciario', 'Cuaternario'],
        correctIndex: 1,
        explanation: 'Primario: extracción agropecuaria/minera; Secundario: manufactura e industria de transformación; Terciario: comercio y servicios.',
        guideSubjectId: 'geografia',
    },

    // ================= FILOSOFÍA =================
    {
        id: 'fil-01',
        subjectId: 'filosofia',
        subjectName: 'Filosofía',
        topic: 'Lógica y silogismos',
        stem: 'Dadas las premisas: "Todos los mamíferos son vertebrados" y "Todos los delfines son mamíferos", la conclusión válida del silogismo categórico es:',
        options: [
            'Algunos vertebrados no son mamíferos.',
            'Todos los delfines son vertebrados.',
            'Todos los vertebrados son delfines.',
            'Ningún delfín es vertebrado.',
        ],
        correctIndex: 1,
        explanation: 'Es un silogismo clásico tipo Barbara (AAA-1): si todo M es P y todo S es M, entonces necesariamente todo S es P.',
        guideSubjectId: 'filosofia',
    },
    {
        id: 'fil-02',
        subjectId: 'filosofia',
        subjectName: 'Filosofía',
        topic: 'Epistemología moderna',
        stem: '¿Qué corriente filosófica del siglo XVII–XVIII sostiene que la fuente principal del conocimiento válido reside en la experiencia sensorial y la observación?',
        options: ['Racionalismo cartesiano', 'Empirismo (Locke, Berkeley, Hume)', 'Escolástica medieval', 'Existencialismo'],
        correctIndex: 1,
        explanation: 'El empirismo británico postula que la mente parte como "tabula rasa" y adquiere conocimiento mediante la experiencia sensible.',
        guideSubjectId: 'filosofia',
    },
    {
        id: 'fil-03',
        subjectId: 'filosofia',
        subjectName: 'Filosofía',
        topic: 'Ética y axiología',
        stem: 'Para Immanuel Kant, una acción posee verdadero valor moral cuando se realiza:',
        options: [
            'Solo por miedo al castigo legal',
            'Por conveniencia económica a largo plazo',
            'Por respeto al deber (imperativo categórico) tratando a la humanidad siempre como fin',
            'Para maximizar únicamente el placer individual',
        ],
        correctIndex: 2,
        explanation: 'La ética deontológica kantiana fundamenta la moral en la buena voluntad que actúa por deber según máximas universalizables.',
        guideSubjectId: 'filosofia',
    },

    // ================= TRANSVERSALES Y ESPECÍFICOS (EXANI-II / IPN) =================
    {
        id: 'cl-01',
        subjectId: 'comprension-lectora',
        subjectName: 'Comprensión Lectora',
        topic: 'Idea principal e inferencia',
        stem: '"Aunque la alfabetización digital ha crecido, acceder a dispositivos no equivale automáticamente a saber evaluar fuentes científicas con rigor." La idea central del fragmento afirma que:',
        options: [
            'Los dispositivos móviles deben prohibirse en la educación.',
            'Tener acceso tecnológico no garantiza por sí solo pensamiento crítico informacional.',
            'Las fuentes científicas solo existen en formato impreso.',
            'Nadie utiliza herramientas digitales para investigar.',
        ],
        correctIndex: 1,
        explanation: 'El conector concesivo "aunque" opone el acceso físico ("acceder a dispositivos") frente a la competencia crítica ("evaluar fuentes con rigor").',
        guideSubjectId: 'competencia-lectora',
    },
    {
        id: 'cl-02',
        subjectId: 'comprension-lectora',
        subjectName: 'Comprensión Lectora',
        topic: 'Conectores y cohesión textual',
        stem: '"Estudió dos meses con simuladores semanales; _____, identificó a tiempo sus áreas de oportunidad." ¿Qué conector lógico completa mejor la relación de consecuencia?',
        options: ['no obstante', 'por consiguiente', 'mientras tanto', 'a pesar de ello'],
        correctIndex: 1,
        explanation: 'La segunda oración expresa un efecto o resultado de haber practicado con simuladores, por lo que corresponde un conector consecutivo ("por consiguiente").',
        guideSubjectId: 'competencia-lectora',
    },
    {
        id: 'ri-01',
        subjectId: 'redaccion-indirecta',
        subjectName: 'Redacción Indirecta',
        topic: 'Cohesión y uso de signos de puntuación',
        stem: 'Elige el enunciado que emplea correctamente la coma explicativa (inciso):',
        options: [
            'El examen de admisión, que incluye cuatro áreas evalúa comprensión y razonamiento.',
            'El examen de admisión, que incluye cuatro áreas, evalúa comprensión y razonamiento.',
            'El examen, de admisión que incluye cuatro áreas evalúa, comprensión y razonamiento.',
            'El examen de admisión que incluye cuatro áreas, evalúa comprensión y razonamiento.',
        ],
        correctIndex: 1,
        explanation: 'Las oraciones subordinadas adjetivas explicativas deben delimitarse entre dos comas (apertura y cierre).',
        guideSubjectId: 'competencia-escrita',
    },
    {
        id: 'ri-02',
        subjectId: 'redaccion-indirecta',
        subjectName: 'Redacción Indirecta',
        topic: 'Precisión léxica y vicios del lenguaje',
        stem: '¿Cuál opción corrige el pleonasmo y mantiene precisión formal académica?',
        options: [
            'Sube para arriba el resumen bibliográfico.',
            'El análisis detallado arrojó conclusiones inéditas.',
            'Volvieron a repetir el mismo ensayo dos veces.',
            'Prevé con anticipación tus tiempos de traslado.',
        ],
        correctIndex: 1,
        explanation: '"Subir arriba", "volver a repetir" y "prever con anticipación" son redundancias innecesarias; solo la opción B es precisa y formal.',
        guideSubjectId: 'competencia-escrita',
    },
    {
        id: 'pm-01',
        subjectId: 'pensamiento-matematico',
        subjectName: 'Pensamiento Matemático',
        topic: 'Proporcionalidad y porcentajes',
        stem: 'Un curso cuesta $600 MXN y recibe un descuento de 15%. Si sobre el precio rebajado se aplica otro ajuste promocional de $10 MXN menos, ¿cuánto se paga finalmente?',
        options: ['$510 MXN', '$500 MXN', '$490 MXN', '$520 MXN'],
        correctIndex: 1,
        explanation: 'El 15% de 600 es 90 → 600 − 90 = 510 MXN. Al restar $10 MXN adicionales resulta $500 MXN.',
        guideSubjectId: 'matematicas',
    },
    {
        id: 'pm-02',
        subjectId: 'pensamiento-matematico',
        subjectName: 'Pensamiento Matemático',
        topic: 'Medidas de tendencia central',
        stem: 'En cinco simuladores obtuviste calificaciones de 70, 80, 80, 90 y 100 puntos. ¿Cuál es la media aritmética y cuál es la moda?',
        options: [
            'Media 84 y moda 80',
            'Media 80 y moda 90',
            'Media 82 y moda 80',
            'Media 84 y moda 100',
        ],
        correctIndex: 0,
        explanation: 'Media = (70 + 80 + 80 + 90 + 100) / 5 = 420 / 5 = 84. El valor que más se repite es 80 (moda).',
        guideSubjectId: 'matematicas',
    },
    {
        id: 'ing-01',
        subjectId: 'ingles',
        subjectName: 'Inglés',
        topic: 'Tiempos verbales y condicionales (MCER B1)',
        stem: 'Complete the sentence correctly: "If Sofía _____ every afternoon, she will pass the university entrance test with confidence."',
        options: ['study', 'studies', 'studied', 'studying'],
        correctIndex: 1,
        explanation: 'En First Conditional ("If + Present Simple, will + infinitive"), con tercera persona singular ("Sofía / she") el verbo toma "-es": studies.',
        guideSubjectId: 'ingles',
    },
    {
        id: 'ing-02',
        subjectId: 'ingles',
        subjectName: 'Inglés',
        topic: 'Reading Comprehension (B1 Connectors)',
        stem: 'Choose the best option: "The bibliography is long; _____, every chapter directly summarizes a required exam unit."',
        options: ['however', 'because', 'during', 'unless'],
        correctIndex: 0,
        explanation: '"However" (sin embargo) contrasta adecuadamente la extensión de la bibliografía frente a su utilidad directa por unidad.',
        guideSubjectId: 'ingles',
    },
    {
        id: 'adm-01',
        subjectId: 'administracion',
        subjectName: 'Administración',
        topic: 'Proceso administrativo',
        stem: 'En el proceso administrativo clásico, ¿qué etapa consiste en comparar el desempeño real frente a los estándares planeados para aplicar correcciones?',
        options: ['Planeación', 'Organización', 'Control', 'Dirección'],
        correctIndex: 2,
        explanation: 'Las 4 etapas son Planeación (qué hacer), Organización (estructura), Dirección (ejecución y liderazgo) y Control (evaluación y corrección).',
        guideSubjectId: 'administracion',
    },
    {
        id: 'der-01',
        subjectId: 'derecho',
        subjectName: 'Derecho',
        topic: 'Fuentes del derecho mexicano',
        stem: '¿Cuál es el conjunto de criterios reiterados emitidos por los órganos facultados del Poder Judicial de la Federación que resultan obligatorios para tribunales inferiores?',
        options: ['Costumbre mercantil', 'Jurisprudencia', 'Doctrina académica', 'Decreto municipal'],
        correctIndex: 1,
        explanation: 'La jurisprudencia constituye una fuente formal del derecho mexicano establecida por la SCJN y Tribunales Colegiados.',
        guideSubjectId: 'derecho',
    },
    {
        id: 'eco-01',
        subjectId: 'economia',
        subjectName: 'Economía',
        topic: 'Ley de la oferta y la demanda',
        stem: 'En un mercado competitivo (ceteris paribus), cuando disminuye el precio de un bien normal, ¿qué ocurre con su cantidad demandada?',
        options: [
            'La cantidad demandada aumenta',
            'La cantidad demandada disminuye a cero',
            'La curva de oferta desaparece',
            'Los costos fijos aumentan automáticamente',
        ],
        correctIndex: 0,
        explanation: 'Por la ley de la demanda existe una relación inversa entre el precio del bien y la cantidad demandada por los consumidores.',
        guideSubjectId: 'economia',
    },
];

const SUBJECT_ALIAS_BUCKETS = {
    matematicas: ['matematicas', 'pensamiento-matematico'],
    'pensamiento-matematico': ['pensamiento-matematico', 'matematicas'],
    'razonamiento-matematico': ['pensamiento-matematico', 'matematicas'],
    aritmetica: ['pensamiento-matematico', 'matematicas'],
    calculo: ['matematicas'],
    'probabilidad-estadistica': ['pensamiento-matematico', 'matematicas'],
    'matematicas-financieras': ['pensamiento-matematico', 'matematicas'],
    espanol: ['espanol', 'comprension-lectora', 'redaccion-indirecta'],
    'comprension-lectora': ['comprension-lectora', 'espanol'],
    'redaccion-indirecta': ['redaccion-indirecta', 'espanol'],
    'competencia-lectora': ['comprension-lectora', 'espanol'],
    'competencia-escrita': ['redaccion-indirecta', 'espanol'],
    ingles: ['ingles'],
    'ingles-diagnostico': ['ingles'],
    fisica: ['fisica'],
    quimica: ['quimica'],
    biologia: ['biologia'],
    'ciencias-salud': ['biologia', 'quimica'],
    premedicina: ['biologia', 'quimica'],
    'ciencias-experimentales': ['fisica', 'quimica', 'biologia'],
    'historia-universal': ['historia-universal'],
    'historia-mexico': ['historia-mexico'],
    historia: ['historia-mexico', 'historia-universal'],
    'ciencias-sociales': ['historia-mexico', 'historia-universal', 'economia', 'derecho'],
    literatura: ['literatura', 'espanol'],
    geografia: ['geografia'],
    filosofia: ['filosofia'],
    administracion: ['administracion', 'economia'],
    derecho: ['derecho', 'historia-mexico'],
    economia: ['economia', 'administracion'],
    psicologia: ['biologia', 'filosofia'],
};

const shuffleItems = (items) => {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
};

const getPoolForSubject = (subjectId) => {
    const cleanId = (subjectId || '').toLowerCase();
    const bucketIds = SUBJECT_ALIAS_BUCKETS[cleanId] || [cleanId];
    const primary = PILOT_QUESTION_BANK.filter((q) => q.subjectId === bucketIds[0]);
    const secondary = PILOT_QUESTION_BANK.filter(
        (q) => bucketIds.slice(1).includes(q.subjectId) && q.subjectId !== bucketIds[0]
    );
    return [...shuffleItems(primary), ...shuffleItems(secondary)];
};

/**
 * Construye una sesión de examen prototipo sin duplicar reactivos y respetando
 * las ponderaciones del área o examen personalizado elegido.
 */
export const buildPrototypeExamSession = ({
    examMode,
    universityId = 'unam',
    areaId = 'area-1',
    areaNumber = 'Área I',
    subjectId = '',
    subjectName = '',
    allocations = null,
    timedMode = false,
    title = '',
}) => {
    const catalog = getGuideCatalogForUniversity(universityId);
    const areaMeta =
        catalog.find((a) => a.id === areaId) ||
        knowledgeAreas.find((a) => a.id === areaId) ||
        catalog[0] ||
        knowledgeAreas[0];
    const defaultSubjects =
        universityId === 'unam'
            ? areaMeta.subjects || []
            : buildCustomExamPreset(universityId, areaMeta.id);
    const usedIds = new Set();
    const selectedQuestions = [];

    const pickUniqueFromPool = (pool, count, targetSubjectMeta = null) => {
        let taken = 0;
        for (const q of pool) {
            if (taken >= count) break;
            if (usedIds.has(q.id)) continue;
            usedIds.add(q.id);
            selectedQuestions.push(
                targetSubjectMeta
                    ? {
                          ...q,
                          assignedSubjectId: targetSubjectMeta.id,
                          assignedSubjectName: targetSubjectMeta.name || q.subjectName,
                      }
                    : {
                          ...q,
                          assignedSubjectId: q.subjectId,
                          assignedSubjectName: q.subjectName,
                      }
            );
            taken += 1;
        }
    };

    let targetTotal = 16;
    let instantFeedbackAllowed = true;
    let subtitle = '';

    if (examMode === 'practica_asignatura' && subjectId) {
        targetTotal = 8;
        instantFeedbackAllowed = true;
        const pool = getPoolForSubject(subjectId);
        pickUniqueFromPool(pool, targetTotal, { id: subjectId, name: subjectName });
        subtitle = `Práctica focalizada en ${subjectName || subjectId} · Retroalimentación inmediata`;
    } else if (examMode === 'diagnostico_simple' || examMode === 'diagnostico_completo') {
        targetTotal = Math.min(40, PILOT_QUESTION_BANK.length);
        instantFeedbackAllowed = false;
        const subjects = defaultSubjects;
        const perSubject = Math.max(1, Math.floor(targetTotal / Math.max(1, subjects.length)));
        for (const subj of subjects) {
            pickUniqueFromPool(getPoolForSubject(subj.id), perSubject, subj);
        }
        // Rellenar hasta targetTotal dando prioridad a las materias destacadas del área
        const prioritized = [...subjects].sort((a, b) => Number(Boolean(b.highlight)) - Number(Boolean(a.highlight)));
        for (const subj of prioritized) {
            if (selectedQuestions.length >= targetTotal) break;
            pickUniqueFromPool(getPoolForSubject(subj.id), 1, subj);
        }
        // Completar hasta 40 con el resto del banco disponible para evitar sesgo por límites de materia
        if (selectedQuestions.length < targetTotal) {
            for (const q of shuffleItems(PILOT_QUESTION_BANK)) {
                if (selectedQuestions.length >= targetTotal) break;
                if (!usedIds.has(q.id)) {
                    usedIds.add(q.id);
                    selectedQuestions.push({
                        ...q,
                        assignedSubjectId: q.subjectId,
                        assignedSubjectName: q.subjectName,
                    });
                }
            }
        }
        subtitle = `${areaNumber} · Evaluación diagnóstica (${selectedQuestions.length} reactivos)`;
    } else {
        // simulador_120 o examen_personalizado
        const weightList =
            Array.isArray(allocations) && allocations.length > 0
                ? allocations
                : defaultSubjects.map((s) => ({ id: s.id, name: s.name, questions: s.questions || 10 }));

        const totalWeight =
            weightList.reduce((acc, item) => acc + (Number(item.questions) || 0), 0) ||
            (universityId === 'exani2' ? 138 : 120);
        targetTotal = Math.min(totalWeight, PILOT_QUESTION_BANK.length);
        instantFeedbackAllowed = false;
        const quotas = weightList.map((item) => ({
            ...item,
            scaled: Math.max(1, Math.round(((Number(item.questions) || 1) / totalWeight) * targetTotal)),
        }));

        for (const entry of quotas) {
            if (selectedQuestions.length >= targetTotal) break;
            const remainingSlots = targetTotal - selectedQuestions.length;
            pickUniqueFromPool(getPoolForSubject(entry.id), Math.min(entry.scaled, remainingSlots), entry);
        }

        // Completar si alguna materia opcional tenía menos preguntas directas
        if (selectedQuestions.length < targetTotal) {
            for (const q of shuffleItems(PILOT_QUESTION_BANK)) {
                if (selectedQuestions.length >= targetTotal) break;
                if (!usedIds.has(q.id)) {
                    usedIds.add(q.id);
                    selectedQuestions.push({
                        ...q,
                        assignedSubjectId: q.subjectId,
                        assignedSubjectName: q.subjectName,
                    });
                }
            }
        }
        subtitle = `${areaNumber} · Simulación proporcional de ${selectedQuestions.length} reactivos (escala 120)`;
    }

    // 1.5 minutos por reactivo cuando cronometrado es true (replica relación 180 min / 120 preguntas)
    const durationLimitSeconds = timedMode ? selectedQuestions.length * 90 : 0;

    return {
        sessionId: `sess_${Date.now()}`,
        examMode,
        universityId,
        areaId,
        subjectId: subjectId || '',
        title: title || `${areaNumber} · Evaluación`,
        subtitle,
        timedMode: Boolean(timedMode),
        durationLimitSeconds,
        instantFeedbackAllowed,
        questions: selectedQuestions,
    };
};

/**
 * Combina una sesión devuelta por el backend (ExamQuestion DB) con respaldo
 * prototipo únicamente para asignaturas/módulos que aún no tienen banco propio en DB.
 */
export const mergeDatabaseSessionWithFallback = (apiSession, launchParams) => {
    if (!apiSession || !Array.isArray(apiSession.questions)) {
        return buildPrototypeExamSession(launchParams);
    }
    const missingList = Array.isArray(apiSession.missingAllocations) ? apiSession.missingAllocations : [];
    if (missingList.length === 0 && apiSession.questions.length > 0) {
        return apiSession;
    }

    const combined = [...apiSession.questions];
    const usedIds = new Set(combined.map((q) => q.id));

    for (const entry of missingList) {
        const needed = Number(entry?.missing || 0);
        if (needed <= 0) continue;
        const pool = getPoolForSubject(entry.id);
        let taken = 0;
        for (const q of pool) {
            if (taken >= needed) break;
            if (usedIds.has(q.id)) continue;
            usedIds.add(q.id);
            combined.push({
                ...q,
                assignedSubjectId: entry.id || q.subjectId,
                assignedSubjectName: entry.name || q.subjectName,
            });
            taken += 1;
        }
    }

    if (combined.length === 0) {
        return buildPrototypeExamSession(launchParams);
    }

    return {
        ...apiSession,
        questions: combined,
        durationLimitSeconds: apiSession.timedMode ? combined.length * 90 : 0,
    };
};
