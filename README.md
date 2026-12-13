# OpenMedia Forensics

OpenMedia Forensics

INSTRUCCIÓN PRINCIPAL

Quiero desarrollar una herramienta profesional de análisis forense digital para Windows denominada:

OpenMedia Forensics

La finalidad de la aplicación es realizar análisis técnico y no destructivo de ordenadores Windows para localizar, identificar, clasificar y documentar imágenes, vídeos y determinados artefactos multimedia, incluso cuando los archivos estén ocultos, no tengan extensión, tengan una extensión incorrecta o hayan sido almacenados en ubicaciones no habituales.

La herramienta debe estar diseñada para un contexto profesional de investigación de análisis forense digital.

NO quiero una simple aplicación web que simule un escáner.

Quiero una arquitectura que permita generar finalmente una aplicación Windows portable, capaz de ejecutarse localmente y sin necesidad de instalar dependencias adicionales.



1. OBJETIVO FUNDAMENTAL

La aplicación debe poder analizar una unidad, partición, disco, carpeta o conjunto de carpetas de Windows y localizar archivos multimedia mediante:

extensión;

firma binaria;

identificación MIME;

validación estructural;

análisis de atributos;

análisis de ubicaciones;

metadatos;

artefactos multimedia.

La extensión del archivo NO debe considerarse suficiente para determinar su naturaleza.

Ejemplo:

foto.pdf



Extensión:

PDF



Firma binaria:

JPEG



Resultado:

IMAGEN JPEG

EXTENSIÓN NO COINCIDENTE

Otro ejemplo:

archivo.tmp



Extensión:

TMP



Firma:

MP4



Resultado:

VÍDEO MP4

EXTENSIÓN NO COINCIDENTE



2. PRINCIPIO FORENSE

La aplicación debe ser estrictamente NO DESTRUCTIVA.

Durante el análisis:

NO modificar archivos originales;

NO renombrar;

NO mover;

NO eliminar;

NO sobrescribir;

NO cambiar extensiones;

NO modificar atributos;

NO modificar timestamps;

NO escribir sobre la unidad analizada.

Todos los resultados deberán almacenarse en una ubicación independiente de la evidencia.

Los archivos originales deberán tratarse exclusivamente como datos de lectura.



3. FUNCIONAMIENTO OFFLINE

La aplicación debe funcionar completamente sin Internet.

Durante el análisis:

no subir archivos;

no subir imágenes;

no subir vídeos;

no subir hashes;

no subir metadatos;

no utilizar servicios cloud;

no utilizar APIs externas;

no realizar reconocimiento externo;

no realizar telemetría;

no sincronizar información.

Todo el procesamiento deberá realizarse localmente.

Crear un indicador permanente:

MODO OFFLINE / FORENSE

El modo forense deberá estar activado por defecto.

La arquitectura debe permitir que la aplicación funcione incluso en un ordenador sin conexión de red.



4. APLICACIÓN PORTABLE

El objetivo final es obtener un ejecutable Windows portable:

OpenMedia-Forensics.exe

La aplicación deberá poder ejecutarse desde:

disco local;

USB;

SSD externo.

No debe requerir una instalación convencional.

No debe depender de que el ordenador tenga previamente instalado:

Node.js;

Python;

runtimes;

librerías;

herramientas externas.

Todas las dependencias necesarias deberán quedar empaquetadas en la aplicación final.

La solución tecnológica puede utilizar Tauri, Electron u otra tecnología apropiada.

Priorizar:

acceso nativo al sistema de archivos;

seguridad;

funcionamiento offline;

bajo consumo;

rendimiento;

facilidad para generar una versión portable.



5. ARQUITECTURA

Separar completamente la interfaz del motor de análisis.

Arquitectura conceptual:

INTERFAZ

   │

   ▼

API / IPC LOCAL

   │

   ▼

MOTOR FORENSE

   │

   ├── File Scanner

   ├── Signature Engine

   ├── Filesystem Engine

   ├── Metadata Engine

   ├── Hash Engine

   ├── Duplicate Engine

   ├── Thumbnail Engine

   ├── Artifact Engine

   └── Report Engine

   │

   ▼

SQLITE LOCAL

Estructura del proyecto:

/ui

/core

/scanner

/filesystem

/signatures

/containers

/metadata

/hashing

/duplicates

/similarity

/thumbnails

/artifacts

/database

/reports

/logging

/config

/security

/tests

El motor debe funcionar independientemente de la interfaz.

No mezclar la lógica de análisis con componentes visuales.



6. INTERFAZ PRINCIPAL

Diseño profesional, técnico y sobrio.

Nombre:

ANÁLISIS MULTIMEDIA

OpenMedia Forensics

Pantalla principal:

┌──────────────────────────────────────────┐

│ ANÁLISIS MULTIMEDIA                     │

│ OpenMedia Forensics           │

│                                          │

│ [ NUEVO ANÁLISIS ]                       │

│ [ CONTINUAR ANÁLISIS ]                   │

│ [ HISTORIAL ]                             │

│ [ RESULTADOS ]                            │

│ [ INFORMES ]                              │

│ [ CONFIGURACIÓN ]                         │

│ [ AYUDA ]                                 │

│                                          │

│ MODO OFFLINE / FORENSE: ACTIVO           │

└──────────────────────────────────────────┘

Mostrar siempre:

versión de la aplicación;

versión del motor;

estado offline;

estado del análisis.



7. NUEVO ANÁLISIS

Permitir seleccionar:

unidad completa;

partición;

disco lógico;

carpeta;

varias carpetas;

USB;

disco externo.

Mostrar antes de comenzar:

UBICACIONES A ANALIZAR



C:\

D:\

E:\



Modo:

SOLO LECTURA



Red:

OFFLINE



Firmas:

ACTIVADAS



Archivos ocultos:

ACTIVADOS



Metadatos:

ACTIVADOS



SHA-256:

ACTIVADO

Solicitar confirmación.



8. IDENTIFICACIÓN POR FIRMA BINARIA

Crear un motor de identificación mediante firmas/magic bytes.

NO depender exclusivamente de:

*.jpg

*.png

*.mp4

El motor deberá poder identificar archivos aunque:

no tengan extensión;

tengan extensión incorrecta;

tengan extensión desconocida;

utilicen una extensión genérica;

estén ocultos.

Cada firma deberá contener:

formato;

extensión habitual;

MIME;

magic bytes;

offset;

validación;

tipo multimedia.

Diseñar el sistema para añadir nuevas firmas sin modificar el núcleo del programa.



9. IMÁGENES

Detectar como mínimo:

JPG;

JPEG;

PNG;

GIF;

BMP;

TIFF;

TIF;

WEBP;

HEIC;

HEIF;

AVIF;

ICO;

SVG cuando corresponda;

RAW habituales de cámaras.

Preparar arquitectura para añadir posteriormente nuevos formatos.



10. VÍDEOS

Detectar como mínimo:

MP4;

MOV;

AVI;

MKV;

WMV;

M4V;

3GP;

MPEG;

MPG;

TS;

M2TS;

WebM;

FLV.

Preparar arquitectura para ampliar la lista.



11. VALIDACIÓN DEL ARCHIVO

No limitarse a leer los primeros bytes.

Cuando sea posible:

detectar firma;

identificar contenedor;

validar estructura;

comprobar consistencia;

extraer metadatos;

determinar estado.

Estados:

VÁLIDO;

PARCIALMENTE VÁLIDO;

POSIBLEMENTE CORRUPTO;

NO VALIDABLE.

Diferenciar:

TIPO DETECTADO

de

VALIDACIÓN ESTRUCTURAL



12. EXTENSIONES MODIFICADAS

Detectar automáticamente:

extensión incorrecta;

extensión desconocida;

archivo sin extensión;

extensión genérica;

extensión incompatible con el contenido.

Clasificar como:

EXTENSIÓN NO COINCIDENTE

Nunca afirmar automáticamente que alguien cambió deliberadamente la extensión.

La herramienta debe describir únicamente el hecho técnico observado.



13. ARCHIVOS OCULTOS

Analizar:

Hidden;

System;

Hidden + System;

Read Only;

archivos sin extensión;

carpetas ocultas;

ubicaciones ocultas;

nombres que empiecen por punto;

archivos multimedia dentro de carpetas ocultas.

Mostrar claramente los atributos.

Ejemplo:

Hidden: Sí

System: No

Read Only: Sí

Archive: No



14. SISTEMA DE ARCHIVOS

Cuando sea técnicamente posible y seguro, recopilar:

sistema de archivos;

atributos;

timestamps;

información NTFS;

Alternate Data Streams;

enlaces y estructuras relevantes.

El análisis deberá ser exclusivamente de lectura.

Los ADS deberán aparecer como una categoría propia:

ALTERNATE DATA STREAM

Mostrar:

archivo;

nombre del stream;

tamaño;

información disponible.

No asumir que la existencia de un ADS implica actividad maliciosa.



15. CACHÉS Y MINIATURAS

Crear un módulo independiente para detectar, cuando sea posible:

thumbnails;

miniaturas;

cachés de imágenes;

cachés multimedia;

determinados archivos temporales;

papelera de reciclaje;

ubicaciones conocidas de Windows relacionadas con previews.

Los resultados deberán clasificarse como:

ORIGINAL;

CACHÉ;

MINIATURA;

ARTEFACTO.

Mostrar siempre:

ORIGEN DEL ARCHIVO

Un thumbnail NO debe presentarse como si fuese el archivo original.



16. ARCHIVOS ELIMINADOS

No implementar recuperación de espacio no asignado en el MVP.

Preparar una arquitectura futura para un módulo:

RECUPERACIÓN FORENSE

Ese módulo será independiente del escáner normal.

No modificar:

particiones;

MBR;

GPT;

estructuras NTFS;

sectores.

La primera versión se limitará a información accesible mediante análisis seguro de lectura.



17. METADATOS DE IMÁGENES

Extraer cuando estén disponibles:

dimensiones;

orientación;

EXIF;

DateTimeOriginal;

fabricante;

modelo;

software;

GPS;

altitud;

cámara;

lente;

ISO;

exposición;

velocidad;

apertura;

focal;

perfil de color.

Mostrar siempre la fuente del dato.

Ejemplo:

Fecha:

2026-09-01 14:32:12



Origen:

EXIF DateTimeOriginal



18. METADATOS DE VÍDEO

Extraer cuando sea posible:

duración;

resolución;

contenedor;

codec;

audio;

FPS;

bitrate;

streams;

fecha disponible;

software;

dimensiones.

Diferenciar claramente los datos obtenidos del archivo de cualquier interpretación.



19. TIMESTAMPS

Mostrar por separado:

Creation Time;

Modification Time;

Access Time;

timestamps multimedia;

timestamps EXIF;

otros timestamps disponibles.

Mostrar el origen.

Ejemplo:

2026-09-17 08:25:10

Origen: NTFS Creation Time

No asumir que un timestamp representa necesariamente el momento real de creación del contenido.



20. HASHES

Calcular:

SHA-256

Opcionalmente:

SHA-1;

MD5.

SHA-256 será el identificador principal.

Para cada archivo guardar:

algoritmo;

hash;

tamaño;

ruta;

fecha/hora de cálculo.

No modificar el archivo para calcular el hash.



21. IDENTIFICACIÓN DEL ANÁLISIS

Cada análisis tendrá un ID único.

Formato:

ANL-2026-000001

Guardar:

ID;

fecha;

hora;

configuración;

versión;

ubicaciones;

resultados;

errores;

hash de los resultados.



22. INTEGRIDAD DEL ANÁLISIS

Crear una huella criptográfica del conjunto de resultados.

El sistema deberá poder comprobar posteriormente si el conjunto de resultados ha sido modificado.

Al generar un informe calcular:

SHA-256 DEL INFORME

Mostrarlo en el propio informe.

Preparar la arquitectura para incorporar posteriormente firmas digitales.



23. DUPLICADOS

Detectar duplicados exactos mediante SHA-256.

Agrupar:

GRUPO DE DUPLICADOS #001



Archivo A

Archivo B

Archivo C



SHA-256:

xxxxxxxx

Posteriormente añadir hashes perceptuales.

Diferenciar:

DUPLICADO EXACTO;

SIMILITUD VISUAL;

ARCHIVO DIFERENTE.



24. SIMILITUD VISUAL

Preparar un módulo para detectar:

imágenes redimensionadas;

recomprimidas;

convertidas;

ligeramente modificadas;

recortadas.

Mostrar:

SIMILITUD VISUAL DETECTADA

No afirmar que dos imágenes representan necesariamente a la misma persona u objeto.



25. GALERÍA

Crear una galería de resultados.

Cada elemento:

miniatura;

nombre;

tipo;

extensión;

ruta;

tamaño;

fecha;

SHA-256;

indicadores.

Indicadores:

✓ TIPO COINCIDENTE

⚠ EXTENSIÓN NO COINCIDENTE

⚠ ARCHIVO OCULTO

⚠ SIN EXTENSIÓN

⚠ ADS

⚠ POSIBLE CORRUPCIÓN

ℹ CACHÉ

ℹ MINIATURA

ℹ DUPLICADO



26. DETALLE DEL ARCHIVO

Al seleccionar un resultado:

INFORMACIÓN DEL ARCHIVO



Nombre

Ruta

Tamaño

Extensión

Tipo declarado

Tipo detectado

MIME

Contenedor

SHA-256



ATRIBUTOS



Hidden

System

Read Only

Archive



FECHAS



Creation

Modification

Access



METADATOS



EXIF / Multimedia



ORIGEN



Original

Caché

Miniatura

Artefacto



VALIDACIÓN



Válido

Parcial

Corrupto

No determinable

Añadir una sección:

¿POR QUÉ SE HA IDENTIFICADO?

Ejemplo:

Extensión:

.tmp



Firma:

ftyp



Tipo detectado:

MP4



Validación:

Correcta



Motivo:

Firma binaria compatible con MP4 y extensión no coincidente.

Esto es obligatorio.



27. FILTROS

Filtros rápidos:

Todos;

Imágenes;

Vídeos;

Ocultos;

Sin extensión;

Extensión no coincidente;

ADS;

Cachés;

Miniaturas;

Duplicados;

Posiblemente corruptos.

Filtros avanzados:

tamaño;

fecha;

extensión;

tipo real;

ruta;

unidad;

hash;

atributo;

resolución;

duración.



28. BÚSQUEDA

Buscar por:

nombre;

ruta;

extensión;

tipo real;

MIME;

SHA-256;

MD5;

fecha;

unidad.

Debe funcionar correctamente con cientos de miles o millones de resultados.



29. RENDIMIENTO

Diseñar el motor para grandes volúmenes.

Utilizar:

procesamiento paralelo controlado;

cola de tareas;

lectura eficiente;

SQLite optimizada;

índices;

inserciones por lotes;

caché;

paginación;

miniaturas bajo demanda.

No cargar todos los resultados en RAM.

La interfaz debe seguir respondiendo mientras el análisis está activo.



30. PROGRESO

Mostrar:

ANÁLISIS EN CURSO



Archivos examinados:

1.245.821



Imágenes:

42.351



Vídeos:

8.124



Ocultos:

1.421



Extensiones no coincidentes:

87



ADS:

13



Cachés:

421



Duplicados:

2.184



Errores:

12



Progreso:

68 %



Velocidad:

2.845 archivos/s



Tiempo transcurrido:

01:42:15

Mostrar tiempo restante únicamente como estimación.



31. PAUSA Y CANCELACIÓN

Permitir:

pausar;

continuar;

cancelar.

Al cancelar:

no modificar evidencia;

conservar resultados;

conservar logs;

registrar la cancelación.



32. REANUDACIÓN

Si el análisis se interrumpe:

guardar progreso;

guardar configuración;

guardar resultados;

guardar errores;

permitir continuar.

Ejemplo:

ANÁLISIS INTERRUMPIDO



ANL-2026-000001



Progreso:

62 %



[ CONTINUAR ANÁLISIS ]

Evitar volver a procesar innecesariamente archivos ya analizados cuando pueda determinarse de forma segura que ya fueron procesados.



33. ERRORES

Un error individual nunca debe detener todo el análisis.

Registrar:

acceso denegado;

archivo bloqueado;

archivo corrupto;

ruta demasiado larga;

dispositivo desconectado;

error de lectura;

error de metadatos;

archivo no validable.

Mostrar:

ARCHIVOS NO ANALIZADOS: 27

Permitir consultar el listado.



34. INFORMACIÓN DEL SISTEMA

Registrar únicamente información técnica relevante:

nombre del equipo;

sistema operativo;

versión;

arquitectura;

fecha/hora;

unidades;

sistema de archivos;

versión de la aplicación;

versión del motor.

Evitar recopilar información personal innecesaria.



35. CASO Y EVIDENCIA

Permitir introducir:

CASO:

DTL-2026-00124



EVIDENCIA:

EVD-003



ANALISTA:

[opcional]



OBSERVACIONES:

[texto]

No exigir datos personales innecesarios.



36. LOG DE AUDITORÍA

Registrar:

inicio;

fin;

configuración;

ubicaciones;

archivos examinados;

resultados;

errores;

pausas;

cancelaciones;

reanudaciones;

generación de informes;

versión del programa.

Cada evento tendrá fecha y hora.

El historial no debe poder editarse desde la interfaz normal.



37. BASE DE DATOS

Utilizar SQLite.

Tablas conceptuales:

cases

analyses

locations

files

file_signatures

hashes

metadata

filesystem_attributes

ads

artifacts

duplicates

similarity_matches

errors

logs

reports

configurations

Crear índices apropiados para:

SHA-256;

ruta;

nombre;

extensión;

tipo;

fecha.

Preparar la base para grandes volúmenes.



38. INFORMES

Generar:

HTML;

PDF;

CSV;

JSON.

El PDF debe tener aspecto profesional.

Estructura:

IDENTIFICACIÓN DEL CASO



IDENTIFICACIÓN DE LA EVIDENCIA



IDENTIFICACIÓN DEL ANÁLISIS



VERSIÓN DE LA HERRAMIENTA



CONFIGURACIÓN



UBICACIONES ANALIZADAS



RESUMEN ESTADÍSTICO



ARCHIVOS ENCONTRADOS



IMÁGENES



VÍDEOS



ARCHIVOS OCULTOS



EXTENSIONES NO COINCIDENTES



ADS



CACHÉS



MINIATURAS



DUPLICADOS



METADATOS



ERRORES



HASHES



LOG DE AUDITORÍA



INTEGRIDAD DEL INFORME



39. INFORME TÉCNICO

Cada archivo del informe deberá poder contener:

nombre;

ruta;

tamaño;

extensión;

tipo declarado;

tipo detectado;

MIME;

firma;

validación;

atributos;

timestamps;

metadatos;

SHA-256;

origen;

motivo de identificación.



40. DISTINCIÓN ENTRE HECHO E INTERPRETACIÓN

La aplicación debe distinguir estrictamente:

DATO TÉCNICO OBSERVADO

de

INTERPRETACIÓN

No generar automáticamente conclusiones sobre la intención de una persona.

Ejemplo correcto:

El archivo posee extensión .tmp, mientras que su firma binaria es compatible con un contenedor MP4.

Ejemplo incorrecto:

El usuario cambió deliberadamente la extensión para ocultar el vídeo.

La aplicación debe utilizar lenguaje descriptivo y técnicamente verificable.



41. SEGURIDAD DEL PROCESAMIENTO

Los archivos encontrados deben tratarse siempre como datos.

NO ejecutar:

EXE;

BAT;

CMD;

PowerShell;

scripts;

macros;

archivos activos.

No abrir los archivos encontrados mediante aplicaciones externas automáticamente.

Los analizadores multimedia deben ejecutarse con las medidas de aislamiento apropiadas cuando sea posible.

Un archivo corrupto o malformado no debe poder bloquear todo el proceso.



42. SEGURIDAD DE LA APLICACIÓN

Implementar:

mínimo privilegio;

validación de rutas;

protección contra path traversal;

consultas SQLite parametrizadas;

protección contra inyección;

validación de entradas;

manejo seguro de archivos;

logs seguros;

protección de configuración.

No solicitar privilegios administrativos salvo que sean imprescindibles para una función concreta.



43. RED

Por defecto:

INTERNET:

DESACTIVADA



TELEMETRÍA:

DESACTIVADA



CLOUD:

DESACTIVADO



SINCRONIZACIÓN:

DESACTIVADA

No introducir ninguna comunicación de red innecesaria.

Si en el futuro se implementan funciones online, deberán estar completamente separadas del motor forense y desactivadas por defecto.



44. CONFIGURACIÓN

Crear:

ANÁLISIS

[✓] Firmas binarias
[✓] Imágenes
[✓] Vídeos
[✓] Archivos ocultos
[✓] Sin extensión
[✓] Extensiones no coincidentes
[✓] Metadatos
[✓] SHA-256
[✓] Duplicados
[✓] Cachés
[✓] Miniaturas
[✓] ADS

FORENSE

[✓] Solo lectura
[✓] Offline
[✓] Logs
[✓] Auditoría

RENDIMIENTO

Hilos:
Automático

Uso máximo CPU:
100 %

Memoria máxima:
Configurable



45. EXCLUSIONES

Permitir excluir ubicaciones concretas.

Antes del análisis mostrar:

ADVERTENCIA



Las siguientes ubicaciones NO serán analizadas:



C:\...

D:\...

Registrar todas las exclusiones en el informe.

Nunca ocultar archivos silenciosamente por motivos de rendimiento.



46. MODOS DE ANÁLISIS

Crear:

ANÁLISIS RÁPIDO

extensión;

firma;

archivos ocultos;

extensiones no coincidentes;

SHA-256.

ANÁLISIS COMPLETO

Además:

metadatos;

validación;

cachés;

miniaturas;

ADS;

duplicados;

análisis ampliado.

Mostrar siempre qué modo se utilizó.



47. PERFILES

Permitir guardar perfiles.

Ejemplo:

AUDITORÍA MULTIMEDIA COMPLETA



Firmas ✓

Imágenes ✓

Vídeos ✓

Ocultos ✓

Sin extensión ✓

Metadatos ✓

SHA-256 ✓

Cachés ✓

Miniaturas ✓

ADS ✓

Duplicados ✓

Guardar el perfil utilizado con el análisis.



48. HISTORIAL

Pantalla:

HISTORIAL DE ANÁLISIS

Columnas:

ID;

fecha;

ubicación;

archivos examinados;

multimedia;

estado.

Estados:

En curso;

Finalizado;

Cancelado;

Interrumpido;

Finalizado con errores.



49. COMPARACIÓN ENTRE ANÁLISIS

Preparar arquitectura para comparar posteriormente:

ANÁLISIS A

contra

ANÁLISIS B

Poder detectar posteriormente:

archivos presentes en uno y no en otro;

hashes diferentes;

cambios de metadatos;

cambios de ubicación.

No es obligatorio implementarlo en el primer MVP.



50. EXPORTACIÓN

Permitir exportar:

TODOS LOS RESULTADOS

o

RESULTADOS FILTRADOS

Formatos:

CSV;

JSON;

HTML;

PDF.

El JSON debe contener información suficientemente completa para permitir posteriores análisis automatizados.



51. VERIFICACIÓN DE INFORMES

Cada informe debe incluir:

ID de análisis;

versión de la herramienta;

fecha/hora;

configuración;

SHA-256 del informe.

Preparar arquitectura para incorporar posteriormente firma digital.



52. LIMITACIONES

Mostrar en la documentación de la aplicación:

no encontrar un archivo no demuestra necesariamente que nunca haya existido;

un archivo cifrado puede no ser interpretable;

un archivo corrupto puede no poder identificarse;

los metadatos pueden haber sido modificados;

timestamps diferentes pueden proceder de fuentes diferentes;

una caché no equivale al archivo original;

una miniatura no equivale al archivo original;

una extensión no determina por sí sola el formato;

un análisis desde un Windows activo no equivale necesariamente a una adquisición forense;

determinadas funciones requieren herramientas forenses especializadas.



53. DOCUMENTACIÓN

Crear ayuda integrada:

¿QUÉ ANALIZA LA HERRAMIENTA?

¿QUÉ SIGNIFICA “EXTENSIÓN NO COINCIDENTE”?

¿QUÉ ES UNA FIRMA BINARIA?

¿QUÉ ES SHA-256?

¿QUÉ SIGNIFICA ARCHIVO OCULTO?

¿QUÉ ES UN ADS?

¿QUÉ ES UNA CACHÉ?

¿QUÉ ES UNA MINIATURA?

¿QUÉ SIGNIFICAN LOS TIMESTAMPS?

¿QUÉ SIGNIFICA ARCHIVO CORRUPTO?

LIMITACIONES DEL ANÁLISIS



54. PRUEBAS AUTOMATIZADAS

Crear tests para:

JPEG;

PNG;

MP4;

MOV;

MKV;

archivos sin extensión;

extensiones incorrectas;

archivos ocultos;

System;

ADS;

SHA-256;

duplicados;

similitud;

metadatos;

archivos corruptos;

archivos parcialmente válidos;

rutas largas;

acceso denegado;

archivos grandes;

interrupción;

reanudación;

generación de informes.

Crear archivos sintéticos para las pruebas.

No utilizar datos personales reales.



55. MVP

La primera versión funcional debe incluir REALMENTE:

Aplicación Windows portable.

Funcionamiento completamente offline.

Selección de unidades/carpetas.

Escaneo recursivo.

Detección por extensión.

Detección por firma binaria.

Detección de archivos ocultos.

Detección de archivos sin extensión.

Detección de extensiones no coincidentes.

SHA-256.

Metadatos básicos.

SQLite.

Resultados paginados.

Galería.

Filtros.

Búsqueda.

Logs.

Reanudación.

CSV.

JSON.

HTML.

Informe técnico.

Modo solo lectura.

Modo offline.

NO crear interfaces falsas para funciones que todavía no estén implementadas.

Si una función no está disponible, mostrar claramente:

NO IMPLEMENTADA



56. SEGUNDA FASE

Después de validar completamente el MVP:

ADS;

cachés;

miniaturas;

papelera;

duplicados;

hashes perceptuales;

similitud visual;

comparación entre análisis;

paquetes de evidencia;

firma digital;

análisis ampliado de artefactos.



57. FASE FORENSE AVANZADA FUTURA

Preparar una arquitectura independiente para:

adquisición de imágenes forenses;

recuperación de archivos eliminados;

análisis de espacio no asignado;

análisis profundo de NTFS;

estructuras MFT;

artefactos avanzados;

sistemas de archivos adicionales.

Estas funciones NO deben formar parte del MVP.

No implementar técnicas de recuperación de bajo nivel de forma improvisada.



58. PAQUETE DE RESULTADOS

Preparar una función futura denominada:

PAQUETE DE ANÁLISIS

que pueda reunir:

ANL-2026-000001/

│

├── informe.pdf

├── informe.html

├── resultados.csv

├── resultados.json

├── hashes.txt

├── configuracion.json

├── log.txt

└── integridad.json

El paquete deberá contener toda la información necesaria para revisar posteriormente el análisis.

No incluir automáticamente los archivos originales de evidencia.



59. REQUISITO DE TRANSPARENCIA

Para cualquier resultado, el investigador debe poder saber:

qué archivo se encontró;

dónde estaba;

por qué fue identificado;

qué firma se detectó;

qué tipo se determinó;

cómo se validó;

qué atributos tenía;

qué timestamps estaban disponibles;

qué metadatos contenía;

cuál era su SHA-256;

de qué origen procede;

qué limitaciones tuvo el análisis.



60. PRINCIPIO DE NO INTERPRETACIÓN

La herramienta debe informar de hechos técnicos.

No debe determinar:

quién creó un archivo;

quién lo ocultó;

quién cambió una extensión;

quién eliminó un archivo;

intención del usuario;

relación de una persona con el contenido;

carácter delictivo del contenido.

Estas cuestiones quedan fuera del motor técnico.



61. PRIORIZACIÓN DEL PROYECTO

Priorizar en este orden:

INTEGRIDAD

SEGURIDAD

TRAZABILIDAD

PRECISIÓN

REPRODUCIBILIDAD

RENDIMIENTO

USABILIDAD

DISEÑO VISUAL

No sacrificar integridad o trazabilidad para conseguir una interfaz más atractiva.



62. REQUISITO ABSOLUTO

NO crear una simulación.

NO utilizar datos ficticios para aparentar que el escáner funciona.

NO crear botones que simplemente muestren resultados inventados.

Toda función marcada como implementada debe funcionar realmente.

Antes de desarrollar nuevas funcionalidades, comprobar las anteriores.



63. PLAN DE IMPLEMENTACIÓN

Desarrollar en este orden:

FASE 1

Arquitectura del proyecto.

FASE 2

Interfaz principal.

FASE 3

Motor local.

FASE 4

Escáner recursivo.

FASE 5

Sistema de firmas.

FASE 6

Identificación multimedia.

FASE 7

Archivos ocultos y sin extensión.

FASE 8

Extensiones no coincidentes.

FASE 9

SHA-256.

FASE 10

Metadatos.

FASE 11

SQLite.

FASE 12

Resultados y galería.

FASE 13

Filtros y búsqueda.

FASE 14

Logs.

FASE 15

Reanudación.

FASE 16

Informes.

FASE 17

Pruebas.

FASE 18

Empaquetado portable Windows.

No saltar directamente a las funciones avanzadas.



64. RESULTADO FINAL ESPERADO

El resultado final debe ser una herramienta Windows portable denominada:

OpenMedia-Forensics.exe

que pueda ejecutarse desde un USB o disco externo y realizar un análisis local y offline.

Flujo:

INVESTIGADOR

     │

     ▼

NUEVO ANÁLISIS

     │

     ▼

SELECCIONAR EVIDENCIA

     │

     ▼

MOTOR LOCAL

     │

     ├── EXTENSIÓN

     ├── FIRMA BINARIA

     ├── TIPO REAL

     ├── VALIDACIÓN

     ├── ARCHIVOS OCULTOS

     ├── ADS

     ├── METADATOS

     ├── TIMESTAMPS

     ├── SHA-256

     ├── DUPLICADOS

     └── ARTEFACTOS

     │

     ▼

BASE DE DATOS LOCAL

     │

     ▼

RESULTADOS

     │

     ├── GALERÍA

     ├── FILTROS

     └── BÚSQUEDA

     │

     ▼

INFORME

     │

     ├── PDF

     ├── HTML

     ├── CSV

     └── JSON

     │

     ▼

VERIFICACIÓN DE INTEGRIDAD

La aplicación debe estar preparada para crecer posteriormente hasta convertirse en una plataforma de análisis forense multimedia más amplia.

NO implementar todavía recuperación de espacio no asignado ni otras técnicas de bajo nivel.

Primero conseguir que el MVP sea real, estable, rápido, seguro, completamente offline, no destructivo, reproducible y técnicamente transparente.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://github.com/Nutrigone/Analisis-Multimedia-

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ee7fb6f1-9992-48f3-a7d5-2fe8c3903f38).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
