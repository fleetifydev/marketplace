# GitHub

Issues, pull requests, code and repositories, through GitHub's official MCP server.

Connects to GitHub's official MCP server at `https://api.githubcopilot.com/mcp/` with the GitHub sign-in Fleet already uses for pull requests and private repositories. Choose **Connect** on the plugin's page and pick how to sign in: with GitHub in the browser (OAuth), or with the GitHub CLI (`gh`) already signed in on your machine. There is no token to create or paste, and nothing runs on your machine.

If you connected GitHub while setting Fleet up, this plugin is added and connected for you. Removing it takes away only your agents' GitHub tools: Fleet's own pull requests keep the sign-in.

With the OAuth sign-in, agents reach the repositories where Fleetify's GitHub app is installed; with the GitHub CLI, whatever your `gh` sign-in can reach.

Needs Fleet 0.5.0 or later.

## Install

GitHub is built into Fleet: open **Plugins**, find GitHub under Built-in, and choose **Connect**.
