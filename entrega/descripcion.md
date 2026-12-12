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

## Formulario del envío

### Qué problema resuelve y para quién

Mostrar en clase un lugar que los alumnos nunca han visto, como un templo maya o una plaza colonial, casi siempre se reduce a una foto en el proyector. Hacer una escena 3D le toma horas a un artista, y la docente no sabe 3D ni tiene presupuesto. zene es para docentes de primaria y secundaria en México, que ya preparan sus propios materiales: el 75.4 % usa recursos que diseñó él mismo (Mejoredu). Describen el lugar en una frase y reciben una escena 3D lista para recorrer en clase. Empezamos por docentes porque es donde más falta hace, pero sirve a cualquiera que tenga que mostrar un lugar sin saber 3D: un guía que explica un sitio antes de la visita, una familia que le enseña a sus hijos un mercado de otro país o alguien que quiere ver cómo quedaría el acomodo de un salón.

### Cómo se usa

Se entra a zene.pluver.com, sin cuenta, y se escribe el lugar, por ejemplo «Un templo maya con su plaza y un altar». En alrededor de un minuto la escena queda armada, y mientras tanto una línea de tiempo muestra qué hace cada agente. Para cambiar algo se pide con otra frase y el enlace no cambia. La escena se comparte con un enlace o un QR, se recorre en el celular y se pone sobre la mesa con realidad aumentada.

### Cómo usaron agentes de IA

Dos agentes de IA se reparten el trabajo y el código tiene la última palabra. Claude Sonnet 5.5 lee la frase, elige las piezas de un catálogo de 97 modelos libres y decide dónde va cada una. El código comprueba que las piezas existan y revisa 5 reglas: nada encimado, nada flotando, nada fuera del terreno, la entrada libre y solo piezas que existen. Si algo falla, rechaza el acomodo y Claude Haiku 5.5 lo corrige, hasta 3 rondas. Si falta una pieza importante, Meshy la genera. En el video y en la línea de tiempo esos cuatro papeles aparecen como Planificador, Buscador, Revisor y Constructor. Todo el código se escribió durante el evento con Claude Code.

### Qué lo hace distinto

Los generadores de 3D con IA hacen un objeto a la vez. zene arma el lugar completo: decide qué lleva y dónde va cada cosa. Una escena solo se publica si pasa el validador en código, porque no basta con que el modelo diga que está bien. Y sale lista para usarse: enlace, QR, realidad aumentada y .glb. Otros agentes también pueden pedir escenas con la CLI @rekdev/zene.

### Qué falta

Las escenas se arman sobre una cuadrícula, sin interiores de varios pisos ni terreno con relieve, y con modelos low-poly de un solo estilo: sirven para explicar el lugar, no son una reconstrucción histórica. Meshy genera como máximo una pieza por escena y 6 al día; al llegar al tope se usa la pieza más parecida del catálogo. El panel está en revisión en el Marketplace de Deska; mientras tanto se instala con un zip.

### ¿Lo integraron a Deska como community panel?

Sí. El panel «Zene · Mis escenas» muestra las escenas en 3D dentro de Deska y le da a cualquier agente cinco acciones: create_scene, edit_scene, get_scene, get_screenshot y get_share_link. En el video, un agente crea la escena con la CLI (npx -y @rekdev/zene create "<lugar>"), la guarda en el panel con create_scene y entrega el enlace con su QR con get_share_link. Se instala con el zip del release panel-v1 y la opción Load a folder; los pasos están en «Instalar el panel» del README.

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
