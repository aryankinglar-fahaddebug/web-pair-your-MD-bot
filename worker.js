require("dotenv").config();
const crypto = require("crypto");
const express = require("express");
const settings = require("./settings");
const { startBot, requestPairingCode, getStatus } = require("./index");

const app = express();
const port = Number(process.env.PORT || 3000);
const token = process.env.PAIRING_API_TOKEN || "";
app.disable("x-powered-by");
app.use(express.json({ limit: "8kb", strict: true }));

function authorized(req, res, next) {
  const supplied = String(req.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token || supplied.length !== token.length || !crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(token))) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

app.get("/healthz", (_req, res) => res.json({ ok: true, service: "vip-fahad-md-worker", bot: getStatus().connected ? "online" : "starting" }));
app.post("/internal/pair", authorized, async (req, res) => {
  const number = String(req.body?.number || "").replace(/\D/g, "");
  if (number.length < 10 || number.length > 15) return res.status(400).json({ error: "Enter a valid international WhatsApp number." });
  if (settings.ownerNumber && number !== settings.ownerNumber) return res.status(403).json({ error: "Only the configured owner number can pair this bot." });
  try {
    const result = await requestPairingCode(number);
    return res.status(result.paired ? 200 : 202).json(result);
  } catch (err) {
    return res.status(err.statusCode || 503).json({ error: err.message || "Pairing request failed." });
  }
});
app.get("/internal/status", authorized, (_req, res) => res.json(getStatus()));

async function main() {
  if (!token || token.length < 32) throw new Error("PAIRING_API_TOKEN must be set to a random value of at least 32 characters.");
  app.listen(port, "0.0.0.0", () => console.log(`VIP FAHAD MD worker API listening on :${port}`));
  startBot().catch(err => console.error("Initial bot startup failed; worker API remains available:", err.message));
}
if (require.main === module) main().catch(err => { console.error("Worker failed to start:", err.message); process.exitCode = 1; });
module.exports = { app, authorized };
