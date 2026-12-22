const fs = require("fs");
const path = require("path");
const { downloadContentFromMessage } = require("@itsliaaa/baileys");
const { getBranding } = require("../lib/branding");

const ANTIDELETE_FILE = path.join(__dirname, "../data/antidelete.json");
const messageStore = new Map();

function isAntideleteEnabled() {
  try {
    return JSON.parse(fs.readFileSync(ANTIDELETE_FILE, "utf8")).enabled === true;
  } catch {
    return false;
  }
}

async function antideleteCommand(sock, chatId, msg, args, isOwner) {
  if (!isOwner && !msg.key.fromMe) {
    return sock.sendMessage(chatId, { text: "❌ Sirf Owner use kar sakta hai." }, { quoted: msg });
  }
  const state = (args[0] || "").toLowerCase();
  if (state !== "on" && state !== "off") {
    return sock.sendMessage(
      chatId,
      { text: `🛡️ *Antidelete:* ${isAntideleteEnabled() ? "ON ✅" : "OFF ❌"}\nUse: *.antidelete on* / *.antidelete off*` },
      { quoted: msg }
    );
  }
  const enabled = state === "on";
  fs.writeFileSync(ANTIDELETE_FILE, JSON.stringify({ enabled }, null, 2));
  return sock.sendMessage(chatId, { text: `🛡️ *Antidelete ab ${enabled ? "ON ✅" : "OFF ❌"} hai!*` }, { quoted: msg });
}

function storeMessageForAntidelete(msg) {
  if (!msg.message || msg.key.fromMe) return;
  messageStore.set(msg.key.id, msg);
  if (messageStore.size > 1500) messageStore.delete(messageStore.keys().next().value);
}

async function handleDeletedMessage(sock, protocolMsg, ownerJid) {
  if (!isAntideleteEnabled() || protocolMsg.type !== 0 || !protocolMsg.key?.id) return;
  const deletedMsg = messageStore.get(protocolMsg.key.id);
  if (!deletedMsg) return;

  const brand = getBranding();
  const sender = deletedMsg.key.participant || deletedMsg.key.remoteJid;
  const target = ownerJid || sock.user.id;
  const header = `🗑️ *ANTIDELETE — ${brand.botName}*\n👤 *Sender:* @${sender.split("@")[0]}\n`;

  const m = deletedMsg.message;
  const text = m.conversation || m.extendedTextMessage?.text;

  if (text) {
    await sock.sendMessage(target, { text: `${header}\n📝 *Message:*\n${text}\n\n${brand.footer}`, mentions: [sender] });
  } else if (m.imageMessage || m.videoMessage) {
    const type = m.imageMessage ? "image" : "video";
    const stream = await downloadContentFromMessage(m[`${type}Message`], type);
    let buf = Buffer.from([]);
    for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
    await sock.sendMessage(target, { [type]: buf, caption: `${header}\n${m[`${type}Message`].caption || ""}`, mentions: [sender] });
  }
}

module.exports = { antideleteCommand, storeMessageForAntidelete, handleDeletedMessage };