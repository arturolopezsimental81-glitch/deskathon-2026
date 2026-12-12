# Requisitos

Cada requisito funcional tiene un "Hecho cuando" verificable y la prueba que lo
demuestra. El nombre de la prueba lleva el ID del requisito.

Estos son los requisitos de punta a punta que se prueban en `e2e/`. El catálogo completo por
componente (FE, UX, VIS, CORE, AG, API, WRK, DAT, CAT, MSH, CLI, DSK, INF y ENT), con el
criterio de la rúbrica que mueve cada uno, está en `docs/requerimientos.md`.

## Funcionales

### RF-01 · Pedir un lugar con una frase y recibir la escena armada
- **Hecho cuando**: en la URL pública, sin cuenta, al escribir "un templo maya con su
  plaza y un altar" y pulsar "Armar escena", aparece la escena 3D con piso, estructura
  principal y al menos 8 objetos colocados, en menos de 3 minutos.
- **Prueba**: `e2e/rf-01-pedir-escena.spec.ts` (con escena de respaldo grabada en CI) y
  prueba unitaria del contrato JSON de la escena.
- **Prioridad**: Must
- **Estado**: pendiente

### RF-02 · Línea de tiempo de los agentes con una corrección real
- **Hecho cuando**: mientras se arma la escena se ve cada paso con su agente (planeador,
  buscador, acomodador, validador) y al menos una fila "rechazado → corregido" del
  validador con el motivo (flotando, encimado o fuera del cuarto).
- **Prueba**: `e2e/rf-02-linea-de-tiempo.spec.ts` y prueba unitaria del validador con
  escenas trampa (objeto flotando, objetos encimados, objeto fuera de límites).
- **Prioridad**: Must
- **Estado**: pendiente

### RF-03 · Enlace público con QR y recorrido en primera persona
- **Hecho cuando**: al terminar aparece un enlace y su QR. Al abrir el enlace en otro
  dispositivo, sin cuenta, se recorre la escena con controles táctiles en el celular y
  con teclado y ratón en la computadora.
- **Prueba**: `e2e/rf-03-enlace-recorrido.spec.ts` (abre el enlace en un contexto nuevo
  y en vista móvil).
- **Prioridad**: Must
- **Estado**: pendiente

### RF-04 · Realidad aumentada en Android
- **Hecho cuando**: en el enlace, el botón "Ver en tu mesa" abre la escena con el AR
  nativo de Android (Scene Viewer) a escala de mesa, sin instalar nada.
- **Prueba**: prueba manual en un Android real anotada en `docs/calidad.md`, más
  `e2e/rf-04-ar.spec.ts` que verifica que `<model-viewer>` carga el .glb con `ar`.
- **Prioridad**: Must
- **Estado**: pendiente

### RF-05 · Panel "Mis escenas" en Deska con acciones para otros agentes
- **Hecho cuando**: el panel cargado con "Load a folder" muestra la última escena en 3D,
  y otro agente de Deska llama `create_scene` y `get_screenshot` y recibe la escena y su
  captura.
- **Prueba**: prueba manual en Deska anotada en `docs/calidad.md` y prueba unitaria de
  los esquemas de las acciones.
- **Prioridad**: Must
- **Estado**: pendiente

### RF-06 · Estructuras generadas por código
- **Hecho cuando**: una pirámide escalonada, muros y plazas se generan desde parámetros
  del plan cuando el catálogo no tiene la pieza.
- **Prueba**: prueba unitaria del generador (número de escalones, altura, base).
- **Prioridad**: Should
- **Estado**: recortado (11 dic). La pirámide sale con bloques del catálogo y Meshy cubre la pieza que falta

### RF-07 · Agente probador
- **Hecho cuando**: el probador recorre la escena desde la entrada y confirma que se
  llega a cada punto marcado. Si no, el acomodador corrige y queda en la línea de tiempo.
- **Prueba**: prueba unitaria con una escena con camino bloqueado.
- **Prioridad**: Should
- **Estado**: pendiente

### RF-08 · Editar la escena por conversación
- **Hecho cuando**: con el enlace de edición, al escribir "mueve el altar al centro" la
  escena cambia solo en los objetos pedidos, pasa el validador, y el enlace para ver y el
  QR muestran la versión nueva. La anterior queda guardada.
- **Prueba**: `e2e/rf-08-editar-escena.spec.ts` y prueba unitaria del parche en `scene-core`.
- **Prioridad**: Must
- **Estado**: pendiente

### RF-09 · Dictar el pedido
- **Hecho cuando**: en Chrome de Android, el botón del micrófono escribe el pedido con la
  Web Speech API. Si el navegador no la tiene, el botón no aparece.
- **Prueba**: prueba de componente con la API simulada.
- **Prioridad**: Should
- **Estado**: pendiente

## No funcionales

| ID | Requisito | Cómo se mide |
|---|---|---|
| RNF-01 | Una escena de unos 20 objetos queda lista en menos de 3 minutos en el percentil 90 | Tiempos de la línea de tiempo en 10 corridas |
| RNF-02 | La app funciona completa en modo demo, sin cuenta ni clave, con escenas grabadas | e2e en CI sin secretos |
| RNF-03 | Costo del LLM por escena menor a 0.25 USD (tope del harness). Si entra Meshy, su crédito se cuenta aparte | Registro de costo por corrida |
| RNF-04 | El .glb pesa menos de 10 MB y abre en un celular de gama media | Tamaño del archivo y prueba en un Android real |
| RNF-05 | Accesibilidad AA en la pantalla del pedido y en la del enlace | axe en e2e |
| RNF-06 | Ningún secreto en el frontend ni en el repo. Las claves de Anthropic y Meshy solo en el servidor | Gate de calidad |
