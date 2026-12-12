# ADR-0002 · ¿Qué decide la IA en Zene y qué no?

- **Estado**: aceptado por el equipo el 2026-12-10 (opción B). Revisado a las 6:45 p.m. con la edición por conversación
- **Fecha**: 2026-12-10 18:25
- **Alcance**: `apps/worker` (harness), `packages/scene-core` (contrato y validador)

## Contexto

La rúbrica da 25 puntos a "los agentes hacen el trabajo" y pide que se note cómo se
reparten y coordinan. El riesgo R3 es que el LLM coloque mal los objetos: flotando,
encimados o tapando la entrada. El LLM tiene un tope de 0.25 USD por escena (RNF-03).

## Opciones consideradas

### A · Un solo prompt que devuelve la escena con coordenadas
- A favor: lo más simple de programar.
- En contra: los modelos calculan mal posiciones en 3D, y no hay dónde mostrar
  coordinación entre agentes.
- **Por qué se rechazó**: es justo el riesgo R3 y no luce en "agentes".

### B · Harness propio con herramientas: el modelo elige, el código calcula y valida
- Bucle sobre `@anthropic-ai/sdk` con herramientas `search_catalog(tags)`,
  `propose_layout(plan)`, `validate()`, `render_views()` y `request_meshy(prompt)`.
- Router de modelos: **Claude Sonnet 5.5** planea, diseña la pieza que falta y revisa
  las capturas. **Claude Haiku 5.5** elige assets del catálogo y corrige lo que marca el
  validador.
- A favor: cada paso queda como evento visible (planeó, rechazó, corrigió, revisó). El
  código garantiza que nada flote ni se encime.
- En contra: más código que un prompt único y hay que poner topes para que no gire sin fin.

### C · Un framework de agentes (LangChain, Claude Agent SDK o Managed Agents)
- A favor: el bucle ya viene hecho.
- En contra: más dependencias, menos control del registro de eventos y del costo, y el
  worker igual necesita Node, Chromium y glTF-Transform propios.
- **Por qué se rechazó**: el bucle es corto (tope de 8 turnos) y la línea de tiempo es el
  producto. Conviene controlarlo completo.

### D · Claude Opus 5.5 para todos los pasos
- A favor: la mejor calidad en cada llamada.
- En contra: cuesta unas cinco veces más por escena que Sonnet y es más lento.
- **Por qué se rechazó**: el equipo eligió Sonnet para pensar y Haiku para lo repetido.
  Si la prueba de calidad falla, se sube solo el revisor visual a Opus.

### E · Que Claude diseñe la pieza que falta con figuras básicas
- A favor: cuesta centavos, tarda segundos y queda del estilo low-poly del catálogo.
- En contra: un Chac Mool hecho de cajas y cilindros puede no reconocerse.
- **Por qué se rechazó**: el equipo prefirió la calidad de Meshy para la pieza central
  (decisión de Arturo, 6:55 p.m.). Queda como respaldo si Meshy falla o se acaban los
  créditos.

## Decisión

Opción B. El modelo decide **qué** va y **en qué celda**. El código decide **dónde
exactamente**, valida y arma.

- **Contrato de salida**: `SceneDoc` (borrador en `docs/arquitectura.md`), pedido con
  salidas estructuradas (`output_config.format`) y validado otra vez en `scene-core`. Una
  respuesta inválida regresa al modelo con los errores. Las herramientas usan
  `strict: true`.
- **Compuerta**: el validador de `scene-core` devuelve problemas tipados (`overlap`,
  `floating`, `out_of_bounds`, `blocks_entrance`). Hasta 3 rondas de corrección con
  Haiku. La revisión visual con Sonnet (hasta 2 rondas) se recortó el 11 dic, ver abajo. Tope de 8 turnos y tope de costo de
  0.25 USD por escena. Si se agotan, la escena sale con lo último válido y el motivo en la línea de
  tiempo.
- **Pieza que falta**: `request_meshy` crea una tarea en la API de Meshy (tabla
  `meshy_tasks`, única por prompt normalizado, así un prompt repetido reutiliza el modelo).
  La escena sale con una caja provisional. Cuando Meshy termina, el worker normaliza el
  modelo, lo agrega al catálogo y un job `rebuild` arma una versión nueva sin el LLM. Tope
  diario de créditos: al llegar, la pieza se queda como caja con etiqueta.
- **Edición por conversación**: cada mensaje de seguimiento crea un job `edit_scene`.
  Sonnet recibe el `SceneDoc` actual y el mensaje, y devuelve un parche solo sobre los
  objetos afectados. Después corren el validador, el armado, las capturas y la revisión
  igual que al crear. Cada edición es una versión nueva bajo el mismo enlace.
- **Registro**: cada paso en `job_events` (la línea de tiempo) y cada llamada en
  `llm_calls` (tokens y costo).
- **Evals**: banco de 10 pedidos (templo maya, castillo, cuarto de museo y variantes) más
  3 trampas (lugar imposible, pedido vacío, intento de inyección). **Umbral**: 8 de 10
  escenas pasan el validador sin quedar con problemas, la revisión visual aprueba 7 de
  10, y el costo medio por escena queda bajo 0.25 USD. Más 3 ediciones de seguimiento
  que solo cambian los objetos pedidos.

## Consecuencias

- (+) La línea de tiempo con rechazos y correcciones muestra la coordinación que pide la
  rúbrica.
- (+) El costo por escena sale medido, no estimado, para el cierre del video.
- (−) Hay que mantener el catálogo con etiquetas y huellas correctas, o el modelo elige
  piezas que no caben.
- (−) Vigilar el bucle: sin topes, una escena difícil puede gastar de más.

## Evidencia frente a supuestos

| Afirmación | ¿Evidencia o supuesto? | Fuente o cómo se comprobará |
|---|---|---|
| Sonnet 5.5 cuesta 2 / 10 USD y Haiku 5.5 0.10 / 0.50 USD por millón de tokens | Evidencia | Precios de la API de Anthropic, 10 dic 2026 |
| Una escena cuesta menos de 0.25 USD | Supuesto | Tabla `llm_calls` en los 10 pedidos del banco |
| Meshy entrega un Chac Mool usable en menos de 5 minutos | Evidencia | Prueba real con la clave dedicada (11 dic, `scripts/try-meshy.ts`): 32 s, 5 créditos según `consumed_credits`, 8 185 triángulos y 145 KB ya importado. Se reconoce el Chac Mool con su cuenco |
| Haiku corrige lo que marca el validador en 3 rondas o menos | Supuesto | Contar rondas por escena en el banco de evals |

## Revisión visual recortada (11 dic)

La revisión visual necesitaba capturas tomadas en el servidor, y el servicio `renderer` se
descartó (D-5) porque un navegador sin pantalla pesa demasiado para el VPS compartido.
Ahora la captura la toma el editor web cuando la escena ya está lista, después de que el
agente terminó. El único ciclo de revisión es el del validador: el Revisor de la línea de
tiempo marca los problemas que encuentra el código y Haiku los corrige. En los evals, el
umbral de "la revisión visual aprueba 7 de 10" ya no aplica.

## Implementación de la pieza que falta (11 dic, noche)

- **Cambió la forma, no la idea.** En lugar de una herramienta `request_meshy`, el planificador
  v1 (el de producción) devuelve un campo `missing_piece` en su JSON, que puede venir en null.
  El campo describe una sola pieza: nombre en inglés, nombre corto en el idioma de la persona,
  celda, giro, huella, alto y un color. El código la mete al `SceneDoc` como `meshy/<nombre>`
  con esa huella, así el validador y el armado la tratan como cualquier pieza. El planificador
  v2 con herramientas todavía no la pide.
- **Meshy**: una sola llamada de malla sin textura, `ai_model: meshy-t2.5`, `should_texture: false`,
  5 créditos según la página de precios de Meshy del 11 dic. El worker la pinta del color que dio
  el planificador, para que se vea como el resto del catálogo low-poly.
- **Sin bloquear la cola**: el job `meshy_asset` consulta la tarea una vez por corrida y se
  regresa a la cola 10 s después, sin gastar intentos. Un problema con Meshy nunca falla la
  escena: la caja se queda y la línea de tiempo dice por qué (tope, falla o más de 15 min).
- **Interruptor**: `MESHY_ACTIVO=true` y `MESHY_API_KEY` en el worker. Sin las dos, Zene funciona
  como antes y el planificador no ve el campo.
- **Lo que ve la persona**: el Constructor dice que pidió la pieza a Meshy y que mientras sale
  como caja, y el editor sigue consultando hasta que llega la versión con la pieza real.
- **Nunca pagar dos veces**: la tarea pasa a `running` antes de llamar a Meshy. Si la llamada se
  queda sin respuesta no se repite, porque Meshy pudo haberla aceptado: la pieza se queda como
  caja. Solo un 429 se reintenta, porque ahí Meshy no cobró. Después de que Meshy entrega, un
  error de Supabase se reintenta sin volver a pedir el modelo.
- **Límite conocido**: si Meshy falla, la escena guarda la caja con un id que ya no está en el
  catálogo. Una edición posterior la ve como `unknown_asset` y el corrector la quita.

## Pendientes

- Escribir el banco de evals en `evals/` y anotar el primer resultado.
- Medir la prueba del escultor y decidir si la pieza queda con Sonnet.
