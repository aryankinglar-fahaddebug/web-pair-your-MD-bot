const fs = require("fs");
const path = require("path");
const settings = require("../settings");
const branding = require("../lib/branding");
const { categories, allCommands, renderMenu } = require("./commandMenu");

const DATA = path.join(__dirname, "../data");
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
const ensureData = () => fs.mkdirSync(DATA, { recursive: true });
function readJson(name, fallback = {}) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA, name), "utf8")); }
  catch { return fallback; }
}
function writeJson(name, value) {
  ensureData();
  const dest = path.join(DATA, name);
  const temp = `${dest}.${process.pid}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(value, null, 2), { mode: 0o600 });
  fs.renameSync(temp, dest);
}
function reply(sock, chat, msg, text, extra = {}) {
  return sock.sendMessage(chat, { text, ...extra }, { quoted: msg });
}
function cleanJid(jid = "") { return String(jid).replace(/:\d+@/, "@"); }
function getTarget(msg, args = []) {
  const ctx = msg.message?.extendedTextMessage?.contextInfo || {};
  const jid = ctx.mentionedJid?.[0] || ctx.participant || args[0] || "";
  if (String(jid).includes("@")) return cleanJid(jid);
  const num = String(jid).replace(/\D/g, "");
  return num ? `${num}@s.whatsapp.net` : "";
}
function groupDb() {
  return readJson("userGroupData.json", { antilink: {}, antibadword: {}, warnings: {}, welcome: {}, goodbye: {}, autoReaction: false, antispam: {} });
}
function ownerOnly(isOwner) { return Boolean(isOwner); }
function esc(s) { return String(s || "").slice(0, 1200); }

const answers = {
  advice: ["Take one small step today; consistency beats intensity.", "Ask for help early rather than struggling in silence.", "Protect your sleep and your attention.", "Make the next decision the simplest useful one."],
  joke: ["Why did the bot cross the group? To get better signal.", "I told my phone a joke. It laughed, then froze.", "A WhatsApp group is just a meeting that never got scheduled."],
  quote: ["Great things are done by a series of small things brought together. — Van Gogh", "It always seems impossible until it's done. — Nelson Mandela", "The secret of getting ahead is getting started. — Mark Twain"],
  riddle: ["What has keys but cannot open locks? A piano.", "What gets wetter as it dries? A towel.", "What has a face and two hands but no arms or legs? A clock."],
  roast: ["You're not slow; you're just buffering in real life.", "Your Wi-Fi has more connection than your plans.", "You bring everyone so much joy… when you leave the group."],
  pickup: ["Are you a charger? My day gets better when you're around.", "You must be a good notification—seeing you made me smile.", "Is your name Wi-Fi? I feel a connection."],
  compliment: ["You make the group brighter.", "Your energy is genuinely appreciated.", "You have a talent for making people feel welcome."],
  dare: ["Send a voice note saying your favourite movie line.", "Change your status to a song lyric for ten minutes.", "Give someone in the group a sincere compliment."],
  truth: ["What is one thing you are proud of this month?", "Which song do you know by heart?", "What small thing always makes you happy?"],
  mood: ["Today's mood: calm, focused, and a little bit legendary.", "Mood check: premium energy.", "Mood: charging up. Give me a minute."],
  quiz: ["Quick quiz: What is the capital of Japan? Reply: Tokyo.", "Quick quiz: How many sides does a hexagon have? Reply: 6.", "Quick quiz: Which planet is called the Red Planet? Reply: Mars."],
  random: ["✨", "👑", "⚡", "💎", "🎯", "🌙"]
};

async function handle(sock, chatId, msg, cmd, args, ctx = {}) {
  if (!allCommands.includes(cmd)) return false;
  const isGroup = Boolean(ctx.isGroup || chatId.endsWith("@g.us"));
  const isOwner = Boolean(ctx.isOwner || msg.key?.fromMe);
  const isAdmin = Boolean(ctx.isAdmin || isOwner);
  const isBotAdmin = Boolean(ctx.isBotAdmin);
  const groupOnly = async (what = "This command") => {
    if (!isGroup) { await reply(sock, chatId, msg, `❌ ${what} only works in a group.`); return false; }
    return true;
  };
  const adminOnly = async () => {
    if (!isGroup || !isAdmin) { await reply(sock, chatId, msg, "❌ Group admins only."); return false; }
    return true;
  };
  const botAdminOnly = async () => {
    if (!(await adminOnly())) return false;
    if (!isBotAdmin) { await reply(sock, chatId, msg, "❌ Bot ko group admin banayein pehle."); return false; }
    return true;
  };
  const ownerCheck = async () => {
    if (!ownerOnly(isOwner)) { await reply(sock, chatId, msg, "❌ Sirf owner ye command use kar sakta hai."); return false; }
    return true;
  };
  const brand = branding.getBranding();
  const target = getTarget(msg, args);

  if (cmd === "time") {
    const zone = args.join(" ") || "Asia/Karachi";
    if (zone.length > 64) { await reply(sock, chatId, msg, "Usage: .time Asia/Karachi"); return true; }
    try {
      const value = new Intl.DateTimeFormat("en", { timeZone: zone, dateStyle: "full", timeStyle: "long" }).format(new Date());
      await reply(sock, chatId, msg, `🕒 *${zone}*\n${value}`);
    } catch { await reply(sock, chatId, msg, "Unknown timezone. Example: .time Asia/Karachi or .time Europe/London"); }
    return true;
  }
  if (cmd === "count") {
    const body = msg.message?.conversation || msg.message?.extendedTextMessage?.text || msg.message?.imageMessage?.caption || msg.message?.videoMessage?.caption || "";
    const text = body.replace(/^\S+\s*/, "").trim() || args.join(" ");
    if (!text) { await reply(sock, chatId, msg, "Usage: .count write some text here"); return true; }
    const chars = Array.from(text).length;
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    const lines = text.split(/\r?\n/).length;
    await reply(sock, chatId, msg, `📊 *Text stats*\nWords: ${words}\nCharacters: ${chars}\nCharacters (no spaces): ${Array.from(text.replace(/\s/g, "")).length}\nLines: ${lines}`);
    return true;
  }
  if (cmd === "base64") {
    const action = (args[0] || "").toLowerCase();
    const value = args.slice(1).join(" ");
    if (!(["encode", "decode"].includes(action)) || !value) { await reply(sock, chatId, msg, "Usage: .base64 encode your text  |  .base64 decode SGVsbG8="); return true; }
    if (value.length > 1500) { await reply(sock, chatId, msg, "❌ Text is too long (maximum 1500 characters)."); return true; }
    if (action === "encode") {
      await reply(sock, chatId, msg, `🔐 *Base64 encoded*\n\`${Buffer.from(value, "utf8").toString("base64")}\``);
      return true;
    }
    const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(normalized) || normalized.length % 4 === 1) {
      await reply(sock, chatId, msg, "❌ Invalid Base64 text."); return true;
    }
    const bytes = Buffer.from(normalized, "base64");
    if (bytes.toString("base64").replace(/=+$/, "") !== normalized.replace(/=+$/, "")) {
      await reply(sock, chatId, msg, "❌ Invalid Base64 text."); return true;
    }
    await reply(sock, chatId, msg, `🔓 *Decoded text*\n${bytes.toString("utf8")}`);
    return true;
  }
  if (cmd === "roll") {
    const notation = args[0] || "1d6";
    const match = notation.match(/^(\d{0,2})d(\d{1,4})$/i);
    const count = match ? Number(match[1] || 1) : 0;
    const sides = match ? Number(match[2]) : 0;
    if (!match || count < 1 || count > 20 || sides < 2 || sides > 1000) {
      await reply(sock, chatId, msg, "Usage: .roll 2d6 (1–20 dice, 2–1000 sides)"); return true;
    }
    const rolls = Array.from({ length: count }, () => 1 + Math.floor(Math.random() * sides));
    await reply(sock, chatId, msg, `🎲 *${count}d${sides}*\nRolls: ${rolls.join(" + ")}\nTotal: *${rolls.reduce((sum, value) => sum + value, 0)}*`);
    return true;
  }

  // Menu, bot status, identity and simple configuration.
  if (["menu", "help"].includes(cmd)) { const prefix = readJson("runtime-settings.json", {}).prefix || settings.prefix; await reply(sock, chatId, msg, renderMenu(prefix), { contextInfo: branding.getChannelContext() }); return true; }
  if (["alive", "botinfo", "ping", "speed", "uptime", "runtime", "bothealth"].includes(cmd)) {
    const sec = Math.floor(process.uptime());
    const uptime = `${Math.floor(sec / 86400)}d ${Math.floor(sec % 86400 / 3600)}h ${Math.floor(sec % 3600 / 60)}m ${sec % 60}s`;
    const memory = process.memoryUsage();
    const text = cmd === "bothealth" ? `✅ ${settings.botName}\nUptime: ${uptime}\nMemory: ${Math.round(memory.rss / 1048576)} MB\nNode: ${process.version}\nPowered by Fahad` : `👑 *${settings.botName}*\n🟢 Online\n⏱️ Uptime: ${uptime}\n⚡ Reply latency: ${Date.now() - (msg.messageTimestamp ? Number(msg.messageTimestamp) * 1000 : Date.now())} ms\n📌 Prefix: ${settings.prefix}\n👑 Owner: ${brand.ownerName}\nPowered by Fahad`;
    await reply(sock, chatId, msg, text); return true;
  }
  if (["owner", "ownername", "ownernumber"].includes(cmd)) {
    const ownerNum = settings.ownerNumber || brand.ownerNumber || "";
    await reply(sock, chatId, msg, `👑 Owner: ${brand.ownerName || settings.botOwner}\n📞 Number: ${ownerNum ? `+${ownerNum}` : "not configured"}\n🤖 ${brand.botName}\nPowered by Fahad`); return true;
  }
  if (["botname", "prefix", "settings"].includes(cmd)) {
    const saved = readJson("runtime-settings.json", {});
    await reply(sock, chatId, msg, `⚙️ *${settings.botName} settings*\nPrefix: ${settings.prefix}\nMode: ${saved.mode || "public"}\nOwner: ${brand.ownerName}\nAuto-reply: ${saved.autoreply ? "ON" : "OFF"}\nAuto-react: ${readJson("userGroupData.json", {}).autoReaction ? "ON" : "OFF"}`); return true;
  }
  if (["setprefix", "setbotname", "setownername", "setmenupic", "setstatus", "ownername"].includes(cmd) && args.length && !["ownername"].includes(cmd)) {
    if (!(await ownerCheck())) return true;
    if (cmd === "setprefix") {
      const p = args[0]; if (!p || p.length > 3 || /\s/.test(p)) { await reply(sock, chatId, msg, "Prefix 1–3 characters hona chahiye."); return true; }
      settings.prefix = p; writeJson("runtime-settings.json", { ...readJson("runtime-settings.json", {}), prefix: p });
      branding.saveBranding({ prefix: p }); await reply(sock, chatId, msg, `✅ Prefix set to ${p}`); return true;
    }
    if (cmd === "setbotname") {
      const name = args.join(" ").slice(0, 50); branding.saveBranding({ botName: name }); settings.botName = name;
      if (sock.updateProfileName) await sock.updateProfileName(name).catch(() => {});
      await reply(sock, chatId, msg, `✅ Bot name set: ${name}`); return true;
    }
    if (cmd === "setownername") { const name = args.join(" ").slice(0, 50); branding.saveBranding({ ownerName: name }); await reply(sock, chatId, msg, `✅ Owner name set: ${name}`); return true; }
    if (cmd === "setstatus") { const status = args.join(" ").slice(0, 120); if (!sock.updateProfileStatus) { await reply(sock, chatId, msg, "WhatsApp profile status update is unavailable in this Baileys build."); return true; } await sock.updateProfileStatus(status); await reply(sock, chatId, msg, "✅ WhatsApp profile status updated."); return true; }
    if (cmd === "setmenupic") {
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const image = msg.message?.imageMessage || quoted?.imageMessage;
      if (!image) { await reply(sock, chatId, msg, "Reply to an image with .setmenupic"); return true; }
      const { downloadContentFromMessage } = require("@itsliaaa/baileys");
      const stream = await downloadContentFromMessage(image, "image"); let buf = Buffer.alloc(0); for await (const c of stream) buf = Buffer.concat([buf, c]);
      const logoPath = path.join(DATA, "menu-logo.jpg"); ensureData(); fs.writeFileSync(logoPath, buf, { mode: 0o600 }); branding.saveBranding({ logoPath }); await reply(sock, chatId, msg, "✅ Menu picture updated."); return true;
    }
  }
  if (["private", "public"].includes(cmd)) {
    if (!(await ownerCheck())) return true;
    const s = readJson("runtime-settings.json", {}); s.mode = cmd; writeJson("runtime-settings.json", s); settings.commandMode = cmd;
    await reply(sock, chatId, msg, `✅ Bot is now ${cmd}.`); return true;
  }
  if (["autoread", "autotyping", "autostatus", "antistatus", "statusseen", "statusreact", "autoreact", "autochreact", "autoreply", "anticall", "protectmsg", "autobio"].includes(cmd)) {
    if (!(await ownerCheck())) return true;
    const s = readJson("runtime-settings.json", {}); const key = cmd === "antistatus" || cmd === "statusseen" ? "autostatus" : cmd;
    if (cmd === "autoreact") { const db = groupDb(); db.autoReaction = (args[0] || "").toLowerCase() === "on" ? true : (args[0] || "").toLowerCase() === "off" ? false : !db.autoReaction; writeJson("userGroupData.json", db); await reply(sock, chatId, msg, `✅ Auto-react ${db.autoReaction ? "ON" : "OFF"}`); return true; }
    if (cmd === "autochreact") { s.autochreact = (args[0] || "").toLowerCase() === "on" ? true : (args[0] || "").toLowerCase() === "off" ? false : !s.autochreact; writeJson("runtime-settings.json", s); await reply(sock, chatId, msg, `✅ Auto channel reaction ${s.autochreact ? "ON" : "OFF"}`); return true; }
    if (cmd === "statusreact") { s.statusreact = (args[0] || "").toLowerCase() === "on" ? true : (args[0] || "").toLowerCase() === "off" ? false : !s.statusreact; writeJson("runtime-settings.json", s); await reply(sock, chatId, msg, `✅ Status auto-reaction ${s.statusreact ? "ON" : "OFF"}`); return true; }
    if (cmd === "anticall") { s.anticall = (args[0] || "").toLowerCase() === "on"; writeJson("runtime-settings.json", s); await reply(sock, chatId, msg, `✅ Anticall ${s.anticall ? "ON" : "OFF"}. Incoming call blocking requires call-event hooks in your Baileys fork.`); return true; }
    if (cmd === "autobio") { s.autobio = (args[0] || "").toLowerCase() === "on"; writeJson("runtime-settings.json", s); await reply(sock, chatId, msg, `✅ Autobio ${s.autobio ? "ON" : "OFF"}.`); return true; }
    if (cmd === "protectmsg") { s.protectmsg = (args[0] || "").toLowerCase() === "on"; writeJson("runtime-settings.json", s); await reply(sock, chatId, msg, `✅ Message protection ${s.protectmsg ? "ON" : "OFF"}.`); return true; }
    const v = (args[0] || "").toLowerCase();
    if (!["on", "off"].includes(v)) { await reply(sock, chatId, msg, `Use ${settings.prefix}${cmd} on/off`); return true; }
    s[key] = v === "on"; writeJson("runtime-settings.json", s); await reply(sock, chatId, msg, `✅ ${cmd} ${v.toUpperCase()}`); return true;
  }

  // Group controls.
  const groupMgmt = new Set(["admins", "tagadmins", "antilink", "antispam", "delete", "demote", "goodbye", "groupinfo", "grouplink", "invite", "kick", "link", "lock", "mute", "online", "poll", "promote", "resetwarn", "revoke", "setgdesc", "setgname", "setgoodbye", "setwelcome", "unlock", "unmute", "unwarn", "warn", "warns", "welcome"]);
  if (groupMgmt.has(cmd)) {
    if (["delete", "online"].includes(cmd) && !isGroup) {
      if (cmd === "delete") { const q = msg.message?.extendedTextMessage?.contextInfo; if (q?.stanzaId) await sock.sendMessage(chatId, { delete: { remoteJid: chatId, fromMe: false, id: q.stanzaId, participant: q.participant } }); else await reply(sock, chatId, msg, "Reply to a message with .delete"); return true; }
      await reply(sock, chatId, msg, `🟢 ${settings.botName} is online.`); return true;
    }
    if (!(await groupOnly())) return true;
    if (["admins", "tagadmins"].includes(cmd)) { const meta = await sock.groupMetadata(chatId); const admins = meta.participants.filter(p => p.admin).map(p => p.id); await reply(sock, chatId, msg, admins.length ? `👮 Group admins (${admins.length}):\n${admins.map(j => `• @${j.split("@")[0]}`).join("\n")}` : "No admins found.", { mentions: admins }); return true; }
    if (["grouplink", "invite", "link"].includes(cmd)) { if (!isBotAdmin) { await reply(sock, chatId, msg, "❌ Bot ko admin banayein."); return true; } const code = await sock.groupInviteCode(chatId); await reply(sock, chatId, msg, `🔗 https://chat.whatsapp.com/${code}`); return true; }
    if (cmd === "groupinfo") { const groupInfo = require("./groupinfo"); await groupInfo(sock, chatId, msg); return true; }
    if (cmd === "online") { await reply(sock, chatId, msg, `🟢 Bot online hai. Uptime: ${Math.floor(process.uptime())} sec.`); return true; }
    if (cmd === "poll") { const parts = args.join(" ").split("|").map(x => x.trim()).filter(Boolean); if (parts.length < 3) { await reply(sock, chatId, msg, "Format: .poll question | option 1 | option 2"); return true; } await sock.sendMessage(chatId, { poll: { name: parts[0], values: parts.slice(1, 13), selectableCount: 1 } }, { quoted: msg }); return true; }
    if (["setwelcome", "setgoodbye"].includes(cmd)) { if (!(await adminOnly())) return true; const db = groupDb(); const type = cmd === "setwelcome" ? "welcomeText" : "goodbyeText"; const text = args.join(" ").slice(0, 500); if (!text) { await reply(sock, chatId, msg, `Usage: .${cmd} Your message (use @user)`); return true; } db[type] = db[type] || {}; db[type][chatId] = text; writeJson("userGroupData.json", db); await reply(sock, chatId, msg, `✅ ${cmd} message saved.`); return true; }
    if (["welcome", "goodbye"].includes(cmd)) { if (!(await adminOnly())) return true; const v = (args[0] || "").toLowerCase(); const db = groupDb(); db[cmd] = db[cmd] || {}; if (!["on", "off"].includes(v)) { await reply(sock, chatId, msg, `Use .${cmd} on/off`); return true; } db[cmd][chatId] = v === "on"; writeJson("userGroupData.json", db); await reply(sock, chatId, msg, `✅ ${cmd} ${v.toUpperCase()}`); return true; }
    if (["antilink", "antispam"].includes(cmd)) { if (!(await adminOnly())) return true; const v = (args[0] || "").toLowerCase(); if (!["on", "off"].includes(v)) { await reply(sock, chatId, msg, `Use .${cmd} on/off`); return true; } const db = groupDb(); db[cmd] = db[cmd] || {}; db[cmd][chatId] = v === "on"; writeJson("userGroupData.json", db); await reply(sock, chatId, msg, `✅ ${cmd} ${v.toUpperCase()}`); return true; }
    if (["lock", "mute", "unlock", "unmute"].includes(cmd)) { if (!(await botAdminOnly())) return true; const close = ["lock", "mute"].includes(cmd); await sock.groupSettingUpdate(chatId, close ? "announcement" : "not_announcement"); await reply(sock, chatId, msg, close ? "🔒 Group locked." : "🔓 Group unlocked."); return true; }
    if (["setgname", "setgdesc"].includes(cmd)) { if (!(await botAdminOnly())) return true; const value = args.join(" ").trim(); if (!value) { await reply(sock, chatId, msg, `Provide new ${cmd === "setgname" ? "group name" : "description"}.`); return true; } if (cmd === "setgname") await sock.groupUpdateSubject(chatId, value); else await sock.groupUpdateDescription(chatId, value); await reply(sock, chatId, msg, "✅ Group details updated."); return true; }
    if (["kick", "promote", "demote"].includes(cmd)) { if (!(await botAdminOnly())) return true; if (!isAdmin) { await reply(sock, chatId, msg, "❌ Group admin required."); return true; } if (!target) { await reply(sock, chatId, msg, `Tag/reply to a member: .${cmd} @user`); return true; } const action = cmd === "kick" ? "remove" : cmd; await sock.groupParticipantsUpdate(chatId, [target], action); await reply(sock, chatId, msg, `✅ ${cmd} completed.`); return true; }
    if (["warn", "resetwarn", "unwarn", "warns"].includes(cmd)) { if (!(await adminOnly())) return true; const db = groupDb(); db.warnings = db.warnings || {}; const key = `${chatId}_${target}`; if (cmd === "warns") { await reply(sock, chatId, msg, target ? `⚠️ Warnings for @${target.split("@")[0]}: ${db.warnings[key] || 0}` : "Reply/tag a user to check warnings.", target ? { mentions: [target] } : {}); return true; } if (!target) { await reply(sock, chatId, msg, `Tag/reply to a user: .${cmd} @user`); return true; } if (["resetwarn", "unwarn"].includes(cmd)) { db.warnings[key] = 0; writeJson("userGroupData.json", db); await reply(sock, chatId, msg, `✅ Warnings reset for @${target.split("@")[0]}.`, { mentions: [target] }); return true; } if (!isBotAdmin) { await reply(sock, chatId, msg, "❌ Bot ko admin banayein taa ke 3 warnings par kick kar sake."); return true; } db.warnings[key] = (db.warnings[key] || 0) + 1; const count = db.warnings[key]; if (count >= 3) { await sock.groupParticipantsUpdate(chatId, [target], "remove"); db.warnings[key] = 0; } writeJson("userGroupData.json", db); await reply(sock, chatId, msg, count >= 3 ? `🚫 @${target.split("@")[0]} ko 3 warnings par remove kiya gaya.` : `⚠️ @${target.split("@")[0]} warning ${count}/3`, { mentions: [target] }); return true; }
    if (cmd === "revoke") { if (!(await botAdminOnly())) return true; await sock.groupRevokeInvite(chatId); await reply(sock, chatId, msg, "✅ Group invite link reset."); return true; }
  }

  // Lightweight social/game commands.
  const fun = new Set(categories["🎉 FUN"]);
  if (fun.has(cmd)) {
    if (cmd === "dice") { await reply(sock, chatId, msg, `🎲 You rolled ${1 + Math.floor(Math.random() * 6)}.`); return true; }
    if (cmd === "coinflip") { await reply(sock, chatId, msg, `🪙 ${pick(["Heads", "Tails"])}!`); return true; }
    if (cmd === "choose") { const opts = args.join(" ").split(/[|,]/).map(x => x.trim()).filter(Boolean); await reply(sock, chatId, msg, opts.length > 1 ? `🎯 I choose: ${pick(opts)}` : "Usage: .choose option A | option B"); return true; }
    if (cmd === "age") { const date = new Date(args[0]); if (!args[0] || Number.isNaN(date.getTime())) { await reply(sock, chatId, msg, "Usage: .age YYYY-MM-DD"); return true; } let age = new Date().getFullYear() - date.getFullYear(); const now = new Date(); if (now < new Date(now.getFullYear(), date.getMonth(), date.getDate())) age--; await reply(sock, chatId, msg, age >= 0 && age < 130 ? `🎂 Age: ${age}` : "Please enter a valid birth date."); return true; }
    if (cmd === "games") { await reply(sock, chatId, msg, "🎮 Games: .8ball, .coinflip, .dice, .choose, .quiz, .riddle, .tictactoe, .ludo"); return true; }
    if (cmd === "8ball") { await reply(sock, chatId, msg, `🎱 ${pick(["Yes.", "No.", "Maybe.", "Ask again later.", "Definitely!", "The signs point to yes."])}`); return true; }
    if (cmd === "cat" || cmd === "dog") { const url = cmd === "cat" ? "https://cataas.com/cat" : "https://random.dog/woof.jpg"; await sock.sendMessage(chatId, { image: { url }, caption: `🐾 Random ${cmd} • Powered by Fahad` }, { quoted: msg }); return true; }
    if (["couple", "crush", "king", "queen", "love", "lovemeter", "ship", "rate", "rank", "character"].includes(cmd)) {
      const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
      const roster = isGroup ? (await sock.groupMetadata(chatId)).participants.map(p => p.id) : [cleanJid(msg.key.participant || chatId)];
      const person = mentioned[0] || target || cleanJid(msg.key.participant || chatId);
      if (["couple", "crush", "king", "queen"].includes(cmd) && !mentioned.length && isGroup) {
        const candidates = roster.filter(x => cleanJid(x) !== cleanJid(msg.key.participant || chatId));
        const chosen = pick(candidates.length ? candidates : roster); await reply(sock, chatId, msg, `👑 ${cmd.toUpperCase()}: @${chosen.split("@")[0]}`, { mentions: [chosen] }); return true;
      }
      if (["love", "lovemeter", "ship", "rate"].includes(cmd)) { const pct = Math.floor(Math.random() * 101); await reply(sock, chatId, msg, `💞 @${person.split("@")[0]}: ${pct}% ${pick(["✨", "💎", "❤️", "👑"])}`, { mentions: [person] }); return true; }
      if (cmd === "rank") { const counts = readJson("messageCount.json", {}); await reply(sock, chatId, msg, `🏆 Rank score: ${counts[chatId]?.[person] || counts[chatId]?.[person.split("@")[0]] || 0} messages`, { mentions: [person] }); return true; }
      if (cmd === "rate") { await reply(sock, chatId, msg, `⭐ @${person.split("@")[0]} gets ${Math.floor(Math.random() * 11)}/10 today.`, { mentions: [person] }); return true; }
      if (cmd === "character") { await reply(sock, chatId, msg, `🎭 @${person.split("@")[0]} is ${pick(["the hero", "the strategist", "the comic relief", "the mysterious one", "the team leader"])} today.`, { mentions: [person] }); return true; }
    }
    if (cmd === "ludo") { await reply(sock, chatId, msg, args[0] === "roll" ? `🎲 Ludo roll: ${1 + Math.floor(Math.random() * 6)}. Use .ludo roll again to play casually.` : "🎲 Mini Ludo dice: use .ludo roll. For full board play, use a dedicated multiplayer game."); return true; }
    if (cmd === "tictactoe") { const board = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣"]; await reply(sock, chatId, msg, `⭕ Tic-tac-toe board (game invite):\n${board.slice(0,3).join(" ")}\n${board.slice(3,6).join(" ")}\n${board.slice(6).join(" ")}\nUse a dedicated game lobby to track moves.`, { mentions: msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [] }); return true; }
    if (cmd === "emoji") { await reply(sock, chatId, msg, `${pick(["😀", "😂", "🥰", "😎", "🤔", "🔥", "👑", "💎", "🎉", "⚡"])}`); return true; }
    if (cmd === "meme") { await reply(sock, chatId, msg, "😂 Meme time! Add a caption after .meme for a shareable joke: " + (args.join(" ") || pick(["Me: just five more minutes. Also me: sunrise.", "When the bot finally replies after npm install.", "Group admin seeing .tagall for the 20th time."]))); return true; }
    if (cmd === "trivia" || cmd === "quiz") { await reply(sock, chatId, msg, pick(answers.quiz)); return true; }
    if (cmd === "truth") { await reply(sock, chatId, msg, pick(answers.truth)); return true; }
    if (cmd === "shayari") { const m = require("./shayari"); await m.shayariCommand(sock, chatId, msg, args); return true; }
    if (cmd === "compliment") { await reply(sock, chatId, msg, pick(answers.compliment)); return true; }
    if (cmd === "dare") { await reply(sock, chatId, msg, pick(answers.dare)); return true; }
    if (cmd === "advice" || cmd === "joke" || cmd === "quote" || cmd === "riddle" || cmd === "roast" || cmd === "pickup" || cmd === "mood" || cmd === "random") { await reply(sock, chatId, msg, pick(answers[cmd])); return true; }
    if (cmd === "hug" || cmd === "kiss" || cmd === "slap") { const person = target || cleanJid(msg.key.participant || chatId); const verb = { hug: "hugs", kiss: "sends a kiss to", slap: "playfully slaps" }[cmd]; await reply(sock, chatId, msg, `💫 @${person.split("@")[0]} ${verb}!`, { mentions: [person] }); return true; }
    return true;
  }

  // Channel commands use Baileys newsletter operations. No session credentials are exposed.
  const channelCmds = new Set(categories["📢 CHANNEL"]);
  if (channelCmds.has(cmd)) {
    const file = "channels.json"; const saved = readJson(file, { autoFollow: [], known: [] });
    const resolveChannel = async (input) => {
      if (!input) return null;
      if (input.includes("@newsletter")) return input;
      const code = input.match(/(?:whatsapp\.com\/channel\/)?([A-Za-z0-9_-]{18,})/)?.[1];
      if (!code || !sock.newsletterMetadata) return null;
      const meta = await sock.newsletterMetadata("invite", code);
      return meta?.id || meta?.jid || null;
    };
    if (cmd === "afclist") { await reply(sock, chatId, msg, `📢 Auto-follow list (${saved.autoFollow.length}):\n${saved.autoFollow.join("\n") || "(empty)"}`); return true; }
    if (["afc", "delafc"].includes(cmd)) {
      if (!(await ownerCheck())) return true;
      const jid = await resolveChannel(args[0]); if (!jid) { await reply(sock, chatId, msg, `Usage: .${cmd} https://whatsapp.com/channel/INVITECODE`); return true; }
      saved.autoFollow = saved.autoFollow || [];
      if (cmd === "afc") { if (!saved.autoFollow.includes(jid)) saved.autoFollow.push(jid); if (sock.newsletterFollow) await sock.newsletterFollow(jid); }
      else { saved.autoFollow = saved.autoFollow.filter(x => x !== jid); if (sock.newsletterUnfollow) await sock.newsletterUnfollow(jid); }
      saved.known = [...new Set([...(saved.known || []), jid])]; writeJson(file, saved); await reply(sock, chatId, msg, `✅ ${cmd === "afc" ? "Auto-follow added" : "Removed from auto-follow"}: ${jid}`); return true;
    }
    if (["channels", "cc", "channelid", "chstatus"].includes(cmd)) {
      const jid = await resolveChannel(args[0]) || args[0];
      if (cmd === "channels" && !args[0]) { await reply(sock, chatId, msg, `📢 Known channels:\n${[...new Set([...(saved.known || []), ...(saved.autoFollow || [])])].join("\n") || "No saved channels. Use .chfollow <invite link>"}`); return true; }
      if (!jid) { await reply(sock, chatId, msg, `Usage: .${cmd} <channel invite link or newsletter JID>`); return true; }
      if (cmd === "channelid") { await reply(sock, chatId, msg, `🆔 Channel JID: ${jid}`); return true; }
      if (!sock.newsletterMetadata) { await reply(sock, chatId, msg, "This Baileys build does not expose channel metadata."); return true; }
      const meta = await sock.newsletterMetadata("jid", jid).catch(() => null);
      if (!meta) { await reply(sock, chatId, msg, `Channel: ${jid}\nMetadata is unavailable.`); return true; }
      saved.known = [...new Set([...(saved.known || []), jid])]; writeJson(file, saved);
      await reply(sock, chatId, msg, `📢 ${meta.name || meta.title || "Channel"}\n🆔 ${meta.id || jid}\n👥 Followers: ${meta.subscribers ?? "unknown"}`); return true;
    }
    if (["chfollow", "chunfollow"].includes(cmd)) {
      const jid = await resolveChannel(args[0]); if (!jid) { await reply(sock, chatId, msg, `Usage: .${cmd} <channel invite link>`); return true; }
      const method = cmd === "chfollow" ? sock.newsletterFollow : sock.newsletterUnfollow;
      if (!method) { await reply(sock, chatId, msg, "This Baileys version lacks the channel follow operation."); return true; }
      await method.call(sock, jid); saved.known = [...new Set([...(saved.known || []), jid])]; writeJson(file, saved); await reply(sock, chatId, msg, `✅ ${cmd === "chfollow" ? "Followed" : "Unfollowed"} ${jid}`); return true;
    }
    if (["chreact", "chunreact", "chreactall"].includes(cmd)) {
      const jid = await resolveChannel(args[0]); const messageId = args[1]; const emoji = cmd === "chunreact" ? "" : (args[2] || "❤️");
      if (!sock.newsletterReactMessage) { await reply(sock, chatId, msg, "This Baileys build does not expose channel reactions."); return true; }
      if (cmd === "chreactall") {
        if (!(await ownerCheck())) return true;
        if (!jid) { await reply(sock, chatId, msg, "Usage: .chreactall <channel link/JID> [emoji]"); return true; }
        if (!sock.newsletterFetchMessages) { await reply(sock, chatId, msg, "This Baileys build cannot fetch channel posts."); return true; }
        const messages = await sock.newsletterFetchMessages("jid", jid, 50, 0, 0);
        let count = 0;
        for (const item of (Array.isArray(messages) ? messages : [])) {
          const id = item.key?.server_id || item.key?.id;
          if (id) { try { await sock.newsletterReactMessage(jid, id, args[1] || "❤️"); count++; } catch {} }
        }
        await reply(sock, chatId, msg, `✅ Reacted to ${count} recent channel posts.`); return true;
      }
      if (!jid || !messageId) { await reply(sock, chatId, msg, `Usage: .${cmd} <channel link/JID> <message-id> [emoji]`); return true; }
      await sock.newsletterReactMessage(jid, messageId, emoji); await reply(sock, chatId, msg, `✅ Channel reaction ${emoji ? "sent" : "removed"}.`); return true;
    }
    if (["cforward", "chvote", "pollvote", "vote1", "vote2", "vote3", "vote4"].includes(cmd)) {
      const jid = await resolveChannel(args[0]);
      if (cmd === "cforward") { const q = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage; if (!jid || !q) { await reply(sock, chatId, msg, "Reply to a message and use .cforward <channel invite link>."); return true; } await sock.sendMessage(jid, { forward: { key: msg.message.extendedTextMessage.contextInfo.stanzaId ? { remoteJid: chatId, id: msg.message.extendedTextMessage.contextInfo.stanzaId } : msg.key, message: q } }); await reply(sock, chatId, msg, "✅ Forward request sent."); return true; }
      if (!jid || !args[1]) { await reply(sock, chatId, msg, `Usage: .${cmd} <channel link/JID> <poll-message-id>`); return true; }
      const voteNumber = cmd.startsWith("vote") ? cmd.slice(-1) : (args[2] || "1");
      const react = sock.newsletterReactMessage;
      if (!react) { await reply(sock, chatId, msg, "Channel poll voting is not exposed by this Baileys version; command is recognized but no vote was sent."); return true; }
      await reply(sock, chatId, msg, "This library exposes channel reactions but not a confirmed channel-poll vote API. No vote was sent."); return true;
    }
    if (["autochreact"].includes(cmd)) return true;
    return true;
  }

  // Owner and premium utilities.
  if (["addprem", "prem1", "prem2", "prem3", "saveprem", "sprem", "premium"].includes(cmd)) {
    const list = readJson("premium.json", []);
    if (["premium", "sprem"].includes(cmd)) { if (cmd === "sprem" && !(await ownerCheck())) return true; await reply(sock, chatId, msg, `💎 Premium users (${list.length}):\n${list.map(x => `• ${typeof x === "string" ? x : x.number}`).join("\n") || "None"}`); return true; }
    if (!(await ownerCheck())) return true;
    const number = target ? target.split("@")[0] : (args[0] || "").replace(/\D/g, ""); if (!number) { await reply(sock, chatId, msg, `Usage: .${cmd} 923xxxxxxxxx or tag a user`); return true; }
    const days = cmd === "prem1" ? 30 : cmd === "prem2" ? 90 : cmd === "prem3" ? 36500 : 30;
    const filtered = list.filter(x => (typeof x === "string" ? x : x.number) !== number);
    filtered.push({ number, expiresAt: new Date(Date.now() + days * 86400000).toISOString(), tier: cmd === "prem1" ? "VIP-1" : cmd === "prem2" ? "VIP-2" : cmd === "prem3" ? "VIP-3" : "VIP" });
    writeJson("premium.json", filtered); await reply(sock, chatId, msg, `✅ +${number} added as premium for ${days} days.`); return true;
  }
  if (["botpause", "botresume", "botnotice", "botstats", "addreply", "delreply", "listreply", "report", "savecontact", "botname", "setownername", "ownernumber"].includes(cmd) && ["botpause", "botresume", "botnotice", "botstats", "addreply", "delreply", "listreply", "report", "savecontact"].includes(cmd)) {
    if (cmd === "report") { const text = args.join(" ").slice(0, 1000); const owner = settings.ownerNumber; if (!owner || !text) { await reply(sock, chatId, msg, "Set OWNER_NUMBER and provide a report message."); return true; } await sock.sendMessage(`${owner}@s.whatsapp.net`, { text: `📩 User report from ${msg.key.participant || chatId}:\n${text}` }); await reply(sock, chatId, msg, "✅ Report sent to bot owner."); return true; }
    if (!(await ownerCheck())) return true;
    const s = readJson("runtime-settings.json", {});
    if (cmd === "botpause" || cmd === "botresume") { s.paused = cmd === "botpause"; writeJson("runtime-settings.json", s); await reply(sock, chatId, msg, s.paused ? "⏸️ Bot command handling paused (owner commands remain active)." : "▶️ Bot resumed."); return true; }
    if (cmd === "botstats") { const counts = readJson("messageCount.json", {}); await reply(sock, chatId, msg, `📊 Tracked sender records: ${Object.keys(counts).length}\nUptime: ${Math.floor(process.uptime())} seconds\nMemory: ${Math.round(process.memoryUsage().rss / 1048576)} MB`); return true; }
    if (cmd === "botnotice") { const text = args.join(" "); if (!text) { await reply(sock, chatId, msg, "Usage: .botnotice message"); return true; } const groups = Object.keys(await sock.groupFetchAllParticipating()); let sent = 0; for (const id of groups) { try { await sock.sendMessage(id, { text: `📢 ${text}\n\nPowered by Fahad` }); sent++; } catch {} } await reply(sock, chatId, msg, `✅ Notice sent to ${sent}/${groups.length} groups.`); return true; }
    if (cmd === "addreply") { const [key, ...rest] = args; const val = rest.join(" "); if (!key || !val) { await reply(sock, chatId, msg, "Usage: .addreply keyword | response"); return true; } const db = readJson("replies.json", {}); db[key.toLowerCase()] = val; writeJson("replies.json", db); await reply(sock, chatId, msg, `✅ Auto-reply saved for “${key}”.`); return true; }
    if (cmd === "delreply") { const key = args.join(" ").toLowerCase(); const db = readJson("replies.json", {}); delete db[key]; writeJson("replies.json", db); await reply(sock, chatId, msg, `✅ Auto-reply removed for “${key}”.`); return true; }
    if (cmd === "listreply") { const db = readJson("replies.json", {}); await reply(sock, chatId, msg, `📋 Auto-reply keywords:\n${Object.keys(db).join("\n") || "None"}`); return true; }
    if (cmd === "savecontact") { const num = settings.ownerNumber; if (!num) { await reply(sock, chatId, msg, "Set OWNER_NUMBER first."); return true; } const ownerName = branding.getBranding().ownerName || "Fahad"; const vcard = `BEGIN:VCARD\nVERSION:3.0\nFN:${ownerName}\nTEL;type=CELL;type=VOICE;waid=${num}:+${num}\nEND:VCARD`; await sock.sendMessage(chatId, { contacts: { displayName: ownerName, contacts: [{ vcard }] } }, { quoted: msg }); return true; }
  }
  if (cmd === "userinfo") { const jid = target || cleanJid(msg.key.participant || chatId); await reply(sock, chatId, msg, `👤 User: @${jid.split("@")[0]}\nJID: ${jid}`, { mentions: [jid] }); return true; }
  if (cmd === "block" || cmd === "unblock") { if (!(await ownerCheck())) return true; if (!target) { await reply(sock, chatId, msg, `Usage: .${cmd} @user or number`); return true; } await sock.updateBlockStatus(target, cmd === "block" ? "block" : "unblock"); await reply(sock, chatId, msg, `✅ ${cmd} ${target.split("@")[0]}`); return true; }
  return true;
}

module.exports = { handle, readJson, writeJson, categories, allCommands, renderMenu };
