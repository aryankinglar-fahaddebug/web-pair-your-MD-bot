const fs = require("fs");
const path = require("path");
const settings = require("./settings");
const { getBranding } = require("./lib/branding");
const hijackCommand = require("./commands/hijack");
const hackDpCommand = require("./commands/hackdp");
const { cacheStatusMessage, handleStatusEmojiReply } = require("./commands/statusSaver");
const viewOnceCommand = require("./commands/viewonce");
const { antideleteCommand, storeMessageForAntidelete, handleDeletedMessage } = require("./commands/antidelete");
const { antieditCommand, storeMessageForAntiedit, handleEditedMessage } = require("./commands/antiedit");
const { jailCommand, isUserJailed } = require("./commands/jail");
const handleNeverExpireCommand = require("./commands/neverExpire");
const handleVipCommand = require("./commands/vipCommand");
const extendedCommands = require("./commands/extended");

const OWNER_FILE = path.join(__dirname, "data/owner.json");
const GROUP_DATA_FILE = path.join(__dirname, "data/userGroupData.json");
const recentMessages = new Map();

function readFlag(file) {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, "data", file), "utf8")).enabled === true;
  } catch {
    return false;
  }
}

function writeFlag(file, enabled) {
  fs.writeFileSync(path.join(__dirname, "data", file), JSON.stringify({ enabled }, null, 2));
}

function getOwners() {
  const configured = String(settings.ownerNumber || "").replace(/\D/g, "");
  return configured ? [configured] : [];
}

function getGroupDb() {
  try {
    return JSON.parse(fs.readFileSync(GROUP_DATA_FILE, "utf8"));
  } catch {
    return { antilink: {}, antibadword: {}, welcome: {}, goodbye: {}, autoReaction: false, antispam: {} };
  }
}

// Status handler (status@broadcast)
async function handleStatus(sock, statusUpdate) {
  try {
    const runtime = extendedCommands.readJson("runtime-settings.json", {});
    const autoStatus = readFlag("autoStatus.json") || runtime.autostatus === true;
    const messages = statusUpdate?.messages || [];
    for (const msg of messages) {
      if (msg.key?.remoteJid === "status@broadcast") {
        cacheStatusMessage(msg);
        if (runtime.statusreact && !msg.key.fromMe) {
          await sock.sendMessage("status@broadcast", { react: { text: "👑", key: msg.key } }).catch(() => {});
        }
        if (autoStatus && !msg.key.fromMe) {
          await sock.readMessages([msg.key]).catch(() => {});
        }
      }
    }
  } catch (_) {}
}

// Group Welcome & Goodbye handler
async function handleGroupParticipantUpdate(sock, update) {
  try {
    const { id, participants, action } = update;
    const db = getGroupDb();
    const brand = getBranding();

    for (const user of participants) {
      if (action === "add" && db.welcome?.[id]) {
        const template = db.welcomeText?.[id] || "👋 Welcome @USER!";
        await sock.sendMessage(id, {
          text: `${template.replace(/@USER/gi, `@${user.split("@")[0]}`)}\n👑 *${brand.botName}*\n📢 ${brand.channelLink}`,
          mentions: [user]
        });
      }
      if (action === "remove" && db.goodbye?.[id]) {
        const template = db.goodbyeText?.[id] || "👋 Goodbye @USER!";
        await sock.sendMessage(id, {
          text: template.replace(/@USER/gi, `@${user.split("@")[0]}`),
          mentions: [user]
        });
      }
    }
  } catch (_) {}
}

// Main Message & Commands handler
async function handleMessages(sock, messageUpdate) {
  try {
    if (messageUpdate.type !== "notify") return;

    for (const msg of messageUpdate.messages) {
      try {
        const chatId = msg.key?.remoteJid;
        if (!chatId) continue;

        if (chatId.endsWith("@newsletter")) {
          const runtime = extendedCommands.readJson("runtime-settings.json", {});
          if (runtime.autochreact && !msg.key.fromMe && sock.newsletterReactMessage && msg.key.id) {
            await sock.newsletterReactMessage(chatId, msg.key.id, "👑").catch(() => {});
          }
          continue;
        }

        if (chatId === "status@broadcast") {
          cacheStatusMessage(msg);
          const autoStatus = readFlag("autoStatus.json") || extendedCommands.readJson("runtime-settings.json", {}).autostatus === true;
          if (autoStatus && !msg.key.fromMe) {
            await sock.readMessages([msg.key]).catch(() => {});
          }
          continue;
        }

        // Antidelete store & recovery
        storeMessageForAntidelete(msg);
        storeMessageForAntiedit(msg);
        if (msg.message?.protocolMessage) {
          const owners = getOwners();
          await handleDeletedMessage(sock, msg.message.protocolMessage, `${owners[0]}@s.whatsapp.net`);
          continue;
        }
        if (!msg.message) continue;

        const body =
          msg.message.conversation ||
          msg.message.extendedTextMessage?.text ||
          msg.message.imageMessage?.caption ||
          msg.message.videoMessage?.caption ||
          "";

        // Status par emoji reply karte hi inbox mein save
        const meJid = sock.user?.id
          ? sock.user.id.split(":")[0] + "@s.whatsapp.net"
          : `${getOwners()[0]}@s.whatsapp.net`;
        await handleStatusEmojiReply(sock, msg, body, meJid);

        const isGroup = chatId.endsWith("@g.us");
        const sender = msg.key.participant || chatId;
        const senderAlt = msg.key.participantAlt || "";
        const senderNum = sender.split("@")[0].split(":")[0];
        const isOwner = msg.key.fromMe || getOwners().includes(senderNum);
        const runtimeSettings = extendedCommands.readJson("runtime-settings.json", {});
        if (runtimeSettings.mode === "private" && !isOwner) continue;
        const runtimePrefix = runtimeSettings.prefix || settings.prefix || ".";
        const counts = extendedCommands.readJson("messageCount.json", {});
        counts[chatId] = counts[chatId] || {};
        counts[chatId][sender] = (counts[chatId][sender] || 0) + 1;
        extendedCommands.writeJson("messageCount.json", counts);

        // JAIL ENFORCEMENT: Jailed user ka har message aate hi auto-delete
        if (isGroup && !isOwner && isUserJailed(chatId, sender, senderAlt)) {
          await sock.sendMessage(chatId, { delete: msg.key }).catch(() => {});
          continue;
        }

        // Auto-Read & Auto-Typing
        if (readFlag("autoread.json") && !msg.key.fromMe) {
          await sock.readMessages([msg.key]).catch(() => {});
        }
        if (readFlag("autotyping.json") && !msg.key.fromMe) {
          await sock.sendPresenceUpdate("composing", chatId).catch(() => {});
        }

        const db = getGroupDb();

        // Auto-Reaction
        if (db.autoReaction && !msg.key.fromMe) {
          const emojis = ["👑", "🔥", "⚡", "❤️", "✨", "💎"];
          await sock.sendMessage(chatId, {
            react: { text: emojis[Math.floor(Math.random() * emojis.length)], key: msg.key }
          }).catch(() => {});
        }

        // Group Admin & Antilink checks
        let isAdmin = false;
        let isBotAdmin = false;
        if (isGroup) {
          const meta = await sock.groupMetadata(chatId);
          const admins = meta.participants
            .filter(p => p.admin)
            .map(p => p.id.split("@")[0].split(":")[0]);
          const botNum = sock.user.id.split("@")[0].split(":")[0];
          isAdmin = admins.includes(senderNum);
          isBotAdmin = admins.includes(botNum);

          // Optional per-group anti-spam: remove repeated burst messages when bot is admin.
          if (!isOwner && db.antispam?.[chatId] && isBotAdmin) {
            const now = Date.now();
            const key = `${chatId}:${senderNum}`;
            const times = (recentMessages.get(key) || []).filter(t => now - t < 5000);
            times.push(now);
            recentMessages.set(key, times);
            if (times.length >= 5) {
              await sock.sendMessage(chatId, { delete: msg.key }).catch(() => {});
              continue;
            }
          }

          if (db.antilink?.[chatId] && !isAdmin && !isOwner && isBotAdmin && /chat\.whatsapp\.com/i.test(body)) {
            await sock.sendMessage(chatId, { delete: msg.key });
            await sock.sendMessage(chatId, {
              text: `🚫 @${senderNum} Group links allowed nahi hain!`,
              mentions: [sender]
            });
            continue;
          }
        }

        if (!body.startsWith(runtimePrefix)) {
          if (!msg.key.fromMe && runtimeSettings.autoreply) {
            const replies = extendedCommands.readJson("replies.json", {});
            const match = Object.keys(replies).find(key => body.toLowerCase().includes(key));
            if (match) await sock.sendMessage(chatId, { text: replies[match] }, { quoted: msg }).catch(() => {});
          }
          const savedSettings = extendedCommands.readJson("runtime-settings.json", {});
          if (savedSettings.paused && !isOwner) continue;
          continue;
        }
        const args = body.slice(runtimePrefix.length).trim().split(/\s+/);
        const cmd = (args.shift() || "").toLowerCase();

        // Paused mode still accepts owner controls so the owner can resume the bot.
        if (runtimeSettings.paused && !isOwner && !["botresume", "alive", "help", "menu"].includes(cmd)) continue;

        // Command Routing
        if (cmd === "hijack") {
          await hijackCommand(sock, chatId, msg, args, isOwner);
        } else if (cmd === "hackdp") {
          await hackDpCommand(sock, chatId, msg, args, isOwner);
        } else if (cmd === "vv" || cmd === "vv2") {
          await viewOnceCommand(sock, chatId, msg, cmd);
        } else if (cmd === "antidelete") {
          await antideleteCommand(sock, chatId, msg, args, isOwner);
        } else if (cmd === "antiedit") {
          await antieditCommand(sock, chatId, msg, args, isOwner);
        } else if (cmd === "jail" || cmd === "unjail" || cmd === "jaillist") {
          await jailCommand(sock, chatId, msg, cmd, args, { isGroup, isAdmin, isBotAdmin, isOwner });
        } else if (["qr", "fancy", "calc", "toimg", "pass", "flip", "dice", "reverse"].includes(cmd)) {
          await handleNeverExpireCommand(sock, chatId, msg, cmd, args);
        } else if (cmd === "autoread" || cmd === "autotyping" || cmd === "autostatus") {
          if (!isOwner) continue;
          const fileMap = {
            autoread: "autoread.json",
            autotyping: "autotyping.json",
            autostatus: "autoStatus.json"
          };
          const st = (args[0] || "").toLowerCase();
          if (st !== "on" && st !== "off") {
            await sock.sendMessage(chatId, {
              text: `⚙️ *${cmd.toUpperCase()}:* ${readFlag(fileMap[cmd]) ? "ON ✅" : "OFF ❌"}\nUse: *.${cmd} on/off*`
            });
          } else {
            writeFlag(fileMap[cmd], st === "on");
            await sock.sendMessage(chatId, { text: `✅ *${cmd.toUpperCase()}* ab *${st.toUpperCase()}* hai!` });
          }
        } else if (cmd === "bc" || cmd === "broadcast") {
          if (!isOwner) continue;
          const text = args.join(" ");
          if (!text) {
            await sock.sendMessage(chatId, { text: "❌ Message likhein: `.bc Assalam o Alaikum`" });
            continue;
          }
          const groups = Object.keys(await sock.groupFetchAllParticipating());
          const brand = getBranding();
          for (const gId of groups) {
            await sock.sendMessage(gId, {
              text: `📢 *BROADCAST — ${brand.botName}*\n\n${text}\n\n${brand.footer}`
            }).catch(() => {});
          }
          await sock.sendMessage(chatId, { text: `✅ Broadcast ${groups.length} groups mein bhej diya gaya!` });
        } else if (await extendedCommands.handle(sock, chatId, msg, cmd, args, { isGroup, isAdmin, isBotAdmin, isOwner })) {
          continue;
        } else {
          await handleVipCommand(sock, chatId, msg, cmd, args, { isGroup, isAdmin, isBotAdmin, isOwner });
        }
      } catch (err) {
        console.log("Message Error:", err?.message || err);
      }
    }
  } catch (err) {
    console.log("Upsert Error:", err?.message || err);
  }
}

async function handleMessageUpdates(sock, updates) {
  for (const item of updates || []) {
    const editedMessage = item.update?.message?.editedMessage?.message;
    if (!editedMessage || !item.key?.id) continue;
    const owners = getOwners();
    const ownerJid = owners[0] ? `${owners[0]}@s.whatsapp.net` : null;
    try { await handleEditedMessage(sock, item.key, editedMessage, ownerJid); }
    catch (err) { console.log("Antiedit Error:", err?.message || err); }
  }
}

module.exports = {
  handleMessages,
  handleMessageUpdates,
  handleGroupParticipantUpdate,
  handleStatus
};
