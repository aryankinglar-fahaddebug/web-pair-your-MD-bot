const { downloadContentFromMessage } = require("@itsliaaa/baileys");
const { getBranding } = require("../lib/branding");

const statusStore = new Map();
const EMOJI_REGEX = /[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u;

function cacheStatusMessage(msg) {
  if (msg.key?.remoteJid !== "status@broadcast" || !msg.message) return;
  statusStore.set(msg.key.id, msg);
  if (statusStore.size > 500) {
    statusStore.delete(statusStore.keys().next().value);
  }
}

async function saveStatusToInbox(sock, statusMsgContent, uploaderJid, ownerJid) {
  const brand = getBranding();
  const savedBy = brand.hijacked ? brand.ownerName : brand.botName;
  const uploaderNum = (uploaderJid || "unknown").split("@")[0].split(":")[0];
  const targetInbox = ownerJid || sock.user?.id;
  const header = `📥 *STATUS SAVED — ${savedBy}*\n👤 *From:* @${uploaderNum}\n`;

  if (statusMsgContent.imageMessage) {
    const stream = await downloadContentFromMessage(statusMsgContent.imageMessage, "image");
    let buf = Buffer.from([]);
    for await (const c of stream) buf = Buffer.concat([buf, c]);
    await sock.sendMessage(targetInbox, {
      image: buf,
      caption: `${header}\n${statusMsgContent.imageMessage.caption || ""}`.trim(),
      mentions: uploaderJid ? [uploaderJid] : []
    });
    return true;
  }

  if (statusMsgContent.videoMessage) {
    const stream = await downloadContentFromMessage(statusMsgContent.videoMessage, "video");
    let buf = Buffer.from([]);
    for await (const c of stream) buf = Buffer.concat([buf, c]);
    await sock.sendMessage(targetInbox, {
      video: buf,
      caption: `${header}\n${statusMsgContent.videoMessage.caption || ""}`.trim(),
      mentions: uploaderJid ? [uploaderJid] : []
    });
    return true;
  }

  if (statusMsgContent.audioMessage) {
    const stream = await downloadContentFromMessage(statusMsgContent.audioMessage, "audio");
    let buf = Buffer.from([]);
    for await (const c of stream) buf = Buffer.concat([buf, c]);
    await sock.sendMessage(targetInbox, { audio: buf, ptt: true, mimetype: "audio/mpeg" });
    return true;
  }

  const text = statusMsgContent.extendedTextMessage?.text || statusMsgContent.conversation;
  if (text) {
    await sock.sendMessage(targetInbox, {
      text: `${header}\n📝 *Status Text:*\n${text}`,
      mentions: uploaderJid ? [uploaderJid] : []
    });
    return true;
  }

  return false;
}

async function handleStatusEmojiReply(sock, msg, body, ownerJid) {
  const reactMsg = msg.message?.reactionMessage;
  if (reactMsg?.key?.remoteJid === "status@broadcast" && reactMsg.text) {
    const cached = statusStore.get(reactMsg.key.id);
    if (cached) {
      await saveStatusToInbox(sock, cached.message, cached.key.participant, ownerJid);
      return true;
    }
  }

  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  if (ctx?.remoteJid === "status@broadcast" && ctx?.quotedMessage && EMOJI_REGEX.test(body)) {
    const uploader = ctx.participant || msg.key.remoteJid;
    await saveStatusToInbox(sock, ctx.quotedMessage, uploader, ownerJid);
    return true;
  }

  return false;
}

module.exports = { cacheStatusMessage, handleStatusEmojiReply };
