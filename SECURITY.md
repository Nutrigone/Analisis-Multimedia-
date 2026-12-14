# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| 1.0.x   | Yes       |

## Reporting a Vulnerability

Please report security vulnerabilities privately through GitHub
Private Vulnerability Reporting, when enabled.

Do not disclose sensitive case information, forensic evidence,
personal data or exploit details in public issues.

## Forensic Safety

OpenMedia Forensics is designed for local, read-only analysis.

The application is not a certified forensic acquisition tool.
Its results must be independently validated when used in
professional or judicial proceedings.

Use synthetic test data when reporting bugs.

## Security Practices

- Dependency vulnerability auditing.
- Automated regression testing.
- TypeScript static checking.
- ESLint code analysis.
- Restricted Electron IPC.
- Local storage of analysis results.
- SHA-256 hashing.
- Continuous integration checks.
