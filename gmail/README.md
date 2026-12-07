# Gmail

Search, read and draft email and manage labels, through Google's official Gmail MCP server.

Connects to Google's official Gmail MCP server at `https://gmailmcp.googleapis.com/mcp/v1` with your Google account. Add the plugin, then choose **Connect** on its page: Google asks you to let Fleetify read your mail, write drafts and change labels; it asks for nothing outside Gmail. Nothing runs on your machine, and there is no key or token to create or paste.

Google Calendar and Google Drive are separate plugins that use the same Google sign-in, each asking for its own access when you connect it. Disconnecting or removing one plugin takes away only its own access; the Google sign-in goes when the last of them does.

Needs Fleet 0.5.0 or later.

Google is still reviewing Fleetify's access, so for now only invited test accounts can connect.

## Install

In Fleet, open **Plugins**, click **Get** on the Gmail card (under Connectors), then **Connect**.
