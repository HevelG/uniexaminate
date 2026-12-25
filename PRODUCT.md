# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Aspirantes hispanohablantes en México que se preparan para el examen de admisión universitaria a nivel licenciatura (**UNAM**, **IPN** o instituciones que aplican **EXANI-II / CENEVAL**), además de docentes y equipo académico que supervisan bancos y guías. Llegan buscando practicar con reactivos reales, medir su nivel por asignatura y corregir temas débiles antes de su convocatoria.

## Product Purpose

UniEXAMínate es una plataforma web de preparación y simulación de exámenes de admisión universitaria. Permite realizar diagnósticos iniciales, practicar por asignatura o tema con retroalimentación guiada, presentar simulacros completos cronometrados o libres, consultar guías de estudio y bibliografía en PDF y visualizar el progreso psicométrico por área oficial.

## Positioning

A diferencia de cuestionarios genéricos, adapta la estructura del simulador, el radar psicométrico y la identidad visual de la plataforma al **Plan de Acceso** elegido (universidad + área oficial), trabajando sobre bancos documentados y guías curadas por área.

## Operating Context

- Uso combinado desde computadora de escritorio (sesiones largas de simulacro y análisis en Dashboard) y dispositivos móviles (prácticas por tema y consulta rápida).
- Soporte completo para fórmulas matemáticas y científicas con KaTeX e imágenes privadas servidas desde el backend Django.
- Modo claro y modo oscuro conmutables desde el encabezado.

## Capabilities and Constraints

- **Universidades y áreas soportadas:**
  - **UNAM:** Áreas I, II, III y IV.
  - **IPN:** IyCFM, CMB y CSA.
  - **EXANI-II (CENEVAL):** Tronco transversal más selección de módulos disciplinares e inglés.
- **Modelo comercial verificado:** Cobros fijos de pago único por **Plan de acceso** (Mensual, Semestral o Anual; sin renovación automática), con 30% de descuento a partir del segundo plan de acceso y 1 cambio de área gratuito cada 30 días.
- **Copys aprobados:** Respetar los textos informativos vigentes en la Landing Page (`landing_hero_*`, `landing_metric_*`, `Misión`, `Visión`, `Nuestro Equipo`) sin inventar cifras no verificadas, testimonios ni estadísticas ficticias.

## Brand Commitments

- **Nombre e identidad:** UniEXAMínate ("Evalúate, Aprende e Ingresa a la Universidad").
- **Sistema de temas dinámicos por universidad ("Casas"):**
  - **Base original (sin universidad elegida):** Verde Esmeralda (base), Gris Plata (calma), Coral (superacentuación).
  - **UNAM:** Azul Zafiro (base), Azul Piedra (calma), Dorado Ámbar (superacentuación).
  - **IPN:** Rojo Vino (base), Rosa Flamenco (calma), Verde Menta (superacentuación).
  - **EXANI-II:** Verde Olivo (base), Arena Suave (calma), Rosa Sandía (superacentuación).
- **Activos propios:** Logotipos por tema en `frontend/public/Images/`, ilustraciones arquitectónicas transparentes `Uni_UNAM.png`, `Uni_IPN.png` y `Uni_EXANI2.png`, y retratos del equipo en `frontend/public/Images/Perfil_*.{png,jpg,jpeg}`.

## Evidence on Hand

- Banco activo de reactivos UNAM consolidado en backend (`apps.exams.ExamQuestion`) con respaldo en `backend/private_reactivos/`.
- Guías de estudio y bibliografía compiladas por universidad y área en `backend/private_guias/`.
- Gráficas SVG reales de progreso psicométrico (`PsychometricRadarChart`) y mapas de estudio (`StudyHeatmap42`) en el frontend React.

## Product Principles

1. Claridad operativa primero en Simulador y Dashboard; persuasión visual con prueba real del producto en Inicio e Inscripción.
2. Un solo flujo de identidad: seleccionar una universidad o Plan de Acceso transforma de inmediato la atmósfera visual de la plataforma.
3. Cero fricción ni distracciones durante el examen: animaciones breves y con propósito claro fuera de la lectura de reactivos.
