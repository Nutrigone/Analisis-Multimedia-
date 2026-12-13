# OpenMedia Forensics 

Aplicación de escritorio forense para el análisis técnico y no destructivo de archivos multimedia en sistemas Windows. Permite localizar, identificar, clasificar y documentar imágenes y vídeos encontrados en unidades, particiones, carpetas o dispositivos externos.

Está diseñada como una herramienta de apoyo a investigaciones digitales y periciales, con especial atención a la trazabilidad, la lectura exclusiva de las evidencias y la generación de resultados verificables.

## Propósito

La aplicación sirve para examinar el contenido multimedia de un equipo sin modificar los archivos originales ni alterar sus atributos o marcas temporales.

No sustituye el criterio de un analista ni determina autoría, intencionalidad o licitud de los contenidos. Los resultados deben interpretarse como hechos técnicos observables.

## Capacidades principales

- Análisis de unidades, particiones, carpetas y discos externos.
- Recorrido recursivo en modo exclusivamente lectura.
- Identificación de archivos por firma binaria y magic bytes.
- Comparación entre la extensión declarada y el formato realmente detectado.
- Detección de archivos sin extensión o con extensiones incompatibles.
- Validación estructural básica de formatos compatibles.
- Extracción de metadatos técnicos de imágenes y vídeos cuando están disponibles.
- Cálculo de huellas SHA-256 y, opcionalmente, SHA-1 y MD5.
- Detección de duplicados exactos mediante SHA-256.
- Clasificación de archivos como originales, cachés, miniaturas o artefactos.
- Identificación de archivos ocultos y atributos del sistema de archivos.
- Búsqueda y filtrado por tipo, formato, origen, validación, ruta, tamaño y fechas.
- Galería de resultados con vista de miniaturas y vista tabular.
- Historial local de análisis y registro de auditoría.
- Generación de informes desde la aplicación de escritorio.
- Pausa, reanudación y cancelación de análisis.

## Identificación técnica

El programa no depende únicamente de la extensión del nombre. Por ejemplo, un archivo llamado `foto.pdf` puede contener una firma JPEG y será descrito como una imagen JPEG con una discrepancia entre extensión y contenido.

Los estados estructurales utilizados son:

- `VALIDO`
- `PARCIALMENTE_VALIDO`
- `POSIBLEMENTE_CORRUPTO`
- `NO_VALIDABLE`

Una coincidencia o discrepancia técnica nunca se presenta como prueba de que alguien haya cambiado deliberadamente un nombre o una extensión.

## Funcionamiento seguro

La aplicación está orientada a preservar la evidencia:

- No modifica ni elimina archivos originales.
- No cambia nombres, extensiones o atributos.
- No escribe sobre la unidad analizada.
- No modifica marcas temporales.
- No mueve ni renombra archivos.
- Guarda resultados y registros en una ubicación local independiente.
- Puede registrarse una auditoría de las operaciones realizadas.

Además, el modo forense está previsto para funcionar sin conexión de red y sin enviar archivos, metadatos, hashes o resultados a servicios externos.

## Interfaz y navegación

La interfaz incluye las siguientes áreas:

- **Menú principal:** resumen del estado y acceso rápido a las funciones.
- **Nuevo análisis:** selección de ubicaciones, datos del atestado y opciones de análisis.
- **Progreso:** estado, estadísticas y control del análisis en ejecución.
- **Gráficas:** distribución por tipo de archivo y formato detectado.
- **Galería y resultados:** búsqueda, filtros, detalles y clasificación de archivos.
- **Historial:** análisis registrados y registro de auditoría.
- **Configuración:** opciones predeterminadas de análisis.
- **Ayuda y limitaciones:** metodología y funciones no disponibles.

Cada caso puede vincularse con una referencia de atestado, una referencia de evidencia, el analista responsable y observaciones operativas.

## Información registrada

Para cada archivo detectado pueden mostrarse:

- Ruta y nombre.
- Tamaño y extensión declarada.
- Formato y tipo detectados.
- Tipo MIME.
- Validación estructural.
- Origen técnico: original, caché, miniatura o artefacto.
- Atributos disponibles del sistema de archivos.
- Marcas temporales y su origen.
- Dimensiones o duración cuando puedan extraerse.
- Metadatos técnicos disponibles.
- SHA-256 y otros hashes opcionales.
- Registros de duplicados exactos.

Los atributos o metadatos no disponibles se indican claramente como no disponibles; no se realizan estimaciones.

## Modos de ejecución

- **Modo rápido:** identificación y cálculo de huellas.
- **Modo completo:** identificación, validación estructural y extracción de metadatos.

En previsualización web, la aplicación utiliza datos ficticios claramente identificados como demostración. El análisis real requiere ejecutar la aplicación de escritorio.

## Arquitectura

El proyecto utiliza:

- TanStack Start y React para la interfaz web.
- Vite para el desarrollo y la generación de la aplicación.
- Electron para el motor local de escritorio y el acceso al sistema de archivos.
- IPC local para la comunicación entre interfaz y motor.
- SQLite para el almacenamiento local de análisis, archivos y registros.

La interfaz y el motor están separados: la interfaz consulta resultados y controla la ejecución, mientras el motor realiza el recorrido y análisis de las evidencias.

## Distribución

El proyecto dispone de scripts para ejecutar la versión web y generar una versión de escritorio con Electron:

```bash
npm install
npm run dev
npm run build
npm run build:desktop
npm run start:desktop
```

También se puede utilizar Bun si está configurado en el entorno de desarrollo.

## Limitaciones actuales

Esta versión no incluye todavía:

- Alternate Data Streams (ADS).
- Hashes perceptuales y detección de similitud visual.
- Recuperación de espacio no asignado.
- Comparación entre distintos análisis.
- Firma digital criptográfica de informes.
- Generación de paquetes completos de análisis.

Estas funciones no deben considerarse parte de las capacidades disponibles hasta que estén implementadas y documentadas.

## Consideraciones de uso

La aplicación está pensada para entornos profesionales y requiere que el operador:

- Defina correctamente las ubicaciones que desea analizar.
- Identifique el atestado, la evidencia y el analista responsable.
- Revise la procedencia de cachés, miniaturas y artefactos.
- Interprete los metadatos como datos técnicos, no como certezas temporales o autorales.
- Verifique los resultados mediante la trazabilidad y las huellas generadas.

## Licencia

Este repositorio no incluye actualmente un archivo de licencia establecido.
