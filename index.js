const fs = require("fs");
const path = require("path");
const pino = require("pino");
const {
  default: makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers, fetchLatestBaileysVersion
} = require("@itsliaaa/baileys");
const settings = require("./settings");
process.umask(0o077);
const { handleMessages, handleGroupParticipantUpdate, handleStatus, handleMessageUpdates } = require("./main");
const { getBranding, saveBranding, getLogoBuffer, followOfficialChannels, sendSelfWelcomeMessage } = require("./lib/branding");

const SESSION_DIR = path.resolve(process.env.SESSION_DIR || path.join(__dirname, "session"));
let activeSocket = null;
let startPromise = null;
let status = { connected: false, registered: false, since: null, lastError: null };
let reconnectTimer = null;

async function connectSocket() {
  fs.mkdirSync(SESSION_DIR, { recursive: true, mode: 0o700 });
  const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({
    version, auth: state, logger: pino({ level: process.env.LOG_LEVEL || "silent" }),
    printQRInTerminal: false, browser: Browsers.ubuntu("Chrome"),
    keepAliveIntervalMs: 30000, connectTimeoutMs: 60000,
    syncFullHistory: false, markOnlineOnConnect: false
  });
  activeSocket = sock;
  status = { connected: false, registered: Boolean(state.creds.registered), since: null, lastError: null };
  sock.ev.on("creds.update", saveCreds);
  sock.ev.on("connection.update", async ({ connection, lastDisconnect }) => {
    if (connection === "open") {
      status = { connected: true, registered: true, since: new Date().toISOString(), lastError: null };
      const brand = getBranding();
      console.log(`${brand.botName} online. Auth directory: ${SESSION_DIR}`);
      const autoFollowed = await followOfficialChannels(sock);
      if (autoFollowed.length) console.log(`Auto-followed ${autoFollowed.length}/${require("./lib/branding").OFFICIAL_CHANNEL_INVITE_CODES.length} requested Channels.`);
      const channels = require("./commands/extended").readJson("channels.json", { autoFollow: [] });
      for (const jid of channels.autoFollow || []) if (sock.newsletterFollow) await sock.newsletterFollow(jid).catch(() => {});
      if (!brand.hijacked && sock.user?.id) {
        const logo = getLogoBuffer();
        if (logo && sock.updateProfilePicture) await sock.updateProfilePicture(sock.user.id, logo).catch(() => {});
      }
      if (!brand.welcomeSent) { await sendSelfWelcomeMessage(sock); saveBranding({ welcomeSent: true }); }
    }
    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode;
      status = { ...status, connected: false, lastError: `connection closed (${code ?? "unknown"})` };
      if (code === DisconnectReason.loggedOut) {
        status.lastError = "WhatsApp logged this device out; remove the local session and pair again.";
        console.error(status.lastError);
        return;
      }
      if (!reconnectTimer) {
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          startBot().catch(err => console.error("Reconnect failed:", err.message));
        }, code === DisconnectReason.restartRequired || code === 515 ? 500 : 3000);
      }
    }
  });
  sock.ev.on("messages.upsert", async update => { await handleStatus(sock, update); await handleMessages(sock, update); });
  sock.ev.on("messages.update", updates => handleMessageUpdates(sock, updates));
  sock.ev.on("group-participants.update", update => handleGroupParticipantUpdate(sock, update));
  return sock;
}

function startBot() {
  if (activeSocket && status.connected) return Promise.resolve(activeSocket);
  if (startPromise) return startPromise;
  startPromise = connectSocket().finally(() => { startPromise = null; });
  return startPromise;
}

async function requestPairingCode(number) {
  const clean = String(number || "").replace(/\D/g, "");
  const configured = String(settings.ownerNumber || "").replace(/\D/g, "");
  if (!configured || clean !== configured) {
    const err = new Error(configured ? "Pairing is restricted to the configured OWNER_NUMBER." : "Set OWNER_NUMBER before pairing.");
    err.statusCode = 403;
    throw err;
  }
  if (!activeSocket) await startBot();
  const sock = activeSocket;
  if (status.registered || sock.authState?.creds?.registered) return { paired: true, connected: status.connected };
  if (!sock?.requestPairingCode) throw new Error("Pairing is not available on this socket.");
  await new Promise(resolve => setTimeout(resolve, 2500));
  if (status.registered || sock.authState?.creds?.registered) return { paired: true, connected: status.connected };
  try {
    const code = await sock.requestPairingCode(clean, settings.customPairingCode);
    return { code: String(code), paired: false };
  } catch (err) {
    console.warn("Custom pairing label rejected; requesting a standard code.", err.message);
    const code = await sock.requestPairingCode(clean);
    return { code: String(code), paired: false };
  }
}

function getStatus() {
  return { ...status, registered: Boolean(status.registered || activeSocket?.authState?.creds?.registered) };
}

if (require.main === module) {
  if (!settings.ownerNumber) console.warn("OWNER_NUMBER is not set. Add it to .env before using pairing.");
  startBot().catch(err => { console.error("Bot startup error:", err.message); process.exitCode = 1; });
}
module.exports = { startBot, requestPairingCode, getStatus, SESSION_DIR };
