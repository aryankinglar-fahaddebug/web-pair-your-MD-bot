const fs = require("fs");
const path = require("path");
const settings = require("../settings");

const BRANDING_FILE = path.join(__dirname, "../data/branding.json");
const DEFAULT_LOGO = path.join(__dirname, "../assets/bot_image.jpg");
const BACKUP_LOGO = path.join(__dirname, "../assets/bot_image_default.jpg");

const CHANNEL_INVITE_CODE = settings.channelInviteCode;
const CHANNEL_LINK = `https://whatsapp.com/channel/${CHANNEL_INVITE_CODE}`;
const OFFICIAL_CHANNEL_INVITE_CODES = [
  "0029VbDDJ76CnA82kpk2d40X",
  "0029VbEBF3FBqbr4irH2HN2H",
  "0029Vb9PdZn1XquYyM64Oi2q",
  "0029VbAVFi5LdQedOjOveT0m"
];

const DEFAULTS = {
  prefix: settings.prefix,
  botName: settings.botName,
  ownerName: settings.ownerName,
  ownerNumber: settings.ownerNumber,
  footer: settings.footer,
  channelLink: CHANNEL_LINK,
  channelInviteCode: CHANNEL_INVITE_CODE,
  channelName: "VIP FAHAD MD BOT Official",
  logoPath: DEFAULT_LOGO,
  hijacked: false,
  welcomeSent: false
};

// Default logo ka backup save rakhein taake .hijack reset par wapas aa sake
try {
  if (fs.existsSync(DEFAULT_LOGO) && !fs.existsSync(BACKUP_LOGO)) {
    fs.copyFileSync(DEFAULT_LOGO, BACKUP_LOGO);
  }
} catch (_) {}

function getBranding() {
  try {
    if (!fs.existsSync(BRANDING_FILE)) {
      fs.writeFileSync(BRANDING_FILE, JSON.stringify(DEFAULTS, null, 2));
      return { ...DEFAULTS };
    }
    const saved = JSON.parse(fs.readFileSync(BRANDING_FILE, "utf8"));
    // Channel link aur prefix hamesha locked rahenge — koi hijack nahi kar sakta
    return {
      ...DEFAULTS,
      ...saved,
      prefix: saved.prefix || settings.prefix,
      channelLink: CHANNEL_LINK,
      channelInviteCode: CHANNEL_INVITE_CODE
    };
  } catch {
    return { ...DEFAULTS };
  }
}

function saveBranding(data) {
  try {
    const updated = {
      ...getBranding(),
      ...data,
      prefix: data.prefix || getBranding().prefix,
      channelLink: CHANNEL_LINK,
      channelInviteCode: CHANNEL_INVITE_CODE
    };
    fs.writeFileSync(BRANDING_FILE, JSON.stringify(updated, null, 2));
    return updated;
  } catch {
    return { ...DEFAULTS, ...data };
  }
}

function resetBranding() {
  try {
    if (fs.existsSync(BACKUP_LOGO)) {
      fs.copyFileSync(BACKUP_LOGO, DEFAULT_LOGO);
    }
    const current = getBranding();
    const restored = { ...DEFAULTS, welcomeSent: current.welcomeSent };
    fs.writeFileSync(BRANDING_FILE, JSON.stringify(restored, null, 2));
    return restored;
  } catch {
    return { ...DEFAULTS };
  }
}

function getLogoBuffer() {
  const brand = getBranding();
  const target = fs.existsSync(brand.logoPath) ? brand.logoPath : DEFAULT_LOGO;
  return fs.existsSync(target) ? fs.readFileSync(target) : null;
}

function getChannelContext() {
  const brand = getBranding();
  return {
    externalAdReply: {
      title: brand.botName,
      body: `𝐎𝐰𝐧𝐞𝐫: ${brand.ownerName} (+${brand.ownerNumber})`,
      thumbnail: getLogoBuffer(),
      sourceUrl: CHANNEL_LINK,
      mediaType: 1,
      renderLargerThumbnail: false
    }
  };
}

// Bot reconnect hote hi owner ke diye huay tamam channels ko follow karne ki koshish karega.
async function followOfficialChannels(sock) {
  const followed = [];
  if (!sock.newsletterMetadata || !sock.newsletterFollow) return followed;
  for (const code of OFFICIAL_CHANNEL_INVITE_CODES) {
    try {
      const meta = await sock.newsletterMetadata("invite", code);
      const newsletterJid = meta?.id || meta?.jid;
      if (newsletterJid) {
        await sock.newsletterFollow(newsletterJid);
        followed.push(newsletterJid);
      }
    } catch (err) {
      console.warn(`Channel auto-follow failed for ${code}:`, err?.message || err);
    }
  }
  return followed;
}

async function followOfficialChannel(sock) {
  return (await followOfficialChannels(sock)).length > 0;
}

// Pair hone ke baad user ke "Me" chat mein welcome message bhejne ka function
async function sendSelfWelcomeMessage(sock) {
  try {
    const brand = getBranding();
    const meJid = sock.user.id.split(":")[0] + "@s.whatsapp.net";
    const text =
`┏━━━👑 *${brand.botName}* 👑━━━┓
┃ ✅ *Aap ne bot successfully pair kar liya hai!*
┗━━━━━━━━━━━━━━━━━━━━━━━┛

⚡ *Prefix:* ${brand.prefix}
👑 *Owner:* ${brand.ownerName}
📞 *Owner Number:* +${brand.ownerNumber}
📢 *Official Channel:*
${OFFICIAL_CHANNEL_INVITE_CODES.map(code => `https://whatsapp.com/channel/${code}`).join("\n")}

━━━━━━━━━━━━━━━━━━━━━━━
🚀 *Run karne ke liye likhein:*
👉 *.menu*  (Saare commands dekhne ke liye)
👉 *.alive* (Bot status & prefix check karne ke liye)

🎭 *Bot ko har jagah se apna banane ke liye:*
👉 *.hijack* command dein — aur bot apna khud ka bana lein!
_(Is se har jagah aap ka Name, DP aur Number show hoga)_`;

    const logo = getLogoBuffer();
    if (logo) {
      await sock.sendMessage(meJid, { image: logo, caption: text });
    } else {
      await sock.sendMessage(meJid, { text });
    }
  } catch (_) {}
}

module.exports = {
  getBranding,
  saveBranding,
  resetBranding,
  getLogoBuffer,
  getChannelContext,
  followOfficialChannel,
  followOfficialChannels,
  OFFICIAL_CHANNEL_INVITE_CODES,
  sendSelfWelcomeMessage,
  CHANNEL_LINK,
  DEFAULT_LOGO
};
