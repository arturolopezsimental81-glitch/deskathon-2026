# Descripción del envío

## Corta (280 caracteres como máximo)

Para docentes que mañana deben mostrar un lugar que sus alumnos nunca han visto. Lo describen en una frase y zene arma una escena 3D con enlace, QR y realidad aumentada. Dos agentes de IA, Sonnet 5.5 planea y Haiku 5.5 corrige, y el código valida 5 reglas.

Caracteres: 256

## Larga (unas 150 palabras)

El 75.4 % de los docentes en México usa recursos que diseña él mismo (Mejoredu), y para explicar un
templo maya casi siempre solo hay una foto. Con zene, la docente describe el lugar en una frase y
recibe una escena 3D terminada: se recorre en el celular, se comparte con un enlace o un QR, se pone
sobre la mesa en realidad aumentada y se descarga en `.glb`.

Cada escena pasa por dos agentes de IA y dos pasos de código. Claude Sonnet 5.5 decide qué piezas
lleva y dónde va cada una, solo con un catálogo de 97 modelos libres. El código comprueba que esas
piezas existan y revisa 5 reglas (nada encimado, nada flotando, nada fuera del terreno, entrada
libre, solo piezas que existen), y Claude Haiku 5.5 corrige lo que falle. Si falta
una pieza importante, Meshy la genera. Los cambios se piden con otra frase y el enlace no cambia.
En el video y en la línea de tiempo estos son los «cuatro agentes»: Planificador y Constructor son
IA, y Buscador y Revisor son código. Las piezas las elige el Planificador, no el Buscador.

En Deska, otro agente crea escenas con la CLI `@rekdev/zene` y las deja en el panel «Mis escenas».
Hecho en el evento con Claude Code, con 297 pruebas en CI. Pruébalo sin cuenta en zene.pluver.com.

## Formulario del envío (400 caracteres por campo como máximo)

### Qué problema resuelve y para quién

Una maestra de primaria que, por ejemplo, mañana necesita explicar un templo maya, solo tiene una foto para el proyector. Una escena 3D a la medida le costaría horas de un artista que no tiene. zene le resuelve eso a docentes de primaria y secundaria en México: escriben el lugar en una frase y reciben una escena para recorrer en clase, en el celular o en realidad aumentada. Sirve igual a un guía.

### Cómo se usa

Se entra a zene.pluver.com, sin cuenta, y se escribe el lugar, por ejemplo «Un templo maya con su plaza y un altar». En alrededor de un minuto la escena queda armada mientras una línea de tiempo muestra qué hace cada agente. Los cambios se piden con otra frase y el enlace no cambia. Se comparte con enlace o QR, se recorre en el celular y se ve en realidad aumentada.

### Cómo usaron agentes de IA

Dos agentes de IA se reparten el trabajo y el código decide. Claude Sonnet 5.5 (el Planificador del video) elige piezas de un catálogo de 97 modelos y dónde va cada una. El código (Buscador y Revisor) las comprueba con 5 reglas; si algo falla, Claude Haiku 5.5 (Constructor) corrige, hasta 3 rondas. Si falta una pieza, Meshy la genera. Todo el código se escribió con Claude Code.

### Qué lo hace distinto

Los generadores de 3D con IA hacen un objeto a la vez. zene arma el lugar completo: decide qué lleva y dónde va cada cosa. Una escena solo se publica si pasa el validador en código, porque no basta con que el modelo diga que está bien. Y sale lista para usarse: enlace, QR, realidad aumentada y .glb. Otros agentes también pueden pedir escenas con la CLI @rekdev/zene.

### Qué falta

Funciona mejor con lugares que cubre el catálogo de 97 piezas low-poly: salones, plazas, bibliotecas, castillos. Lo que no está (tiendas de campaña, lanchas, juegos de parque, la Esfinge) se sustituye u omite, y las pirámides salen como bloques bajos. Meshy hace 6 piezas cada 24 h. Sin varios pisos ni relieve. El panel se instala con zip mientras lo aprueba el Marketplace de Deska.

### ¿Lo integraron a Deska como community panel?

Sí. El panel «Zene · Mis escenas» muestra las escenas en 3D dentro de Deska y da a cualquier agente cinco acciones: create_scene, edit_scene, get_scene, get_screenshot y get_share_link. En el video, un agente crea la escena con la CLI @rekdev/zene, la guarda con create_scene y entrega el enlace con QR. Se instala con el zip del release panel-v1; pasos en «Instalar en Deska» del README.

## Enlaces

- Repo: https://github.com/arturolopezsimental81-glitch/deskathon-2026
- Demo: https://zene.pluver.com
- Video: https://youtu.be/oLO8WL694mc

## Revisión antes de enviar

- [x] Todo lo que dice se puede comprobar en la URL o en el repo (README, `apps/worker`,
  `packages/scene-core`, `apps/deska-panel`, `evals/`, CI).
- [x] Ninguna cifra sin fuente: 75.4 % en `docs/problema.md` (Mejoredu); 97 modelos, 5 reglas, 3
  rondas y 297 pruebas en el README y el código.
- [x] Los enlaces abren sin sesión (11 dic, 23:50): repo y demo responden 200; el video es no
  listado y se ve con el enlace.
