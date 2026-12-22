const fs = require("fs");
const path = require("path");
const { getBranding } = require("../lib/branding");

const STATE_FILE = path.join(__dirname, "../data/antiedit.json");
const messageStore = new Map();

function isAntieditEnabled() {
  try { return JSON.parse(fs.readFileSync(STATE_FILE, "utf8")).enabled === true; }
  catch { return false; }
}

async function antieditCommand(sock, chatId, msg, args, isOwner) {
  if (!isOwner && !msg.key?.fromMe) {
    return sock.sendMessage(chatId, { text: "❌ Sirf Owner use kar sakta hai." }, { quoted: msg });
  }
  const state = String(args[0] || "").toLowerCase();
  if (! ["on", "off"].includes(state)) {
    return sock.sendMessage(chatId, {
      text: `🛡️ *Antiedit:* ${isAntieditEnabled() ? "ON ✅" : "OFF ❌"}\nUse: *.antiedit on* / *.antiedit off*`
    }, { quoted: msg });
  }
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true, mode: 0o700 });
  fs.writeFileSync(STATE_FILE, JSON.stringify({ enabled: state === "on" }, null, 2), { mode: 0o600 });
  return sock.sendMessage(chatId, { text: `🛡️ *Antiedit ab ${state.toUpperCase()} ${state === "on" ? "✅" : "❌"} hai!*` }, { quoted: msg });
}

function messageText(message = {}) {
  const body = message.ephemeralMessage?.message || message;
  return body.conversation || body.extendedTextMessage?.text || body.imageMessage?.caption ||
    body.videoMessage?.caption || body.documentMessage?.caption || body.imageMessage && "[image]" ||
    body.videoMessage && "[video]" || body.audioMessage && "[audio]" || body.documentMessage && "[document]" || "[non-text message]";
}

function messageKey(key = {}) { return `${key.remoteJid || ""}:${key.id || ""}`; }

function storeMessageForAntiedit(msg) {
  if (!isAntieditEnabled() || !msg?.message || !msg.key?.id) return;
  messageStore.set(messageKey(msg.key), msg);
  if (messageStore.size > 1500) messageStore.delete(messageStore.keys().next().value);
}

async function handleEditedMessage(sock, key, editedMessage, ownerJid) {
  if (!isAntieditEnabled() || !key?.id || !editedMessage) return false;
  const original = messageStore.get(messageKey(key));
  if (!original) return false;
  const sender = original.key.participant || original.key.remoteJid || "unknown";
  const target = ownerJid || (sock.user?.id ? `${sock.user.id.split(":")[0]}@s.whatsapp.net` : null);
  if (!target) return false;
  const brand = getBranding();
  const chat = original.key.remoteJid || "unknown chat";
  const notice = `✏️ *ANTIEDIT — ${brand.botName}*\n👤 Sender: ${sender.split("@")[0]}\n💬 Chat: ${chat}\n\n*Original:*\n${messageText(original.message).slice(0, 3000)}\n\n*Edited to:*\n${messageText(editedMessage).slice(0, 3000)}\n\n${brand.footer}`;
  await sock.sendMessage(target, { text: notice });
  return true;
}

module.exports = { antieditCommand, isAntieditEnabled, storeMessageForAntiedit, handleEditedMessage, messageKey };
