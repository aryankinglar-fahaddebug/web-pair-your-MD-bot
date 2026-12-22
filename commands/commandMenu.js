const categories = {
  "👥 GROUP": ["add", "admins", "antilink", "antispam", "delete", "demote", "goodbye", "groupinfo", "grouplink", "invite", "kick", "link", "lock", "mute", "online", "poll", "promote", "resetwarn", "revoke", "setgdesc", "setgname", "setgoodbye", "setwelcome", "tagadmins", "unlock", "unmute", "unwarn", "warn", "warns", "welcome"],
  "🎉 FUN": ["8ball", "advice", "age", "cat", "character", "choose", "coinflip", "compliment", "couple", "crush", "dare", "dice", "dog", "emoji", "games", "hug", "joke", "king", "kiss", "love", "lovemeter", "ludo", "meme", "mood", "pickup", "queen", "quiz", "quote", "random", "rank", "rate", "riddle", "roast", "shayari", "ship", "slap", "tictactoe", "trivia", "truth"],
  "📢 CHANNEL": ["afc", "afclist", "autochreact", "cc", "cforward", "channelid", "channels", "chfollow", "chreact", "chreactall", "chstatus", "chunfollow", "chunreact", "chvote", "delafc", "pollvote", "vote1", "vote2", "vote3", "vote4"],
  "⚙️ BOT SETTINGS": ["alive", "anticall", "antidelete", "antiedit", "antistatus", "autoreact", "autoread", "autoreply", "autostatus", "autotyping", "block", "botinfo", "botname", "help", "menu", "owner", "ping", "prefix", "premium", "private", "public", "runtime", "setbotname", "setmenupic", "setownername", "setprefix", "settings", "speed", "statusreact", "statusseen", "unblock", "uptime", "userinfo", "vv", "vv2"],
  "👑 OWNER": ["addprem", "addreply", "autobio", "bothealth", "botnotice", "botpause", "botresume", "botstats", "delreply", "listreply", "ownername", "ownernumber", "prem1", "prem2", "prem3", "protectmsg", "report", "savecontact", "saveprem", "setstatus", "sprem"],
  "🧰 QUICK TOOLS": ["base64", "count", "roll", "time"]
};

function renderMenu(prefix = ".") {
  const lines = [
    "╔════════════════════════════╗",
    "║  👑 𝗩𝗜𝗣 𝗙𝗔𝗛𝗔𝗗 𝗠𝗗 𝗕𝗢𝗧 👑  ║",
    "║  🛡️ 𝗦𝗔𝗙𝗘 𝗣𝗥𝗘𝗠𝗜𝗨𝗠 𝗠𝗘𝗡𝗨 🛡️ ║",
    "╚════════════════════════════╝"
  ];
  for (const [category, commands] of Object.entries(categories)) {
    lines.push(`*┌───⭓ ${category} ⭓───*`);
    for (const name of commands) lines.push(`│ ⬡ ${prefix}${name}`);
    lines.push("*└───────────────────⭓*");
  }
  lines.push("👑 𝗣𝗢𝗪𝗘𝗥𝗘𝗗 𝗕𝗬 𝗙𝗔𝗛𝗔𝗗 👑", "🛡️ 𝗦𝗔𝗙𝗘 | 𝗩𝗜𝗣 | 𝗙𝗔𝗦𝗧 🛡️");
  return lines.join("\n");
}

const allCommands = [...new Set(Object.values(categories).flat())];
module.exports = { categories, allCommands, renderMenu };
