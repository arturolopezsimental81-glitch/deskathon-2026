# Diseño · [[Nombre del proyecto]]

Dirección elegida: **[[nombre de la dirección]]** el [[fecha]]. [[Por qué encaja con el
problema y el usuario, en dos líneas.]] Maquetas: [[enlace al artifact]].

## Tokens

Viven en `src/estilos/tokens.css`. Los colores se cambian ahí, nunca con hex en los
componentes.

| Token | Valor | Uso |
|---|---|---|
| `--color-marca` | [[oklch(...)]] | Botón primario, enlaces, acento |
| `--color-superficie` | [[oklch(...)]] | Fondo de la app |
| `--color-superficie-2` | [[oklch(...)]] | Paneles y campos |
| `--color-texto` | [[oklch(...)]] | Texto principal (contraste AA sobre superficie) |
| `--color-texto-suave` | [[oklch(...)]] | Texto secundario |
| `--color-borde` | [[oklch(...)]] | Bordes y separadores |
| `--color-exito` / `--color-alerta` / `--color-error` | [[...]] | Estados, siempre con texto o ícono |
| `--radio` | [[px]] | Esquinas |
| `--espacio-1` a `--espacio-6` | [[escala]] | Márgenes y separaciones |
| `--fuente-base` / `--fuente-titulos` | [[familias]] | Tipografía |

## Escala tipográfica (5 niveles como máximo)

| Nivel | Tamaño / peso | Uso |
|---|---|---|
| Título | [[...]] | Uno por pantalla |
| Subtítulo | [[...]] | Secciones |
| Cuerpo | [[...]] | Texto general |
| Dato | [[...]] | Cifras y resultados de la IA |
| Nota | [[...]] | Fuentes, ayudas |

## Pantallas (solo las del video)

| Pantalla | Objetivo único | Botón primario | Qué va arriba |
|---|---|---|---|
| [[...]] | [[...]] | [[...]] | [[...]] |

## Reglas

- Un objetivo y un botón primario por pantalla.
- Cuatro KPIs como máximo, con su alcance visible.
- "Requiere atención" arriba y solo si hay algo.
- El resultado de la IA primero, el "cómo lo pensó" después y plegable.
- Sin gradientes morados, sin chips de iconos de colores, sin emojis como iconos, sin
  tarjetas dentro de tarjetas, sin textos de relleno.
- AA: contraste 4.5:1, foco visible, labels, áreas táctiles de 44 px.
