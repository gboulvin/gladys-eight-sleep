# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-05

### Added

- First version of the Eight Sleep integration, created from the Gladys JavaScript template.
- Eight Sleep cloud client (login, token renewal): Eight Sleep has no local API, so the integration is cloud-only.
- One device per bed side: bed presence, heating switch and level (-100 to 100), bed and room temperature, sleep score.
- Scene triggers `bed_presence_changed` and `sleep_session_completed`, fired on a change only.
- Scene actions `set_heating` and `turn_off_heating`.
- Dashboard widget `bed_status` and configuration action `test_connection`.
- Manifest texts, documentation and cover in English, French, German and Spanish.

### Changed

- The SDK `@gladysassistant/integration-sdk` is already at its latest version (0.16.1).

### Removed

- The demonstration devices, weather provider and example scene entries of the template.

[Unreleased]: https://github.com/gboulvin/gladys-eight-sleep/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-eight-sleep/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-eight-sleep/releases/tag/v1.1.0
