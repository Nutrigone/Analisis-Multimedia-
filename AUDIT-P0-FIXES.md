# OpenMedia Forensics — correcciones P0 de auditoría

Esta copia contiene cambios locales de auditoría. No modifica el repositorio original ni publica nada.

## Cambios aplicados

1. **Estado de error real**
   - Los fallos no se presentan como `FINALIZADO`.
   - Se introduce el estado `ERROR` en el orquestador y en el tipo de estado del renderer.
   - Se intenta persistir `finished_at`, `state=ERROR`, las estadísticas y `integrity_hash=NULL`.
   - Se emite el evento final para que la interfaz deje de mostrar el análisis como si siguiera ejecutándose.
   - La pantalla de progreso distingue el error de una finalización correcta.

2. **Lotes SQLite no se descartan antes del commit**
   - `_flush()` conserva cada lote en memoria hasta que el método de inserción retorna correctamente.
   - Si una inserción falla, el error sube al flujo de ejecución y el análisis pasa a `ERROR`; ya no se registra el fallo y se continúa silenciosamente como si nada hubiera ocurrido.
   - En el tratamiento del error se intenta un último vaciado. Si SQLite sigue fallando, los lotes pendientes permanecen en memoria mientras el proceso siga abierto; no se puede garantizar su persistencia si el almacenamiento está dañado o inaccesible.

3. **Esperar el cierre de todas las tareas**
   - El recorrido y los workers se esperan con `Promise.allSettled`, evitando que el primer rechazo haga que el orquestador declare el fallo mientras otros workers siguen ejecutándose en segundo plano.
   - Un worker que falla detiene la exploración, libera workers pausados y no incrementa el contador de procesados para el fichero que falló.
   - Se comprueba que `filesProcessed` y `filesSeen` coincidan antes de declarar `FINALIZADO`; no se fuerza artificialmente el contador al total encontrado.

4. **Fallos en cálculo de duplicados**
   - Se elimina el `catch` vacío de `_computeDuplicates()`. Un fallo de consulta ya no se oculta y conduce al estado `ERROR`.

5. **Separación entre análisis**
   - Al iniciar un análisis nuevo se vacían los lotes pendientes en memoria de un análisis anterior fallido, para evitar que registros antiguos se inserten bajo el contexto de otro análisis.

6. **Protección de datos locales**
   - `.gitignore` excluye `Datos/*.db`, `Datos/*.db-wal` y `Datos/*.db-shm`.
   - La base de datos local incluida accidentalmente en el ZIP recibido no se incluye en esta copia de entrega.

## Verificaciones realizadas en este entorno

- `node --check` correcto para `electron/core/scanner/orchestrator.cjs`, `electron/main.cjs` y `electron/core/database/db.cjs`.
- Prueba aislada con una base de datos simulada: cuando la inserción falla, `_flush()` conserva el lote; tras una inserción correcta, lo elimina. Resultado: PASS.
- No se ejecutó `npm install`, `npm audit`, ESLint ni `build:desktop` en este entorno. Por tanto, estos cambios aún requieren `npm run lint` y `npm run build:desktop` en Windows.

## Limitaciones que siguen abiertas

- `integrity_hash` sigue siendo un resumen SHA-256 del manifiesto de registros de ficheros persistidos; no es una firma digital, no está anclado fuera de SQLite y no prueba autenticidad, procedencia ni cadena de custodia.
- No existe todavía una función de verificación posterior del manifiesto.
- El manifiesto no cubre todos los elementos del análisis (por ejemplo, todos los errores, logs, registros ADS, ubicaciones, exclusiones e informes).
- Si SQLite no permite escribir ni siquiera el estado `ERROR`, la interfaz podrá mostrar el error durante esa sesión, pero no se puede garantizar que el historial persistido refleje ese estado.
- Siguen pendientes los estados explícitos de hash omitido por tamaño/configuración y la comprobación de cambios del fichero durante la lectura.
- Siguen pendientes la revisión de migraciones silenciosas y de los `catch` vacíos restantes en módulos auxiliares.
