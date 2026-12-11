# Decisiones de arquitectura (ADRs)

Cada decisión importante queda escrita con las opciones que se descartaron y por qué. Un
ADR aceptado no se edita: si cambia la decisión, se escribe uno nuevo que lo reemplaza.

| ADR | Decisión | Estado |
|---|---|---|
| [0001](0001-stack.md) | ¿Con qué stack construimos Zene? Monorepo pnpm en Node con Fastify. Meshy por confirmar | aceptado (B) |
| [0002](0002-agentes-en-el-producto.md) | ¿Qué decide la IA y qué no? El modelo elige, el código calcula y valida | aceptado (B) |
| [0003](0003-datos-y-seguridad.md) | ¿Qué datos guardamos y cómo se protegen? Supabase propio, escritura solo del servidor | aceptado (B) |
| [0004](0004-despliegue.md) | ¿Dónde se despliega y cómo se verifica? EasyPanel con cuatro servicios y límites de memoria. Dominios por confirmar | aceptado (B) |
| [0005](0005-enfoque.md) | ¿Qué hacemos distinto a lo que ya existe? | propuesto |
| [0006](0006-integracion-deska.md) | ¿Funciona como panel de Deska y qué acciones expone? Dos paneles para el sábado, 5 acciones y un CLI | aceptado (B) |

Plantilla: `0000-plantilla.md`. Los nombres de archivo son fijos: el README del jurado
los enlaza así.
