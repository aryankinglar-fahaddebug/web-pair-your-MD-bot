const fs = require("fs");
const path = require("path");
const gtts = require("gtts");
const { downloadContentFromMessage } = require("@itsliaaa/baileys");
const {
  getBranding,
  getLogoBuffer,
  getChannelContext,
  followOfficialChannel
} = require("../lib/branding");

const USER_GROUP_DATA = path.join(__dirname, "../data/userGroupData.json");

function loadGroupData() {
  try {
    return JSON.parse(fs.readFileSync(USER_GROUP_DATA, "utf8"));
  } catch {
    return {
      antilink: {},
      antibadword: {},
      warnings: {},
      welcome: {},
      goodbye: {},
      autoReaction: false
    };
  }
}

function saveGroupData(data) {
  fs.writeFileSync(USER_GROUP_DATA, JSON.stringify(data, null, 2));
}

function formatUptime(sec) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return `${d}d ${h}h ${m}m ${s}s`;
}

async function handleVipCommand(sock, chatId, msg, cmd, args, { isGroup, isAdmin, isBotAdmin, isOwner }) {
  const brand = getBranding();
  const contextInfo = getChannelContext();

  switch (cmd) {
    case "menu":
    case "help": {
      const menuText =
`┏━━━👑 *${brand.botName}* 👑━━━┓
┃ 👤 *Owner:* ${brand.ownerName}
┃ 📞 *Number:* +${brand.ownerNumber}
┃ ⚡ *Prefix:* ${brand.prefix}
┃ 📢 *Channel:* ${brand.channelLink}
┗━━━━━━━━━━━━━━━━━━━━━━━┛

🎭 *𝐕𝐈𝐏, 𝐇𝐈𝐉𝐀𝐂𝐊 & 𝐒𝐓𝐀𝐓𝐔𝐒*
• *.alive* — Bot status, Prefix & Owner info
• *.hijack* — Bot par apna Name, DP & Number lagayen
• *.hijack reset* — Wapas 𝐅𝐀𝐇𝐀𝐃 𝐗 𝐌𝐃 restore karein
• *.hackdp* — Inbox mein user ki DP download karein
• *Status Emoji Reply* — Status inbox mein auto-save
• *.channel* / *.channelfollow* — Official Channel

⛓️ *𝐉𝐀𝐈𝐋, 𝐑𝐄𝐂𝐎𝐕𝐄𝐑𝐘 & 𝐀𝐔𝐓𝐎*
• *.jail @user* / *.unjail @user* / *.jaillist*
• *.vv* / *.vv2* — View-Once recovery (Chat / DM)
• *.antidelete on/off* — Deleted messages recovery
• *.react [emoji]* / *.autoreact on/off*
• *.autoread on/off* / *.autotyping on/off* / *.autostatus on/off*
• *.bc [msg]* — All groups broadcast

👥 *𝐆𝐑𝐎𝐔𝐏 𝐌𝐀𝐍𝐀𝐆𝐄𝐌𝐄𝐍𝐓*
• *.tagall* • *.hidetag* • *.tagadmin* • *.listadmins*
• *.kick* • *.add* • *.promote* • *.demote*
• *.mute / .close* • *.unmute / .open*
• *.antilink on/off* • *.antibadword on/off*
• *.welcome on/off* • *.goodbye on/off*
• *.warn* • *.resetwarn* • *.poll Q | A | B*
• *.setppgc* • *.setname* • *.setdesc*
• *.linkgroup* • *.revoke* • *.groupinfo*

♾️ *𝐍𝐄𝐕𝐄𝐑-𝐄𝐗𝐏𝐈𝐑𝐈𝐍𝐆 𝐓𝐎𝐎𝐋𝐒*
• *.ping* • *.uptime* • *.owner* • *.jid*
• *.sticker / .s* • *.toimg* • *.tts [text]*
• *.qr [text]* • *.fancy [text]* • *.calc [math]*
• *.pass* • *.flip* • *.dice* • *.reverse* • *.del*

${brand.footer}`;
      const logo = getLogoBuffer();
      if (logo) return sock.sendMessage(chatId, { image: logo, caption: menuText, contextInfo }, { quoted: msg });
      return sock.sendMessage(chatId, { text: menuText, contextInfo }, { quoted: msg });
    }

    case "alive": {
      const aliveText =
`┏━━━⚡ *${brand.botName} ALIVE* ⚡━━━┓
┃ 🟢 *Status:* Online 24/7
┃ ⚡ *Prefix:* ${brand.prefix}
┃ 👑 *Owner:* ${brand.ownerName}
┃ 📞 *Owner Number:* +${brand.ownerNumber}
┃ ⏱️ *Uptime:* ${formatUptime(process.uptime())}
┗━━━━━━━━━━━━━━━━━━━━━━━━━━━┛

📢 *Official Channel:*
${brand.channelLink}

Type *.menu* to view all commands!
${brand.footer}`;
      const logo = getLogoBuffer();
      if (logo) return sock.sendMessage(chatId, { image: logo, caption: aliveText, contextInfo }, { quoted: msg });
      return sock.sendMessage(chatId, { text: aliveText, contextInfo }, { quoted: msg });
    }

    case "owner":
    case "channel":
      return sock.sendMessage(chatId, {
        text: `👑 *Owner:* ${brand.ownerName}\n📞 *Number:* +${brand.ownerNumber}\n⚡ *Prefix:* ${brand.prefix}\n🤖 *Bot:* ${brand.botName}\n\n📢 *Official WhatsApp Channel:*\n${brand.channelLink}`,
        contextInfo
      }, { quoted: msg });

    case "channelfollow": {
      const ok = await followOfficialChannel(sock);
      return sock.sendMessage(chatId, {
        text: ok ? `✅ *Channel Followed!*\n👉 ${brand.channelLink}` : `📢 Follow manually:\n👉 ${brand.channelLink}`
      }, { quoted: msg });
    }

    case "react": {
      const emoji = args[0] || "❤️";
      const ctx = msg.message?.extendedTextMessage?.contextInfo;
      const targetKey = ctx?.stanzaId
        ? { remoteJid: chatId, fromMe: false, id: ctx.stanzaId, participant: ctx.participant }
        : msg.key;
      return sock.sendMessage(chatId, { react: { text: emoji, key: targetKey } });
    }

    case "autoreact": {
      if (!isOwner && !msg.key.fromMe) return sock.sendMessage(chatId, { text: "❌ Sirf Owner use kar sakta hai." });
      const state = (args[0] || "").toLowerCase();
      if (state !== "on" && state !== "off") {
        const db = loadGroupData();
        return sock.sendMessage(chatId, { text: `✨ *AutoReact:* ${db.autoReaction ? "ON ✅" : "OFF ❌"}\nUse: *.autoreact on/off*` });
      }
      const db = loadGroupData();
      db.autoReaction = state === "on";
      saveGroupData(db);
      return sock.sendMessage(chatId, { text: `✨ *AutoReact ab ${db.autoReaction ? "ON ✅" : "OFF ❌"} hai!*` });
    }

    case "ping": {
      const start = Date.now();
      const sent = await sock.sendMessage(chatId, { text: "⚡ Checking speed..." }, { quoted: msg });
      return sock.sendMessage(chatId, { text: `🚀 *${brand.botName} Speed:* ${Date.now() - start}ms\n${brand.footer}`, edit: sent.key });
    }

    case "uptime":
      return sock.sendMessage(chatId, { text: `⏱️ *${brand.botName} Uptime:* ${formatUptime(process.uptime())}` }, { quoted: msg });

    case "jid":
      return sock.sendMessage(chatId, { text: `🆔 *JID:* \`${chatId}\`` }, { quoted: msg });

    case "s":
    case "sticker": {
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const imgMsg = msg.message?.imageMessage || quoted?.imageMessage;
      if (!imgMsg) return sock.sendMessage(chatId, { text: "❌ Kisi image ko reply kar ke `.sticker` likhein." });
      const stream = await downloadContentFromMessage(imgMsg, "image");
      let buf = Buffer.from([]);
      for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
      return sock.sendMessage(chatId, { sticker: buf }, { quoted: msg });
    }

    case "tts": {
      const text = args.join(" ");
      if (!text) return sock.sendMessage(chatId, { text: "❌ Text likhein: `.tts Assalam o Alaikum`" });
      const tmp = path.join(__dirname, `../temp_tts_${Date.now()}.mp3`);
      const speech = new gtts(text, "en");
      speech.save(tmp, async () => {
        const audio = fs.readFileSync(tmp);
        await sock.sendMessage(chatId, { audio, mimetype: "audio/mpeg", ptt: true }, { quoted: msg });
        fs.unlinkSync(tmp);
      });
      return;
    }

    case "del":
    case "delete": {
      const ctx = msg.message?.extendedTextMessage?.contextInfo;
      if (!ctx?.stanzaId) return sock.sendMessage(chatId, { text: "❌ Jis message ko delete karna hai us par reply karein." });
      return sock.sendMessage(chatId, { delete: { remoteJid: chatId, fromMe: false, id: ctx.stanzaId, participant: ctx.participant } });
    }

    case "tagall": {
      if (!isGroup || (!isAdmin && !isOwner)) return;
      const meta = await sock.groupMetadata(chatId);
      const participants = meta.participants.map(p => p.id);
      const text = `👑 *${brand.botName} TagAll*\n\n${args.join(" ") || "📢 Attention!"}\n\n` + participants.map(id => `• @${id.split("@")[0]}`).join("\n");
      return sock.sendMessage(chatId, { text, mentions: participants }, { quoted: msg });
    }

    case "hidetag": {
      if (!isGroup || (!isAdmin && !isOwner)) return;
      const meta = await sock.groupMetadata(chatId);
      return sock.sendMessage(chatId, { text: args.join(" ") || "📢", mentions: meta.participants.map(p => p.id) });
    }

    case "tagadmin":
    case "listadmins": {
      if (!isGroup) return;
      const meta = await sock.groupMetadata(chatId);
      const admins = meta.participants.filter(p => p.admin).map(p => p.id);
      const text = `👮 *Group Admins (${admins.length}):*\n${args.join(" ")}\n\n` + admins.map(id => `• @${id.split("@")[0]}`).join("\n");
      return sock.sendMessage(chatId, { text, mentions: admins }, { quoted: msg });
    }

    case "mute":
    case "close":
    case "unmute":
    case "open": {
      if (!isGroup || !isAdmin || !isBotAdmin) return sock.sendMessage(chatId, { text: "❌ Admin & Bot Admin required." });
      const lock = cmd === "mute" || cmd === "close";
      await sock.groupSettingUpdate(chatId, lock ? "announcement" : "not_announcement");
      return sock.sendMessage(chatId, { text: lock ? "🔒 Group Muted!" : "🔓 Group Unmuted!" });
    }

    case "kick":
    case "promote":
    case "demote": {
      if (!isGroup || !isAdmin || !isBotAdmin) return sock.sendMessage(chatId, { text: "❌ Admin & Bot Admin required." });
      const target = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || msg.message?.extendedTextMessage?.contextInfo?.participant;
      if (!target) return sock.sendMessage(chatId, { text: "❌ User ko tag ya reply karein." });
      await sock.groupParticipantsUpdate(chatId, [target], cmd === "kick" ? "remove" : cmd);
      return sock.sendMessage(chatId, { text: `✅ *${cmd.toUpperCase()}* done!` });
    }

    case "add": {
      if (!isGroup || !isAdmin || !isBotAdmin) return;
      const num = (args[0] || "").replace(/\D/g, "");
      if (!num) return sock.sendMessage(chatId, { text: "❌ Number likhein: `.add 923001234567`" });
      await sock.groupParticipantsUpdate(chatId, [`${num}@s.whatsapp.net`], "add");
      return sock.sendMessage(chatId, { text: `✅ +${num} added.` });
    }

    case "poll": {
      if (!isGroup) return;
      const parts = args.join(" ").split("|").map(s => s.trim()).filter(Boolean);
      if (parts.length < 3) return sock.sendMessage(chatId, { text: "❌ Format: `.poll Best Bot? | FAHAD X MD | Other`" });
      return sock.sendMessage(chatId, { poll: { name: parts[0], values: parts.slice(1), selectableCount: 1 } });
    }

    case "setppgc": {
      if (!isGroup || !isAdmin || !isBotAdmin) return;
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const imgMsg = msg.message?.imageMessage || quoted?.imageMessage;
      if (!imgMsg) return sock.sendMessage(chatId, { text: "❌ Image ko reply kar ke `.setppgc` likhein." });
      const stream = await downloadContentFromMessage(imgMsg, "image");
      let buf = Buffer.from([]);
      for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
      await sock.updateProfilePicture(chatId, buf);
      return sock.sendMessage(chatId, { text: "✅ Group DP updated!" });
    }

    case "linkgroup": {
      if (!isGroup || !isBotAdmin) return;
      const code = await sock.groupInviteCode(chatId);
      return sock.sendMessage(chatId, { text: `🔗 *Group Link:*\nhttps://chat.whatsapp.com/${code}` });
    }

    case "revoke": {
      if (!isGroup || !isAdmin || !isBotAdmin) return;
      await sock.groupRevokeInvite(chatId);
      return sock.sendMessage(chatId, { text: "♻️ Group link reset ho gaya!" });
    }

    case "setname": {
      if (!isGroup || !isAdmin || !isBotAdmin) return;
      await sock.groupUpdateSubject(chatId, args.join(" "));
      return sock.sendMessage(chatId, { text: "✅ Group name updated!" });
    }

    case "setdesc": {
      if (!isGroup || !isAdmin || !isBotAdmin) return;
      await sock.groupUpdateDescription(chatId, args.join(" "));
      return sock.sendMessage(chatId, { text: "✅ Group description updated!" });
    }

    case "groupinfo": {
      if (!isGroup) return;
      const meta = await sock.groupMetadata(chatId);
      return sock.sendMessage(chatId, { text: `👥 *${meta.subject}*\n👤 *Members:* ${meta.participants.length}\n📝 *Desc:* ${meta.desc || "None"}` });
    }

    case "antilink":
    case "antibadword":
    case "welcome":
    case "goodbye": {
      if (!isGroup || !isAdmin) return;
      const state = (args[0] || "").toLowerCase();
      if (state !== "on" && state !== "off") return sock.sendMessage(chatId, { text: `Use: *.${cmd} on* / *.${cmd} off*` });
      const db = loadGroupData();
      db[cmd][chatId] = state === "on";
      saveGroupData(db);
      return sock.sendMessage(chatId, { text: `✅ *${cmd.toUpperCase()}* ab *${state.toUpperCase()}* hai!` });
    }

    case "warn": {
      if (!isGroup || !isAdmin || !isBotAdmin) return;
      const target = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || msg.message?.extendedTextMessage?.contextInfo?.participant;
      if (!target) return sock.sendMessage(chatId, { text: "❌ User ko tag ya reply karein." });
      const db = loadGroupData();
      const key = `${chatId}_${target}`;
      db.warnings[key] = (db.warnings[key] || 0) + 1;
      saveGroupData(db);
      if (db.warnings[key] >= 3) {
        await sock.groupParticipantsUpdate(chatId, [target], "remove");
        db.warnings[key] = 0;
        saveGroupData(db);
        return sock.sendMessage(chatId, { text: `🚫 @${target.split("@")[0]} 3 warnings par kick ho gaya!`, mentions: [target] });
      }
      return sock.sendMessage(chatId, { text: `⚠️ @${target.split("@")[0]} Warning (${db.warnings[key]}/3)`, mentions: [target] });
    }

    case "resetwarn": {
      if (!isGroup || !isAdmin) return;
      const target = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || msg.message?.extendedTextMessage?.contextInfo?.participant;
      if (!target) return sock.sendMessage(chatId, { text: "❌ User ko tag ya reply karein." });
      const db = loadGroupData();
      db.warnings[`${chatId}_${target}`] = 0;
      saveGroupData(db);
      return sock.sendMessage(chatId, { text: `✅ @${target.split("@")[0]} ki warnings reset ho gayin!`, mentions: [target] }, { quoted: msg });
    }
  }
}

module.exports = handleVipCommand;