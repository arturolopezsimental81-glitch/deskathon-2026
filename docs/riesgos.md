# Riesgos

Severidad y probabilidad del 1 al 3. Se atiende primero el producto más alto.

| ID | Riesgo | Sev | Prob | S×P | Mitigación ahora | Plan B | Dueño |
|---|---|---|---|---|---|---|---|
| R1 | La API de IA falla o se acaban los créditos | 3 | 2 | 6 | Tope diario, timeout, reintento | Modo demo con respuestas grabadas reales, proveedor alterno por variable | [[...]] |
| R2 | El deploy falla en la mañana de la entrega | 3 | 2 | 6 | Deploy verificado en cada bloque | Vercel configurado desde el inicio | [[...]] |
| R3 | El dato público que necesitamos no existe | 2 | 2 | 4 | Buscarlo en M1 | Datos semilla marcados como ilustrativos | [[...]] |
| R4 | El video pasa del tiempo máximo | 2 | 3 | 6 | Guion con tiempos | Orden de recorte | [[...]] |
| R5 | Alguien del equipo no puede seguir | 2 | 2 | 4 | Tareas con dueño y "Hecho cuando" | Reasignar en `/reloj` | [[...]] |
| R6 | [[propio del proyecto]] | | | | | | |
