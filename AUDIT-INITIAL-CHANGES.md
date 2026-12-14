# Auditoría técnica inicial — OpenMedia Forensics

Esta copia es una rama de trabajo independiente generada desde el ZIP facilitado por el propietario.
No modifica ni publica cambios en GitHub.

## Cambios preparados

### 1. Endurecimiento de Electron

- `sandbox` activado en la ventana principal.
- Validación centralizada de los 21 handlers IPC: solo se acepta el `webContents` de la ventana principal, su frame principal y la URL local exacta del renderer.
- Navegación fuera del documento local bloqueada.
- Ventanas emergentes y webviews bloqueados.

### 2. Manifiesto de integridad de registros

- `integrity_hash` ahora calcula SHA-256 de un manifiesto determinista de los registros almacenados, las opciones y las estadísticas.
- El manifiesto incorpora los hashes de archivo que estén presentes en la base de datos.
- Se incluye un dominio/versionado `OPENMEDIA-RECORD-MANIFEST-V2`.

## Limitaciones importantes

- El manifiesto acredita la integridad del conjunto de registros respecto al digest calculado; no demuestra por sí solo la autenticidad, procedencia ni integridad histórica de los archivos fuente.
- Si SHA-256 estaba desactivado o un archivo excedía el límite de hash configurado, el manifiesto no aporta una huella criptográfica de su contenido.
- No se ha implementado todavía una cadena de custodia firmada ni un sistema de sellado externo/independiente.
- La validación del emisor IPC reduce el riesgo de invocaciones desde frames no confiables, pero no sustituye la validación de esquema y límites de cada argumento ni una auditoría de seguridad completa.
- No se han ejecutado instalación de dependencias, build, pruebas de integración ni `npm audit` en este entorno. Los cambios requieren validación en Windows con la versión de Node/Electron objetivo.

## Archivos modificados

- `electron/main.cjs`
- `electron/core/scanner/orchestrator.cjs`

## Próximos pasos recomendados

1. Ejecutar `npm ci`, `npm run lint`, `npm run build:desktop` y pruebas en Windows.
2. Añadir tests unitarios del manifiesto y tests IPC.
3. Revisar validación de argumentos de los handlers y rutas de archivo.
4. Diseñar una cadena de custodia con eventos append-only y sellado externo, sin presentarla como certificación forense hasta validarla.
