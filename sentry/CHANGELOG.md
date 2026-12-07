# Changelog

All notable changes to this plugin are documented in this file.
Format: [Keep a Changelog](https://keepachangelog.com/). Versioning: [SemVer](https://semver.org/).

## [1.0.1] - 2026-12-07

### Changed
- The repository is now fleetifydev/plugins: the homepage points there, and the install steps name Fleet's Plugins page.

## [1.0.0] - 2026-12-06

### Changed
- Connects to Sentry's official remote MCP server (`https://mcp.sentry.dev/mcp`) instead of a community package run with npx/uvx. You sign in with OAuth in the browser the first time; nothing runs on your machine.

### Removed
- The `SENTRY_AUTH_TOKEN` secret: the sign-in replaces it. After updating, sign in once under Settings → MCP.

## [0.1.3] - 2026-11-26

### Fixed
- The icon shows again. It now points at Iconify's `/prefix/name.svg` URL; the old `prefix:name` form answers 404, so Fleet fell back to a generic icon.

## [0.1.2] - 2026-06-22

### Removed
- Gemini CLI (`gemini-cli`) provider support.

## [0.1.1] - 2026-06-20

### Added
- Grok Build (`grok-build`) provider support.

## [0.1.0] - 2026-06-17

### Added
- Initial release.
