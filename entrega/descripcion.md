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
