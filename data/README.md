# Runtime data

This directory is intentionally shipped without runtime state. The bot creates JSON files here as needed after startup. Those files may contain WhatsApp numbers, group IDs, message counts, owner configuration, branding or other private state, so `data/*.json` is excluded from Git and must not be uploaded as credentials or project defaults.
