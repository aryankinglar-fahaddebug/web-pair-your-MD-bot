const settings = {
  packname: process.env.BOT_NAME || "👑 VIP FAHAD MD BOT 👑",
  author: process.env.OWNER_NAME || "Fahad",
  botName: process.env.BOT_NAME || "👑 VIP FAHAD MD BOT 👑",
  botOwner: process.env.OWNER_NAME || "Fahad",
  ownerName: process.env.OWNER_NAME || "Fahad",
  ownerNumber: (process.env.OWNER_NUMBER || "").replace(/\D/g, ""),
  footer: "Powered by Fahad",
  prefix: process.env.PREFIX || ".",
  commandMode: "public",
  customPairingCode: process.env.CUSTOM_PAIRING_CODE || "FAHADVIP",
  channelLink: process.env.CHANNEL_LINK || "https://whatsapp.com/channel/0029VbDDJ76CnA82kpk2d40X",
  channelInviteCode: process.env.CHANNEL_INVITE_CODE || "0029VbDDJ76CnA82kpk2d40X",
  channelName: "VIP FAHAD MD BOT Official",
  botLogo: "./assets/bot_image.jpg",
  maxStoreMessages: 1000,
  storeWriteInterval: 10000,
  description: "👑 VIP FAHAD MD BOT 👑 — Powered by Fahad",
  version: "4.0.0"
};

module.exports = settings;
