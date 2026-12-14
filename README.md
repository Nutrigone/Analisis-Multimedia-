<p align="center">
  <img src="public/logo.png" alt="OpenMedia Forensics" width="160">
</p>

# OpenMedia Forensics

Multimedia forensic analysis desktop application.

![License](https://img.shields.io/badge/license-MIT-green)
![Platform](https://img.shields.io/badge/platform-Windows-blue)
![Node.js](https://img.shields.io/badge/Node.js-24-green)
![Electron](https://img.shields.io/badge/Electron-44-blue)

[English](#english) | [Español](#español)

## English

### Overview

OpenMedia Forensics is an open-source desktop application designed to assist digital forensic analysts in identifying, classifying and documenting multimedia files through local analysis.

### Features

- Binary signature identification.
- File extension mismatch detection.
- Basic structural validation.
- Technical metadata extraction.
- SHA-256, SHA-1 and MD5 hashing.
- Duplicate detection using SHA-256.
- Windows NTFS Alternate Data Streams inspection.
- Multimedia gallery and statistical visualization.
- Local SQLite analysis history.
- Pause, resume and cancellation.
- PDF, HTML, CSV and JSON reports.
- Local audit logs.

### Technology Stack

- Electron
- React
- TypeScript
- Vite
- Node.js
- SQLite

### Installation

Requirements: Windows, Node.js 24, npm and Git.

    git clone https://github.com/Nutrigone/Analisis-Multimedia-.git
    cd Analisis-Multimedia-
    npm ci
    npm run build:desktop
    npm run start:desktop

### Development and Testing

    npm run lint
    npm run typecheck
    npm test
    npm run build:desktop

### Security and Forensic Limitations

The application is designed for local, read-only analysis.

It is not a certified forensic acquisition tool. Reading files may affect filesystem access timestamps depending on the operating system and filesystem configuration.

Independent validation and appropriate evidence preservation procedures are required for professional or judicial use.

### Current Limitations

- Complete analysis manifest verification is pending.
- Digital signatures are not implemented.
- Unexpected shutdown recovery requires further testing.
- NTFS ADS functionality requires additional validation.
- Unallocated space recovery is not supported.
- Perceptual hashing is not implemented.

### Roadmap

- Expanded automated regression tests.
- Evidence hash verification.
- Complete analysis manifest verification.
- Improved recovery and error handling.
- Digital report signatures.
- Additional multimedia format support.
- Improved documentation and accessibility.

## Español

### Descripción

OpenMedia Forensics es una aplicación de escritorio de código abierto destinada a facilitar la identificación, clasificación y documentación técnica de archivos multimedia en investigaciones digitales.

### Funcionalidades

- Identificación mediante firmas binarias.
- Detección de discrepancias entre extensión y contenido.
- Validación estructural básica.
- Extracción de metadatos técnicos.
- Cálculo de SHA-256, SHA-1 y MD5.
- Detección de duplicados.
- Inspección de flujos alternativos NTFS (ADS).
- Galería multimedia y gráficas.
- Historial local mediante SQLite.
- Pausa, reanudación y cancelación.
- Informes PDF, HTML, CSV y JSON.
- Registro local de auditoría.

### Instalación

    git clone https://github.com/Nutrigone/Analisis-Multimedia-.git
    cd Analisis-Multimedia-
    npm ci
    npm run build:desktop
    npm run start:desktop

### Pruebas y desarrollo

    npm run lint
    npm run typecheck
    npm test
    npm run build:desktop

### Limitaciones forenses

La aplicación está diseñada para trabajar localmente en modo lectura, pero no constituye una herramienta certificada de adquisición forense.

La lectura puede afectar a las marcas de último acceso según el sistema operativo y la configuración del sistema de archivos.

Los resultados requieren validación independiente y procedimientos adecuados de conservación de evidencias.

La verificación completa del manifiesto, la firma digital de informes y las pruebas avanzadas de recuperación están pendientes.

## Contributing / Contribuciones

Contributions, bug reports and technical feedback are welcome.

- [Contribution guidelines](CONTRIBUTING.md)
- [Security policy](SECURITY.md)
- [Changelog](CHANGELOG.md)
- [Issue tracker](https://github.com/Nutrigone/Analisis-Multimedia-/issues)

Never include real forensic evidence or sensitive case information in public contributions.

## License / Licencia

MIT License. See [LICENSE](LICENSE).

Copyright (c) 2026 Francis Gonedo.
