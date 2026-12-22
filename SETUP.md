# Setup — 👑 VIP FAHAD MD BOT 👑

## Requirements

- Node.js 20+ and npm.
- A persistent Node.js host with durable disk storage for the WhatsApp session.
- A Vercel project for the pairing page and proxy functions.

## A. Persistent WhatsApp worker

1. Extract the project ZIP on the persistent host and enter the project folder.
2. Copy `.env.example` to `.env`.
3. Set `OWNER_NUMBER` to the owner's international WhatsApp number using digits only. Generate a strong private token, for example with `openssl rand -hex 32`, and set it as `PAIRING_API_TOKEN`.
4. Install dependencies and validate:

   ```bash
   npm ci
   npm run check
   npm test
   ```

5. Set `SESSION_DIR` to durable storage if the host's app directory is ephemeral. Keep this directory private; do not commit or upload it.
6. Start the long-running worker with `npm start`. Configure the host/process manager to restart it and retain its storage.

The worker owns the Baileys socket and auth session. Do not deploy `worker.js` as a Vercel Function.

## B. Vercel pairing portal

Deploy the project to Vercel, then configure these Vercel environment variables:

- `WORKER_URL`: public HTTPS base URL of the persistent worker, no trailing slash.
- `WORKER_API_TOKEN`: same private value as the worker's `PAIRING_API_TOKEN`.

Never put these values in source files, the frontend, or the project ZIP. Expose the worker only over HTTPS.
The portal does not ask visitors for a passphrase. The worker token remains server-side, the worker only accepts the configured owner number, and the public pairing proxy applies a lightweight per-instance request throttle. Since the page is public, anyone who knows that owner number may request a code; only approve a device-link request you started yourself. Use Vercel Deployment Protection if access to the page should be restricted.

## C. Link the owner account

1. Open the deployed pairing page and enter the exact owner number configured on the worker. No portal password is required.
2. Generate the pairing code.
3. On the owner's WhatsApp, go to **Linked Devices → Link a Device → Link with phone number instead**, then enter the code.
4. Confirm the worker reports the connection as online. The owner, not this project, must approve linking.

On connection/reconnection, the worker attempts to follow the four Channels listed in `README.md`. Follow actions depend on WhatsApp accepting the invite links and Baileys' newsletter methods.

## D. Commands and persistence

- `.vv`: reply to a view-once image/video/audio; `.vv2` sends the recovered media to the owner's chat.
- `.antidelete on` / `.antidelete off`: owner-only deleted-message recovery.
- `.antiedit on` / `.antiedit off`: owner-only notices with original and edited text. Its bounded message cache is in memory and is lost when the worker restarts.
- `.time [timezone]`, `.count <text>`, `.base64 encode|decode <text>`, and `.roll [NdM]`: quick utilities (for example, `.time Asia/Karachi` and `.roll 2d6`).

The `.env`, `session/`, and runtime state files must remain private and are excluded from Git. See `README.md` for the full command menu, provider caveats, troubleshooting and verification record.
