# Requisitos

Cada requisito funcional tiene un "Hecho cuando" verificable y la prueba que lo
demuestra. El nombre de la prueba lleva el ID del requisito.

## Funcionales

### RF-01 · [[Lo que hace el usuario y lo que obtiene]]
- **Hecho cuando**: [[en la URL pública, en modo demo, al hacer X aparece Y en menos de N s]]
- **Prueba**: `e2e/rf-01-[[nombre]].spec.ts`
- **Prioridad**: Must
- **Estado**: [[pendiente / en curso / hecho]]

### RF-02 · [[...]]
- **Hecho cuando**: [[...]]
- **Prueba**: [[...]]
- **Prioridad**: [[...]]
- **Estado**: [[...]]

## No funcionales

| ID | Requisito | Cómo se mide |
|---|---|---|
| RNF-01 | La respuesta de la IA tarda menos de [[8]] s en el percentil 90 | Tiempos en los evals |
| RNF-02 | La app funciona completa en modo demo, sin cuenta ni clave | e2e en CI sin secretos |
| RNF-03 | Costo máximo de IA de [[N]] tokens por día | Tope en `IA_TOPE_DIARIO_TOKENS` |
| RNF-04 | Accesibilidad AA en las pantallas del video | axe o lista manual |
| RNF-05 | Ningún secreto en el frontend ni en el repo | Gate de calidad punto 7 y 8 |
