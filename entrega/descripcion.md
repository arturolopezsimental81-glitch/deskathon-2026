# Descripción del envío

## Corta (280 caracteres como máximo)

Para docentes que mañana deben mostrar un lugar que sus alumnos nunca han visto. Lo describen en una frase y los agentes de zene arman una escena 3D validada, con enlace, QR y realidad aumentada en el celular. Claude planea y corrige; el código revisa.

Caracteres: 252

## Larga (unas 150 palabras)

El 75.4 % de los docentes en México usa recursos que diseña él mismo (Mejoredu), y para explicar un
templo maya casi siempre solo hay una foto. Con zene, la docente describe el lugar en una frase y
recibe una escena 3D terminada: se recorre en el celular, se comparte con un enlace o un QR, se pone
sobre la mesa en realidad aumentada y se descarga en `.glb`.

Claude Sonnet 5.5 decide qué piezas lleva y dónde va cada una, solo con un catálogo de 97 modelos
libres. Un validador en código revisa 5 reglas (nada encimado, nada flotando, nada fuera del
terreno, entrada libre, solo piezas que existen) y Claude Haiku 5.5 corrige lo que falle. Si falta
una pieza importante, Meshy la genera. Los cambios se piden con otra frase y el enlace no cambia.

En Deska, otro agente crea escenas con la CLI `@rekdev/zene` y las deja en el panel «Mis escenas».
Hecho en el evento con Claude Code, con 286 pruebas en CI. Pruébalo sin cuenta en zene.pluver.com.

## Enlaces

- Repo: https://github.com/arturolopezsimental81-glitch/deskathon-2026
- Demo: https://zene.pluver.com
- Video: https://youtu.be/oLO8WL694mc

## Revisión antes de enviar

- [x] Todo lo que dice se puede comprobar en la URL o en el repo (README, `apps/worker`,
  `packages/scene-core`, `apps/deska-panel`, `evals/`, CI).
- [x] Ninguna cifra sin fuente: 75.4 % en `docs/problema.md` (Mejoredu); 97 modelos, 5 reglas, 3
  rondas y 286 pruebas en el README y el código.
- [x] Los enlaces abren sin sesión (11 dic, 23:50): repo y demo responden 200; el video es no
  listado y se ve con el enlace.
