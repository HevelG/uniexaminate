---
name: UniEXAMínate
description: Sistema de diseño editorial y operativo con identidad adaptativa por universidad (Base Esmeralda, UNAM Zafiro, IPN Vino, EXANI-II Olivo).
colors:
  base-primary: "#0E5A36"
  base-calm-bg: "#EAEBEB"
  base-calm-surface: "#F8F8F8"
  base-superaccent: "#E25241"
  unam-primary: "#133682"
  unam-calm-bg: "#E6ECF2"
  unam-superaccent: "#C78A0A"
  ipn-primary: "#720E1D"
  ipn-calm-bg: "#F3EAEF"
  ipn-superaccent: "#0E9F6E"
  exani-primary: "#4B5E26"
  exani-calm-bg: "#EFECE3"
  exani-superaccent: "#E04364"
typography:
  display:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "2.85rem"
    fontWeight: 800
    lineHeight: 1.14
    letterSpacing: "-0.02em"
  heading:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "2.15rem"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  body:
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.62
    letterSpacing: "0em"
rounded:
  sm: "10px"
  md: "16px"
  lg: "20px"
  xl: "28px"
  pill: "999px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "36px"
components:
  button-primary:
    backgroundColor: "{colors.base-primary}"
    textColor: "#ffffff"
    rounded: "12px"
    padding: "12px 24px"
  button-primary-hover:
    backgroundColor: "#0a4529"
---

# Design System: UniEXAMínate

## Overview

**Creative North Star: "Campus Universitario Adaptativo"**

UniEXAMínate combina claridad editorial en su portada y precisión operativa en su Simulador y Dashboard. En lugar de una sola estética estática, toda la aplicación cambia de paleta según la casa universitaria activa del aspirante, manteniendo siempre tres roles estrictos: **Base** (marcos, títulos y botones principales), **Calma** (fondos, superficies y texto general para lectura prolongada sin fatiga) y **Superacentuación** (llamados puntuales que dirigen la mirada a acciones o estados clave).

**Key Characteristics:**
- Triada cromática estricta por casa universitaria con transición suave en modo claro y modo oscuro.
- Ilustración lineal arquitectónica para identidad universitaria y vistas previas reales del producto para explicar funcionalidades.
- Microinteracciones rápidas (`ease-out` < 300 ms, respuesta táctil `:active`) y cero ruido animado en acciones repetitivas de examen.

## Colors

Cada tema mantiene relación de contraste WCAG AA (≥ 4.5:1 en texto cuerpo, ≥ 3:1 en titulares) tanto en modo claro como en modo oscuro:

### Base Original (`data-brand-palette="base"`)
- **Base — Verde Esmeralda** (`#0E5A36` claro / `#34D399` oscuro): Títulos, bordes activos y botones primarios.
- **Calma — Gris Plata** (`#EAEBEB`, `#F8F8F8`, `#4B525E` claro / `#0E1116`, `#161B22`, `#B4BDC8` oscuro): Fondos, tarjetas y texto secundario.
- **Superacentuación — Coral** (`#E25241` claro / `#FB7185` oscuro): Indicadores focales, insignias clave y resaltes de navegación.

### Casa UNAM (`data-brand-palette="unam"`)
- **Base — Azul Zafiro** (`#133682` claro / `#60A5FA` oscuro): Títulos, botones y marcos principales.
- **Calma — Azul Piedra** (`#E6ECF2`, `#F5F8FB`, `#43556B` claro / `#0B111B`, `#121B29`, `#9DB0C7` oscuro): Lienzo de página y texto de lectura sereno.
- **Superacentuación — Dorado Ámbar** (`#C78A0A` claro / `#FBBF24` oscuro): Insignias destacadas, puntos de atención e indicador de progreso.

### Casa IPN (`data-brand-palette="ipn"`)
- **Base — Rojo Vino** (`#720E1D` claro / `#FB7185` oscuro): Títulos, botones y acentos institucionales.
- **Calma — Rosa Flamenco** (`#F3EAEF`, `#FBF7F9`, `#684552` claro / `#150C11`, `#1F1319`, `#D4AAB8` oscuro): Superficies cálidas neutras y lectura descansada.
- **Superacentuación — Verde Menta** (`#0E9F6E` claro / `#34D399` oscuro): Señales de acierto, chips activos y foco visual.

### Casa EXANI-II (`data-brand-palette="exani2"`)
- **Base — Verde Olivo** (`#4B5E26` claro / `#A3C15A` oscuro): Títulos, botones y marcos principales.
- **Calma — Arena Suave** (`#EFECE3`, `#FAF8F2`, `#5D5A4B` claro / `#12130D`, `#1B1D14`, `#C2BDA8` oscuro): Superficies cálidas minerales y texto general.
- **Superacentuación — Rosa Sandía** (`#E04364` claro / `#FB7192` oscuro): Destellos focales, indicadores activos y badges prioritarios.

## Typography

- **Familia única:** `Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` forzada tanto en modo claro como oscuro para evitar regresiones a serif.
- **Jerarquía:** Display `800` (`clamp(1.85rem, 3.65vw, 2.85rem)`), encabezados de sección `800` (`clamp(1.75rem, 3.3vw, 2.5rem)`), títulos de tarjeta `700` (`1.12rem–1.35rem`) y cuerpo `400/500` alineado a la izquierda (sin `text-align: justify` en columnas estrechas).

## Layout

- Contenedor principal máximo de `1200px` con relleno horizontal fluido `--sph-horizontal-padding: clamp(1rem, 5vw, 2.5rem)`.
- Encabezado de 3 columnas en escritorio (`> 960px`), barra de 2 filas en tablet (`<= 960px`) y apilamiento vertical limpio en móvil (`<= 580px`).

## Elevation & Depth

- Tarjetas con radio `16px–28px`, borde `1px` suave `--sph-divider` y sombra ambiental desplazada (`--sph-shadow`), evitando bordes decorativos laterales pegados a un solo costado.
- En modo oscuro, separación por contraste de superficie (`--sph-bg` vs `--sph-surface`) y borde sutil traslúcido.

## Shapes

- Radios coherentes (`10px` enlaces, `12px` botones, `16px–20px` tarjetas, `28px` contenedores principales, `999px` cápsulas).
- Separadores orgánicos de doble onda SVG únicamente en las tarjetas de acceso universitario.

## Components

- **Tarjetas universitarias:** Lienzo arquitectónico superior anclado sobre doble onda SVG con altura unificada en pie de firma (`96px`).
- **Botones (`.button`, `.button--ghost`):** Respuesta física al presionar (`scale(0.97)` en `:active`) y transición explícita sobre propiedades específicas (`transform`, `background-color`, `box-shadow`), nunca `transition: all`.
- **Transición de Casa:** Animación radial `clip-path` (`View Transitions API`, `420ms cubic-bezier(0.23, 1, 0.32, 1)`) al cambiar de universidad o Plan de Acceso, más indicador temporal no bloqueante en la parte superior.

## Do's and Don'ts

- **Sí:** Usar `--sph-primary` para estructura/botones, `--sph-bg`/`--sph-surface`/`--sph-text-secondary` (calma) para lectura y `--sph-superaccent` con moderación para dirigir la vista.
- **Sí:** Gated `:hover` con `@media (hover: hover) and (pointer: fine)` y variante suave en `prefers-reduced-motion: reduce`.
- **No:** Fijar hexadecimales gris plata en componentes (`simuladorPalette.js`, `SimulatorSuiteHeader.jsx`) que anulen el tema de la casa activa.
- **No:** Usar barras verticales pegadas al borde izquierdo de cajas redondeadas ni justificar párrafos angostos.
