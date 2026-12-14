# Changelog

All notable changes to OpenMedia Forensics will be documented here.

## [Unreleased]

### Added

- MIT open-source license.
- Automated SQLite persistence tests.
- GitHub Actions continuous integration configuration.
- Security policy.
- Contribution guidelines.
- TypeScript validation command.

### Fixed

- Buffer retention during database insertion failures.
- Incorrect successful completion state after fatal errors.
- Obsolete integrity digest after failed analysis.
- TypeScript bridge and demonstration data contracts.
- ESLint configuration and code formatting.

### Security

- Updated project dependencies.
- Improved handling of fatal analysis errors.
- Added exclusions for sensitive local analysis data.

### Known Limitations

- Complete manifest verification is pending.
- Independent digital signatures are not implemented.
- Recovery after unexpected termination requires further testing.
- Windows NTFS ADS functionality requires additional validation.
