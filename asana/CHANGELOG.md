# Changelog

All notable changes to this plugin are documented in this file.
Format: [Keep a Changelog](https://keepachangelog.com/). Versioning: [SemVer](https://semver.org/).

## [1.0.1] - 2026-12-07

### Changed
- The repository is now fleetifydev/plugins: the homepage points there, and the install steps name Fleet's Plugins page.

## [1.0.0] - 2026-12-07

### Changed
- Connects to Asana's official MCP server (`https://mcp.asana.com/v2/mcp`) with your Asana account, instead of a community package run with npx that needed a personal access token. Add the plugin, then choose **Connect** on its page; nothing runs on your machine.
- Needs Fleet 0.5.0 or later.

### Removed
- The `ASANA_TOKEN` secret: Connect replaces it.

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
