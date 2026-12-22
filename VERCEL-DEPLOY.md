# Deploy the pairing portal to Vercel

This project is arranged for Vercel's static site and Node.js Function model: `public/index.html` is the dashboard, `api/pair.js` and `api/status.js` are serverless proxies, and `vercel.json` maps the site root to the public index. The visitor does not enter a portal password.

## 1. Prepare the worker separately

Vercel Functions are not the persistent WhatsApp worker. Deploy `worker.js` on a long-running Node.js host with durable storage for `SESSION_DIR`. On that host, configure `OWNER_NUMBER`, `PAIRING_API_TOKEN` (at least 32 random characters), and the other values from `.env.example`. The worker must be reachable through HTTPS.

## 2. Deploy this project to Vercel

Either import the repository into Vercel, or extract the ZIP and deploy from the project root with the Vercel CLI:

```bash
npm install --global vercel
vercel login
vercel
```

Link the project when prompted. Use the repository root as the Vercel project root. The included `vercel.json` provides the root page rewrite and function timeouts; no build step is required for the pairing page.

## 3. Set Vercel environment variables

In Vercel Project Settings → Environment Variables, set:

| Variable | Value |
| --- | --- |
| `WORKER_URL` | The worker's public HTTPS base URL, without a trailing slash |
| `WORKER_API_TOKEN` | The same private value as the worker's `PAIRING_API_TOKEN` |

Apply these to the deployment environment you use, then redeploy. Never put either value in the frontend, Git, or the ZIP. `PAIRING_PAGE_PASSWORD` is no longer required; remove it if it was previously configured.

For a production deployment, run `vercel --prod` after the environment variables are configured. The page is passwordless: the worker only issues pairing codes for its configured owner number, and the owner must approve the device in WhatsApp. Anyone who knows the configured number can request a code from a publicly accessible portal, so keep codes private; use Vercel Deployment Protection if access itself should be restricted.

## 4. Verify

Open the Vercel deployment URL, enter the configured owner number, and request a pairing code. Approve it in WhatsApp under **Linked Devices → Link a Device → Link with phone number instead**. The dashboard will poll `/api/status` for the connection state.

Local validation: `npm run check` and `npm test`. The bundled `TEST-REPORT.md` records three consecutive successful local test rounds. It is not a substitute for a live Vercel deployment or live WhatsApp approval.
