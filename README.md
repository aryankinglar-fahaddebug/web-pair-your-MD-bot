# 👑 VIP FAHAD MD BOT 👑

**Powered by Fahad**

A Node.js WhatsApp multi-device bot project based on the uploaded command set, repaired for local/persistent hosting and a separately deployed Vercel pairing portal. The Vercel app is only a static UI plus authenticated proxy functions. The Baileys socket and WhatsApp session run on a persistent Node.js worker.

> Pairing is not automatic: WhatsApp requires the account owner to approve linking a device. This project can request the code for the configured owner number, but the owner must enter that code in WhatsApp Linked Devices. The bot then saves its session on the worker disk.

## Security and session storage

- `session/`, `.env`, and runtime data are excluded from Git by `.gitignore`.
- The archive's credential file was not included. The old Vercel `/api/creds` download endpoint and credentials-over-WhatsApp delivery were removed.
- Vercel never opens or stores a Baileys auth directory. It forwards a pairing request to the worker over HTTPS using a server-only bearer token.
- The pairing portal has no user-entered passphrase. Its proxy keeps the worker bearer token server-side, and the worker only issues a code for the `OWNER_NUMBER` configured in its private environment. The public pairing proxy has a lightweight per-instance IP throttle; anyone who can reach the public page and knows the configured number can request a code, but the owner must approve device linking in WhatsApp.
- Never commit `.env`, `session/`, credentials, or worker tokens. If any token in the uploaded archive was real, revoke/rotate it before use.

## Prerequisites

- Node.js 20 or later and npm.
- A persistent Node.js host for the worker with durable storage for `SESSION_DIR`.
- A Vercel project for the pairing frontend/proxy. Vercel serverless functions are not used as the WhatsApp worker.
- The account owner's WhatsApp phone and ability to approve a linked device.

## 1. Configure and run the worker

On the persistent worker host:

```bash
unzip vip-fahad-md-bot.zip
cd vip-fahad-md-bot
cp .env.example .env
```

Edit `.env` on the worker. `OWNER_NUMBER` must be the owner's WhatsApp number in international format, digits only (no `+`, spaces, or leading local `0`). Generate a long random `PAIRING_API_TOKEN` (at least 32 characters), and retain it privately for Vercel configuration. Example token generation:

```bash
openssl rand -hex 32
```

Then install and start:

```bash
npm ci
npm run check
npm test
npm start
```

`npm start` runs `worker.js`, which starts the WhatsApp client and protected internal HTTP API. Configure the hosting platform to keep the process alive and mount durable storage at `SESSION_DIR` (default `./session`). Do not deploy this worker as a Vercel Function. If using a reverse proxy, expose only HTTPS and forward `/internal/*` to this worker; the bearer token must remain server-side.

## 2. Deploy the pairing portal to Vercel

Import this repository into Vercel and deploy the static frontend and `api/` proxy functions. Set these **Vercel environment variables**:

| Variable | Value |
| --- | --- |
| `WORKER_URL` | Public HTTPS base URL of the persistent worker, without a trailing slash |
| `WORKER_API_TOKEN` | Same secret as `PAIRING_API_TOKEN` on the worker |

Keep these values out of source control. If you use different names or environments (Preview/Production), set the variables for the Vercel environment you deploy.

On the worker, set:

| Variable | Value |
| --- | --- |
| `OWNER_NUMBER` | Owner's number in international digits-only format |
| `PAIRING_API_TOKEN` | Same token as Vercel `WORKER_API_TOKEN` |

The worker's `/healthz` endpoint is available for host health checks. Pairing and status are protected at `/internal/pair` and `/internal/status`.

## 3. Pair the owner account

1. Open the deployed Vercel portal and enter the same owner number configured as `OWNER_NUMBER`. No portal password is required.
2. Tap **Generate 8-Digit Code**.
3. On the owner's WhatsApp, open **Linked Devices → Link a Device → Link with phone number instead**, then enter the displayed code.
4. Wait for the portal to show connected and confirm the persistent worker logs that the bot is online.
5. Keep the worker disk/session directory intact across restarts. Do not copy the session into GitHub or Vercel.

The owner controls whether to link the account; the project cannot approve a WhatsApp device on the owner's behalf.
Because the portal is passwordless, keep the displayed pairing code private. If the page must only be reachable by you, enable Vercel Deployment Protection at the hosting layer instead of adding a browser password.

## 4. Local checks and tests

```bash
npm ci
npm run check
npm test
```

`npm run check` checks JavaScript syntax, relative local imports, metadata and credential-exclusion safeguards. `npm test` runs offline smoke tests including dispatch coverage for every command in the requested menu. These tests do not link a live WhatsApp account or verify provider-side APIs.

## Command menu and requested additions

The bot menu has all the commands supplied in the request, split into Group, Fun, Channel, Bot Settings, and Owner categories. Use `.menu` or `.help` to see the current list. The requested group moderation, settings, fun, and owner commands are dispatched in the bot; group admin actions require WhatsApp group permissions, and owner-only actions require the configured account.

The Quick Tools category also includes four working commands: `.time [IANA timezone]` (defaults to Asia/Karachi), `.count <text>` (words/characters/lines), `.base64 encode|decode <text>`, and `.roll [NdM]` (for example, `.roll 2d6`).

- `.vv` / `.vv2`: reply to a view-once image, video, or audio message. `.vv2` sends the recovered media to the bot owner's chat.
- `.antidelete on` / `.antidelete off`: turn deleted-message recovery on/off. Owner only. The current handler recovers text, images, and video; unsupported message types are not restored.
- `.antiedit on` / `.antiedit off`: turn edit notices on/off. While enabled, the worker keeps a bounded, in-memory cache of incoming messages and sends an original-versus-edited text notice to the configured owner when an edit event is received. The cache is not restored after a worker restart; older messages and edits without a cached original cannot be recovered.

When the WhatsApp connection opens or reconnects, the worker attempts to follow these four requested Channels:

1. https://whatsapp.com/channel/0029VbDDJ76CnA82kpk2d40X
2. https://whatsapp.com/channel/0029VbEBF3FBqbr4irH2HN2H
3. https://whatsapp.com/channel/0029Vb9PdZn1XquYyM64Oi2q
4. https://whatsapp.com/channel/0029VbAVFi5LdQedOjOveT0m

Following is best-effort and depends on WhatsApp/Baileys accepting the invite metadata and follow operations. Posts should appear in the linked WhatsApp account's Channels/Updates area; the bot does not forward every post as a private message.

**Provider/API caveats:** channel follow, unfollow, metadata, and reactions are attempted through the available Baileys newsletter methods and can be affected by WhatsApp protocol changes. Channel poll voting (`.chvote`, `.pollvote`, `.vote1`–`.vote4`) is recognized, but the bundled Baileys fork does not expose a confirmed channel-poll vote method; the bot explicitly reports that no vote was sent rather than claiming success. `.tictactoe` and `.ludo` are lightweight chat commands, not persistent multiplayer board-game engines. Random image links and media/download plugins rely on third-party services and may stop working independently of this project.

## Troubleshooting

- **“Pairing worker is not configured”**: set `WORKER_URL` and `WORKER_API_TOKEN` on Vercel.
- **Unauthorized**: ensure Vercel `WORKER_API_TOKEN` and worker `PAIRING_API_TOKEN` match. `PAIRING_PAGE_PASSWORD` is no longer used and can be removed from Vercel settings.
- **Owner-only pairing error**: the submitted number must match worker `OWNER_NUMBER` exactly after normalizing to international digits.
- **No code / logged out**: check worker logs and network access. If WhatsApp logged out the session, stop the worker, remove the local `session/` directory only if you intend to pair again, then restart.
- **Bot goes offline after host restart**: confirm `SESSION_DIR` is mounted on durable storage and the worker process manager restarts `npm start`.
- **Never post a pairing code publicly.** Treat it as account-linking authorization.

## Disclaimer

Use this independent automation project responsibly and in compliance with WhatsApp's terms and local law. Avoid spam and unsolicited bulk messaging. The maintainers do not control WhatsApp protocol changes or third-party APIs.
