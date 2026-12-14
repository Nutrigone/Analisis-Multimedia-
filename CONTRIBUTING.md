# Contributing to OpenMedia Forensics

Contributions are welcome.

## Development Requirements

- Node.js 24
- npm 11
- Git
- Windows for desktop and NTFS-specific testing

## Getting Started

    npm ci
    npm run build:desktop
    npm run start:desktop

## Quality Checks

Before submitting a pull request, run:

    npm run lint
    npm run typecheck
    npm test
    npm run build:desktop

## Contribution Guidelines

- Explain the purpose of each change.
- Include regression tests when possible.
- Document technical limitations.
- Never include real forensic evidence or personal data.
- Use synthetic files for testing.
- Preserve the read-only design of the analysis engine.
- Do not make unsupported forensic claims.

## License

Contributions must be compatible with the MIT license.
