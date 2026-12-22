const axios = require("axios");
const { getBranding } = require("../lib/branding");

async function hackDpCommand(sock, chatId, msg, args, isOwner) {
  if (!isOwner && !msg.key.fromMe) {
    return sock.sendMessage(chatId, { text: "❌ Sirf Bot Owner `.hackdp` use kar sakta hai!" }, { quoted: msg });
  }

  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  const targetJid =
    ctx?.mentionedJid?.[0] ||
    ctx?.participant ||
    (args[0] && /\d{7,15}/.test(args[0]) ? args[0].replace(/\D/g, "") + "@s.whatsapp.net" : chatId);

  if (targetJid.endsWith("@g.us")) {
    return sock.sendMessage(
      chatId,
      { text: "❌ Kisi ke inbox mein `.hackdp` likhein ya group mein user ko mention/reply karein." },
      { quoted: msg }
    );
  }

  let ppUrl = null;
  try {
    ppUrl = await sock.profilePictureUrl(targetJid, "image");
  } catch {
    try {
      ppUrl = await sock.profilePictureUrl(targetJid);
    } catch {
      ppUrl = null;
    }
  }

  if (!ppUrl) {
    return sock.sendMessage(chatId, { text: "❌ Is user ki DP private hai ya profile photo nahi lagi hui." }, { quoted: msg });
  }

  const res = await axios.get(ppUrl, { responseType: "arraybuffer" });
  const dpBuffer = Buffer.from(res.data);

  const brand = getBranding();
  const hackerName = brand.hijacked ? brand.ownerName : "FAHAD";
  const targetNum = targetJid.split("@")[0].split(":")[0];

  return sock.sendMessage(
    chatId,
    {
      image: dpBuffer,
      caption:
        `🕵️ *dp hacked by ${hackerName}* 🔥\n\n` +
        `👤 *Target:* @${targetNum}\n` +
        `${brand.footer}`,
      mentions: [targetJid]
    },
    { quoted: msg }
  );
}

module.exports = hackDpCommand;