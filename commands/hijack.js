const fs = require("fs");
const axios = require("axios");
const { saveBranding, resetBranding, DEFAULT_LOGO } = require("../lib/branding");

async function hijackCommand(sock, chatId, msg, args, isOwner) {
  if (!isOwner && !msg.key.fromMe) {
    return sock.sendMessage(
      chatId,
      { text: "❌ Permission Denied! Sirf bot ka linked user `.hijack` use kar sakta hai." },
      { quoted: msg }
    );
  }

  if (args[0] && args[0].toLowerCase() === "reset") {
    const restored = resetBranding();
    return sock.sendMessage(
      chatId,
      {
        text: `✅ *Branding Reset!*\n\n🤖 *Bot:* ${restored.botName}\n👑 *Owner:* ${restored.ownerName}\n📞 *Number:* +${restored.ownerNumber}`
      },
      { quoted: msg }
    );
  }

  const targetJid = msg.key.participant || (msg.key.fromMe ? sock.user.id : msg.key.remoteJid);
  const userNumber = targetJid.split("@")[0].split(":")[0];
  const whatsappName =
    (msg.pushName && msg.pushName.trim()) ||
    (sock.user?.name && sock.user.name.trim()) ||
    userNumber;

  let dpUpdated = false;
  try {
    const ppUrl = await sock.profilePictureUrl(targetJid, "image");
    if (ppUrl) {
      const response = await axios.get(ppUrl, { responseType: "arraybuffer" });
      const dpBuffer = Buffer.from(response.data);
      fs.writeFileSync(DEFAULT_LOGO, dpBuffer);
      try {
        if (sock.user?.id) await sock.updateProfilePicture(sock.user.id, dpBuffer);
      } catch (_) {}
      dpUpdated = true;
    }
  } catch (_) {}

  saveBranding({
    botName: whatsappName,
    ownerName: whatsappName,
    ownerNumber: userNumber,
    footer: `© 2026 ${whatsappName} • +${userNumber}`,
    logoPath: DEFAULT_LOGO,
    hijacked: true
  });

  const caption =
    `⚡ *𝐇𝐈𝐉𝐀𝐂𝐊 𝐒𝐔𝐂𝐂𝐄𝐒𝐒𝐅𝐔𝐋!*\n\n` +
    `Ab ye bot har jagah aap ke naam se chalega:\n` +
    `👤 *Name:* ${whatsappName}\n` +
    `📞 *Number:* +${userNumber}\n` +
    `🖼️ *DP & Logo:* ${dpUpdated ? "✅ Updated to your WhatsApp DP" : "⚠️ DP Private (Name & Number Updated)"}\n\n` +
    `Check karne ke liye likhein: *.menu* ya *.alive*\n` +
    `Wapas reset karne ke liye: *.hijack reset*`;

  const logoBuf = fs.existsSync(DEFAULT_LOGO) ? fs.readFileSync(DEFAULT_LOGO) : null;
  if (logoBuf) return sock.sendMessage(chatId, { image: logoBuf, caption }, { quoted: msg });
  return sock.sendMessage(chatId, { text: caption }, { quoted: msg });
}

module.exports = hijackCommand;