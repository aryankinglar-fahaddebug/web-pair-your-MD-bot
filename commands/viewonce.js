const { downloadContentFromMessage } = require("@itsliaaa/baileys");
const { getBranding } = require("../lib/branding");

async function viewOnceCommand(sock, chatId, msg, cmd) {
  const brand = getBranding();
  const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
  if (!quoted) {
    return sock.sendMessage(
      chatId,
      { text: "❌ Kisi View-Once media ko reply kar ke `.vv` ya `.vv2` likhein." },
      { quoted: msg }
    );
  }

  const viewOnce =
    quoted.viewOnceMessageV2?.message ||
    quoted.viewOnceMessageV2Extension?.message ||
    quoted.viewOnceMessage?.message ||
    quoted;

  const mediaType = viewOnce.imageMessage
    ? "image"
    : viewOnce.videoMessage
    ? "video"
    : viewOnce.audioMessage
    ? "audio"
    : null;

  if (!mediaType) {
    return sock.sendMessage(chatId, { text: "❌ Ye View-Once media nahi hai." }, { quoted: msg });
  }

  const mediaObj = viewOnce[`${mediaType}Message`];
  const stream = await downloadContentFromMessage(mediaObj, mediaType);
  let buffer = Buffer.from([]);
  for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);

  const targetChat = cmd === "vv2" ? (msg.key.participant || sock.user.id) : chatId;
  const caption = `👁️ *View-Once Recovered*\n\n${mediaObj.caption || ""}\n\n${brand.footer}`.trim();

  if (mediaType === "image") await sock.sendMessage(targetChat, { image: buffer, caption });
  else if (mediaType === "video") await sock.sendMessage(targetChat, { video: buffer, caption });
  else if (mediaType === "audio") await sock.sendMessage(targetChat, { audio: buffer, ptt: true, mimetype: "audio/mpeg" });

  if (cmd === "vv2") await sock.sendMessage(chatId, { react: { text: "✅", key: msg.key } });
}

module.exports = viewOnceCommand;