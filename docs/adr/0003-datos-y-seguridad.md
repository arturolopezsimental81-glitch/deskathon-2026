# ADR-0003 · ¿Qué datos guarda Zene y cómo se protegen?

- **Estado**: aceptado por el equipo el 2026-12-10 (opción B). Revisado a las 6:45 p.m. con la edición por conversación
- **Fecha**: 2026-12-10 18:30
- **Alcance**: Supabase (tablas, RLS, Storage), `apps/api`, `apps/worker`

## Contexto

Zene guarda el catálogo de assets, las escenas, los trabajos, la línea de tiempo de los
agentes y los archivos (.glb y capturas). El jurado tiene que entrar sin cuenta. El
mismo VPS corre servicios de otro proyecto que no se deben tocar. En un evento público
alguien va a intentar gastar los créditos de IA o inyectar instrucciones en el pedido.

## Opciones consideradas

### A · Usar el Supabase autohospedado que ya corre en el VPS
- A favor: ya existe y no cuesta.
- En contra: es de otro proyecto. Mezclar datos y permisos con él es un riesgo para ese
  proyecto y para el nuestro.
- **Por qué se rechazó**: Zene no toca nada de lo que ya corre en el VPS.

### B · Supabase hospedado, propio de Zene, con lectura pública y escritura solo del servidor
- A favor: aislado, con Realtime para la línea de tiempo y Storage para los .glb. El
  jurado lee sin cuenta.
- En contra: depende de un servicio externo con su propio límite del plan gratis.

### C · Cuentas obligatorias para crear escenas
- A favor: control fino de quién crea qué.
- En contra: fricción para el jurado y para la docente, y más código.
- **Por qué se rechazó**: el MVP no lo necesita. Se controla el abuso con límites.

### D · Lógica en Edge Functions de Supabase
- **Por qué se rechazó**: las esperas de minutos y Chromium no caben en sus límites de
  tiempo, y las claves quedarían en otro lugar más.

## Decisión

Opción B.

- **Qué se guarda**: tablas `assets`, `scenes`, `scene_versions`, `scene_messages`,
  `jobs`, `job_events`, `meshy_tasks` y `llm_calls`. Buckets públicos `assets` y `scenes`, y
  privado `meshy-raw`. No se guardan datos personales: el
  pedido es la descripción de un lugar y la pantalla pide no escribir datos personales.
- **RLS**: toda tabla nace con RLS activo y `revoke` explícito a `anon`. Después se abre
  solo `select` para `anon` en `scenes`, `job_events` y `assets`. `scene_messages`, `jobs`, `meshy_tasks` y
  `llm_calls` no se leen desde el navegador: el chat solo lo ve quien edita, por la API. Todo `insert` o `update` lo hace el VPS con
  la service role.
- **Entrada como jurado**: sin cuenta. Cada escena tiene un `slug` corto y difícil de
  adivinar que es el enlace para ver. Quien la crea recibe además un enlace secreto de
  edición (`/c/:id?key=…`). La API guarda solo el hash de esa llave y la exige en
  `POST /scenes/:id/messages`. Ese hash **no va en `scenes`**, porque esa tabla es de
  lectura pública: va en una tabla privada o en una columna sin `select` para `anon`.
- **Riesgo aceptado: el público puede listar todas las escenas.** Las políticas de lectura
  de `scenes` y `job_events` son `using (true)`, así que con la clave pública alguien puede
  pedir todas las filas y ver todos los slugs, títulos, pedidos y líneas de tiempo, no solo
  la escena de su enlace. Se acepta para el MVP (decisión de Arturo, 10 de diciembre,
  8:50 p.m.) porque el pedido no lleva datos personales y la pantalla pide no escribirlos.
  Cerrarlo (que la web lea la escena por la API o por una función filtrada por slug, y que
  Realtime filtre por escena) cuesta horas que hoy van al flujo principal.
- **Nunca llega al frontend**: las claves de Anthropic y de Meshy y la service role de Supabase. Viven
  solo en las variables de EasyPanel de `api` y `worker`. En el navegador solo van la URL
  y la anon key.
- **Abuso**: límite de peticiones por IP en `POST /scenes`, tope de costo por escena y
  tope diario de gasto en IA. Al llegar al tope, la API responde con escenas de ejemplo
  ya generadas y lo dice.
- **Inyección**: el pedido solo entra como dato al planeador. Lo que sale es `SceneDoc`
  validado, así que una instrucción escondida no puede hacer otra cosa que elegir piezas
  del catálogo.

## Consecuencias

- (+) Un error de RLS no puede escribir datos: el navegador no tiene con qué.
- (+) El jurado prueba sin registrarse.
- (−) Cualquiera con el enlace ve la escena. Es lo buscado, y se dice en la pantalla.
- (−) Con la clave pública también se pueden listar todas las escenas y sus pedidos. Riesgo
  aceptado para el MVP (ver Decisión). Se cierra después del sábado si Zene sigue.
- (−) Vigilar el gasto diario en `llm_calls` durante la evaluación.

## Evidencia frente a supuestos

| Afirmación | ¿Evidencia o supuesto? | Fuente o cómo se comprobará |
|---|---|---|
| `anon` no puede escribir en ninguna tabla ni leer las 5 privadas, ni subir a los buckets ni leer `meshy-raw` | Evidencia | `apps/api/src/supabase-rls.test.ts` contra el proyecto real con la clave pública: 38 de 38, 10 dic 8:45 p.m. |
| `anon` puede listar todas las filas de `scenes` y `job_events` | Evidencia | Políticas `using (true)` en `20261211022132_core_tables.sql`. Riesgo aceptado |
| El límite por IP frena un script que pide escenas en bucle | Supuesto | Prueba con 30 peticiones seguidas al deploy |
| Una instrucción en el pedido no cambia el contrato | Supuesto | Trampa de inyección en el banco de evals (ADR-0002) |

## Pendientes

- Hecho: proyecto de Supabase de Zene (`xkeamfdagjgrgihvumrt`) y migraciones con RLS,
  buckets y Realtime (commit `eb95d26`).
- Guardar el hash de la llave de edición fuera de `scenes` cuando se haga `POST /scenes`.
- Después del sábado: cerrar el listado público de escenas.
