# Arquitectura

## Contexto (C4 nivel 1)

Cambia los textos entre comillas por los del proyecto.

```mermaid
flowchart LR
  usuario(["Usuario concreto"]) -->|usa en el navegador| app["Nombre del proyecto"]
  app -->|consulta| ia[("Proveedor de IA")]
  app -->|lee y escribe| db[("Supabase")]
  app -->|consulta| ext["Fuente de datos pública"]
```

## Contenedores (C4 nivel 2)

```mermaid
flowchart LR
  subgraph navegador[Navegador]
    front[Front React + Vite]
  end
  subgraph servidor["Servidor Hono en Docker"]
    api["/api/*"]
    ia["server/ia: proveedor, prompts, contrato"]
  end
  front -->|fetch /api| api
  api --> ia
  ia -->|HTTPS| proveedor[("Anthropic u OpenAI compatible")]
  front -->|anon key + RLS| supa[("Supabase Postgres")]
```

## Flujo principal

1. [[El usuario hace X en la pantalla Y]]
2. [[El front llama a POST /api/... con ...]]
3. [[El servidor valida con zod, llama a la IA con el prompt vN y valida el contrato]]
4. [[La compuerta descarta lo que no trae fuente]]
5. [[El front muestra el resultado y el "cómo lo pensó"]]

## Variables de entorno (sin valores)

| Variable | Dónde | Pública | Para qué |
|---|---|---|---|
| `VITE_SUPABASE_URL` | build | sí | URL del proyecto Supabase |
| `VITE_SUPABASE_ANON_KEY` | build | sí | Clave anon (protegida por RLS) |
| `VITE_ENTRADA_LIBRE` | build | sí | La app se usa sin cuenta (datos semilla o entrada como jurado) |
| `VITE_BUILD_ID` | build | sí | Opcional. Si falta, se usa la huella del código |
| `IA_PROVEEDOR` | servidor | no | `anthropic` u `openai` (compatible) |
| `IA_MODO` | servidor | no | `auto`, `real` o `demo`. Nunca `demo` en la URL del jurado |
| `IA_API_KEY` | servidor | no | Clave del proveedor de IA |
| `IA_MODELO` | servidor | no | Modelo a usar |
| `IA_BASE_URL` | servidor | no | Solo para `openai` compatible |
| `IA_TOPE_DIARIO_TOKENS` | servidor | no | Presupuesto diario (por instancia) |
| `IA_LIMITE_POR_MINUTO` | servidor | no | Peticiones por IP y minuto |
| `CONFIAR_PROXY` | servidor | no | `ultimo`, `cloudflare` o `no`: de dónde se toma la IP |
| `PORT` | servidor | no | Puerto (3000) |

## Reglas de oro

1. Ningún secreto en el frontend. Todo lo que empieza con `VITE_` es público.
2. Nada importante se activa desde el cliente. Si hay webhooks, se verifica su firma.
3. Toda operación es idempotente.
4. RLS cerrada por defecto, con `revoke` explícito a `anon`.
5. El servidor calcula lo que importa.
6. Los secretos requeridos fallan al arrancar, los opcionales nunca tumban nada.
7. Una falla de red no es un dato inválido.
