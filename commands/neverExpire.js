const QRCode = require("qrcode");
const sharp = require("sharp");
const { downloadContentFromMessage } = require("@itsliaaa/baileys");
const { getBranding } = require("../lib/branding");

function toFancyFont(text, offsetUpper, offsetLower) {
  return [...text].map(ch => {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) return String.fromCodePoint(offsetUpper + (code - 65));
    if (code >= 97 && code <= 122) return String.fromCodePoint(offsetLower + (code - 97));
    return ch;
  }).join("");
}

async function handleNeverExpireCommand(sock, chatId, msg, cmd, args) {
  const brand = getBranding();

  switch (cmd) {
    case "qr": {
      const input = args.join(" ");
      if (!input) return sock.sendMessage(chatId, { text: "❌ Text ya link likhein: `.qr https://whatsapp.com/...`" }, { quoted: msg });
      const qrBuf = await QRCode.toBuffer(input, { width: 600, margin: 2 });
      return sock.sendMessage(chatId, { image: qrBuf, caption: `📱 *QR Code Generated*\n${brand.footer}` }, { quoted: msg });
    }

    case "fancy": {
      const input = args.join(" ");
      if (!input) return sock.sendMessage(chatId, { text: "❌ Text likhein: `.fancy FAHAD X MD`" }, { quoted: msg });
      const styles = [
        toFancyFont(input, 0x1D400, 0x1D41A),
        toFancyFont(input, 0x1D5D4, 0x1D5EE),
        toFancyFont(input, 0x1D538, 0x1D552),
        toFancyFont(input, 0x1D4D0, 0x1D4EA),
        toFancyFont(input, 0x1D56C, 0x1D586),
        toFancyFont(input, 0x1D670, 0x1D68A)
      ];
      return sock.sendMessage(chatId, {
        text: `✨ *FANCY TEXTS — ${brand.botName}*\n\n` + styles.map((s, i) => `${i + 1}. ${s}`).join("\n\n")
      }, { quoted: msg });
    }

    case "calc": {
      const expr = args.join("").replace(/[^0-9+\-*/().%]/g, "");
      if (!expr) return sock.sendMessage(chatId, { text: "❌ Sahi calculation likhein: `.calc 500*12`" }, { quoted: msg });
      try {
        const result = Function(`"use strict"; return (${expr})`)();
        return sock.sendMessage(chatId, { text: `🧮 *Result:* \`${expr} = ${result}\`` }, { quoted: msg });
      } catch {
        return sock.sendMessage(chatId, { text: "❌ Invalid math expression." }, { quoted: msg });
      }
    }

    case "toimg": {
      const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
      const stk = quoted?.stickerMessage;
      if (!stk) return sock.sendMessage(chatId, { text: "❌ Kisi sticker par reply kar ke `.toimg` likhein." }, { quoted: msg });
      const stream = await downloadContentFromMessage(stk, "sticker");
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      const pngBuf = await sharp(buf).png().toBuffer();
      return sock.sendMessage(chatId, { image: pngBuf, caption: `🖼️ *Sticker to Image*\n${brand.footer}` }, { quoted: msg });
    }

    case "pass": {
      const len = Math.min(Math.max(parseInt(args[0]) || 14, 6), 32);
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*";
      let pass = "";
      for (let i = 0; i < len; i++) pass += chars[Math.floor(Math.random() * chars.length)];
      return sock.sendMessage(chatId, { text: `🔐 *Generated Password:*\n\`${pass}\`` }, { quoted: msg });
    }

    case "flip":
      return sock.sendMessage(chatId, { text: `🪙 *Coin Flip:* ${Math.random() < 0.5 ? "HEADS 👑" : "TAILS ⚡"}` }, { quoted: msg });

    case "dice":
      return sock.sendMessage(chatId, { text: `🎲 *Dice Rolled:* ${Math.floor(Math.random() * 6) + 1}` }, { quoted: msg });

    case "reverse": {
      const txt = args.join(" ");
      if (!txt) return sock.sendMessage(chatId, { text: "❌ Text likhein: `.reverse FAHAD`" }, { quoted: msg });
      return sock.sendMessage(chatId, { text: `🔄 ${[...txt].reverse().join("")}` }, { quoted: msg });
    }
  }
  return false;
}

module.exports = handleNeverExpireCommand;