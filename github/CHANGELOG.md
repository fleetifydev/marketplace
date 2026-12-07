# Changelog

All notable changes to this plugin are documented in this file.
Format: [Keep a Changelog](https://keepachangelog.com/). Versioning: [SemVer](https://semver.org/).

## [1.0.1] - 2026-12-07

### Changed
- The repository is now fleetifydev/plugins: the homepage points there, and the install steps name Fleet's Plugins page.

## [1.0.0] - 2026-12-07

### Changed
- Connects to GitHub's official MCP server (`https://api.githubcopilot.com/mcp/`) with your GitHub sign-in in Fleet (OAuth or the GitHub CLI), instead of a community package run with npx. Choose **Connect** on the plugin's page; nothing runs on your machine.
- Needs Fleet 0.5.0 or later.

### Removed
- The `GITHUB_TOKEN` secret: Connect replaces it.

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
