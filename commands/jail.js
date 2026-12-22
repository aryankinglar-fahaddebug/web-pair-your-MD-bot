const fs = require("fs");
const path = require("path");
const settings = require("../settings");
const { getBranding } = require("../lib/branding");

const JAIL_FILE = path.join(__dirname, "../data/jailed.json");

function loadJailed() {
  try {
    if (!fs.existsSync(JAIL_FILE)) fs.writeFileSync(JAIL_FILE, "{}");
    return JSON.parse(fs.readFileSync(JAIL_FILE, "utf8"));
  } catch {
    return {};
  }
}

function saveJailed(data) {
  fs.writeFileSync(JAIL_FILE, JSON.stringify(data, null, 2));
}

function getOwnerNumbers() {
  const number = String(settings.ownerNumber || "").replace(/\D/g, "");
  return number ? [number] : [];
}

function extractTargetJid(msg, args) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo;
  if (ctx?.mentionedJid?.[0]) return ctx.mentionedJid[0];
  if (ctx?.participant) return ctx.participant;
  if (args[0] && /\d{7,15}/.test(args[0])) {
    return args[0].replace(/\D/g, "") + "@s.whatsapp.net";
  }
  return null;
}

function isUserJailed(chatId, senderJid, senderAltJid = "") {
  const db = loadJailed();
  const list = db[chatId] || [];
  if (!list.length) return false;

  const num1 = (senderJid || "").split("@")[0].split(":")[0];
  const num2 = (senderAltJid || "").split("@")[0].split(":")[0];
  return list.some(j => {
    const jNum = j.split("@")[0].split(":")[0];
    return j === senderJid || j === senderAltJid || jNum === num1 || (num2 && jNum === num2);
  });
}

async function jailCommand(sock, chatId, msg, cmd, args, { isGroup, isAdmin, isBotAdmin, isOwner }) {
  if (!isGroup) return sock.sendMessage(chatId, { text: "❌ Ye command sirf Groups mein chalta hai." }, { quoted: msg });
  if (!isAdmin && !isOwner) return sock.sendMessage(chatId, { text: "❌ Sirf Group Admin ya Bot Owner use kar sakta hai." }, { quoted: msg });
  if (!isBotAdmin) return sock.sendMessage(chatId, { text: "❌ Pehle Bot ko Group Admin banayen taake jailed user ke messages delete kar sake!" }, { quoted: msg });

  const brand = getBranding();
  const db = loadJailed();
  if (!db[chatId]) db[chatId] = [];

  if (cmd === "jaillist") {
    if (!db[chatId].length) {
      return sock.sendMessage(chatId, { text: `⛓️ *Jail List Khali Hai!* Koi user jail nahi hai.` }, { quoted: msg });
    }
    const listText = db[chatId].map((j, i) => `${i + 1}. @${j.split("@")[0]}`).join("\n");
    return sock.sendMessage(chatId, {
      text: `⛓️ *JAILED USERS — ${brand.botName}*\n\n${listText}\n\n${brand.footer}`,
      mentions: db[chatId]
    }, { quoted: msg });
  }

  const target = extractTargetJid(msg, args);
  if (!target) {
    return sock.sendMessage(chatId, {
      text: `❌ Kisi user ko *@mention* karein ya us ke message par *reply* kar ke *.${cmd}* likhein.`
    }, { quoted: msg });
  }

  const targetNum = target.split("@")[0].split(":")[0];
  const botNum = (sock.user?.id || "").split("@")[0].split(":")[0];

  if (cmd === "jail") {
    if (getOwnerNumbers().includes(targetNum) || targetNum === botNum) {
      return sock.sendMessage(chatId, { text: "🛡️ Bot ya Owner ko jail nahi kiya ja sakta!" }, { quoted: msg });
    }
    if (isUserJailed(chatId, target)) {
      return sock.sendMessage(chatId, { text: `⛓️ @${targetNum} pehle se jail mein hai!`, mentions: [target] }, { quoted: msg });
    }

    db[chatId].push(target);
    saveJailed(db);

    const ctx = msg.message?.extendedTextMessage?.contextInfo;
    if (ctx?.stanzaId) {
      await sock.sendMessage(chatId, {
        delete: { remoteJid: chatId, fromMe: false, id: ctx.stanzaId, participant: target }
      }).catch(() => {});
    }

    return sock.sendMessage(chatId, {
      text:
        `⛓️ *USER JAILED — ${brand.botName}*\n\n` +
        `👤 *Prisoner:* @${targetNum}\n` +
        `🚫 *Status:* Ab is ke har message ko aate hi auto-delete kar diya jayega!\n\n` +
        `Azaad karne ke liye likhein: *.unjail @${targetNum}*`,
      mentions: [target]
    }, { quoted: msg });
  }

  if (cmd === "unjail") {
    const before = db[chatId].length;
    db[chatId] = db[chatId].filter(j => j.split("@")[0].split(":")[0] !== targetNum && j !== target);
    saveJailed(db);

    if (db[chatId].length === before) {
      return sock.sendMessage(chatId, { text: `ℹ️ @${targetNum} jail mein nahi tha.`, mentions: [target] }, { quoted: msg });
    }

    return sock.sendMessage(chatId, {
      text: `🔓 *USER UNJAILED — ${brand.botName}*\n\n👤 @${targetNum} ko jail se azaad kar diya gaya hai!`,
      mentions: [target]
    }, { quoted: msg });
  }
}

module.exports = { jailCommand, isUserJailed };
