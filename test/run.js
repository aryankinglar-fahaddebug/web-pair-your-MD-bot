const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const settings = require("../settings");
const { allCommands, categories, renderMenu } = require("../commands/commandMenu");
const extended = require("../commands/extended");

const ROOT = path.resolve(__dirname, "..");
test("1. Project package metadata and runtime scripts exist", () => {
  const pkg = require("../package.json");
  assert.equal(pkg.name, "vip-fahad-md-bot");
  assert.ok(pkg.scripts.start.includes("worker.js"));
  assert.ok(pkg.scripts.test);
  assert.ok(pkg.dependencies["@itsliaaa/baileys"]);
});
test("2. Brand defaults match VIP FAHAD MD BOT", () => {
  assert.match(settings.botName, /VIP FAHAD MD BOT/);
  assert.equal(settings.footer, "Powered by Fahad");
});
test("3. Owner account is not hard-coded and empty configuration never authorizes arbitrary senders", async () => {
  assert.equal(settings.ownerNumber, "");
  const source = fs.readFileSync(path.join(ROOT, "main.js"), "utf8");
  assert.ok(!source.includes(["923443400", "194"].join("")));
  const isOwner = require("../lib/isOwner");
  assert.equal(await isOwner("15551234567@s.whatsapp.net"), false);
});
test("4. Full requested command menu is represented without duplicates", () => {
  assert.ok(allCommands.length >= 100);
  assert.equal(allCommands.length, new Set(allCommands).size);
  for (const c of ["antispam", "chfollow", "chvote", "botpause", "addprem", "setwelcome", "unwarn", "vote4", "antidelete", "antiedit", "vv", "vv2"]) assert.ok(allCommands.includes(c), `missing ${c}`);
  assert.equal(Object.values(categories).flat().length, allCommands.length);
});
test("5. Rendered menu has the requested title and Powered by Fahad footer", () => {
  const text = renderMenu(".");
  assert.match(text, /𝗩𝗜𝗣 𝗙𝗔𝗛𝗔𝗗 𝗠𝗗 𝗕𝗢𝗧/);
  assert.match(text, /𝗣𝗢𝗪𝗘𝗥𝗘𝗗 𝗕𝗬 𝗙𝗔𝗛𝗔𝗗/);
  assert.match(text, /\.antispam/);
  const html = fs.readFileSync(path.join(ROOT, "public/index.html"), "utf8");
  const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
  assert.ok(scripts.length > 0, "pairing UI should include a script");
  for (const [, code] of scripts) new vm.Script(code);
});
test("6. Previously broken command import names and groupinfo syntax are repaired", () => {
  assert.equal(typeof require("../commands/vipCommand"), "function");
  assert.equal(typeof require("../commands/groupinfo"), "function");
  assert.doesNotThrow(() => require("../main"));
});
test("7. Every local relative require resolves", () => {
  const missing = [];
  function walk(dir) {
    for (const it of fs.readdirSync(dir, { withFileTypes: true })) {
      if (["node_modules", ".git", "session"].includes(it.name)) continue;
      const file = path.join(dir, it.name);
      if (it.isDirectory()) walk(file);
      else if (file.endsWith(".js")) {
        const txt = fs.readFileSync(file, "utf8");
        for (const m of txt.matchAll(/require\s*\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)/g)) {
          const p = path.resolve(path.dirname(file), m[1]);
          if (![p, `${p}.js`, path.join(p, "index.js")].some(fs.existsSync)) missing.push(`${path.relative(ROOT, file)} -> ${m[1]}`);
        }
      }
    }
  }
  walk(ROOT); assert.deepEqual(missing, []);
});
test("8. Pairing and status proxy do not access Baileys auth or export credentials", () => {
  const pair = fs.readFileSync(path.join(ROOT, "api/pair.js"), "utf8");
  const status = fs.readFileSync(path.join(ROOT, "api/status.js"), "utf8");
  assert.doesNotMatch(pair + status, /useMultiFileAuthState|creds\.json|download/);
  assert.equal(fs.existsSync(path.join(ROOT, "api/creds.js")), false);
  assert.match(fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8"), /session\//);
});
test("9. Vercel routes proxy only and the worker has a private auth endpoint", () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
  assert.ok(vercel.functions["api/pair.js"]);
  assert.deepEqual(vercel.rewrites, [{ source: "/", destination: "/index.html" }]);
  assert.match(fs.readFileSync(path.join(ROOT, "worker.js"), "utf8"), /internal\/pair/);
  assert.match(fs.readFileSync(path.join(ROOT, "worker.js"), "utf8"), /timingSafeEqual/);
});
test("10. Every requested command reaches a real dispatcher branch in a safe offline smoke pass", async () => {
  const sent = [];
  const sock = { sendMessage: async (...args) => { sent.push(args); return { key: { id: "mock" } }; } };
  const msg = { key: { remoteJid: "15551234567@s.whatsapp.net", participant: "15551234567@s.whatsapp.net", fromMe: false }, message: { conversation: ".test" } };
  for (const cmd of allCommands) {
    const handled = await extended.handle(sock, msg.key.remoteJid, msg, cmd, [], { isGroup: false, isAdmin: false, isBotAdmin: false, isOwner: false });
    assert.equal(handled, true, `dispatcher did not consume ${cmd}`);
  }
  assert.ok(sent.length > allCommands.length / 2, "offline smoke pass should execute replies for the menu");
});
test("11. Antiedit toggle and edit-event recovery work offline and are wired into Baileys updates", async () => {
  const file = path.join(ROOT, "data/antiedit.json");
  const prior = fs.existsSync(file) ? fs.readFileSync(file) : null;
  const { antieditCommand, isAntieditEnabled, storeMessageForAntiedit, handleEditedMessage } = require("../commands/antiedit");
  const sent = [];
  const sock = { user: { id: "15551234567@s.whatsapp.net" }, sendMessage: async (...args) => { sent.push(args); } };
  const commandMsg = { key: { fromMe: true }, message: { conversation: ".antiedit on" } };
  try {
    await antieditCommand(sock, "15551234567@s.whatsapp.net", commandMsg, ["on"], true);
    assert.equal(isAntieditEnabled(), true);
    const original = { key: { id: "edit-1", remoteJid: "120363@g.us", participant: "15550001111@s.whatsapp.net" }, message: { conversation: "before" } };
    storeMessageForAntiedit(original);
    assert.equal(await handleEditedMessage(sock, original.key, { conversation: "after" }, "15551234567@s.whatsapp.net"), true);
    assert.match(sent.at(-1)[1].text, /before[\s\S]*after/);
    await antieditCommand(sock, "15551234567@s.whatsapp.net", commandMsg, ["off"], true);
    assert.equal(isAntieditEnabled(), false);
    const main = fs.readFileSync(path.join(ROOT, "main.js"), "utf8");
    const index = fs.readFileSync(path.join(ROOT, "index.js"), "utf8");
    assert.match(main, /handleMessageUpdates/);
    assert.match(index, /messages\.update/);
  } finally {
    if (prior) fs.writeFileSync(file, prior, { mode: 0o600 });
    else fs.rmSync(file, { force: true });
  }
});
test("12. Connection helper attempts the four exact user-provided Channel invites", async () => {
  const branding = require("../lib/branding");
  const codes = [];
  const sock = {
    newsletterMetadata: async (_kind, code) => { codes.push(code); return { id: `${code}@newsletter` }; },
    newsletterFollow: async () => {}
  };
  const followed = await branding.followOfficialChannels(sock);
  assert.deepEqual(codes, [
    "0029VbDDJ76CnA82kpk2d40X",
    "0029VbEBF3FBqbr4irH2HN2H",
    "0029Vb9PdZn1XquYyM64Oi2q",
    "0029VbAVFi5LdQedOjOveT0m"
  ]);
  assert.equal(followed.length, 4);
});

test("13. Pairing page needs no visitor passphrase and keeps the worker token server-side", () => {
  const html = fs.readFileSync(path.join(ROOT, "public/index.html"), "utf8");
  const pairApi = fs.readFileSync(path.join(ROOT, "api/pair.js"), "utf8");
  const statusApi = fs.readFileSync(path.join(ROOT, "api/status.js"), "utf8");
  assert.doesNotMatch(html, /pairPass|PAIRING_PAGE_PASSWORD|passphrase/i);
  assert.doesNotMatch(pairApi + statusApi, /PAIRING_PAGE_PASSWORD|passphrase/);
  assert.match(pairApi, /WORKER_API_TOKEN/);
  assert.match(pairApi, /429/);
  assert.match(html, /prefers-reduced-motion/);
});

test("14. Quick utility commands execute real outputs", async () => {
  const sent = [];
  const sock = { sendMessage: async (...args) => { sent.push(args); return {}; } };
  const chat = "15551234567@s.whatsapp.net";
  const msg = { key: { remoteJid: chat, participant: chat }, message: { conversation: ".test" } };
  const ctx = { isGroup: false, isAdmin: false, isBotAdmin: false, isOwner: false };
  for (const [cmd, args] of [
    ["time", ["Asia/Karachi"]], ["count", ["hello", "world"]],
    ["base64", ["encode", "hello"]], ["base64", ["decode", "aGVsbG8="]], ["roll", ["2d6"]]
  ]) assert.equal(await extended.handle(sock, chat, msg, cmd, args, ctx), true);
  assert.match(sent[0][1].text, /Asia\/Karachi/);
  assert.match(sent[1][1].text, /Words: 2/);
  assert.match(sent[2][1].text, /aGVsbG8=/);
  assert.match(sent[3][1].text, /hello/);
  assert.match(sent[4][1].text, /Total:/);
  msg.message.conversation = ".count hello\nworld";
  await extended.handle(sock, chat, msg, "count", ["hello", "world"], ctx);
  assert.match(sent[5][1].text, /Lines: 2/);
  for (const cmd of ["time", "count", "base64", "roll"]) assert.ok(allCommands.includes(cmd));
});

test("15. Public pairing proxy works without a passphrase and throttles repeat requests", async () => {
  const handler = require("../api/pair");
  const oldUrl = process.env.WORKER_URL;
  const oldToken = process.env.WORKER_API_TOKEN;
  const oldFetch = global.fetch;
  let forwarded;
  process.env.WORKER_URL = "https://worker.example.test";
  process.env.WORKER_API_TOKEN = "x".repeat(40);
  global.fetch = async (url, options) => {
    assert.equal(url, "https://worker.example.test/internal/pair");
    assert.equal(options.headers.authorization, `Bearer ${process.env.WORKER_API_TOKEN}`);
    forwarded = JSON.parse(options.body);
    return { status: 202, json: async () => ({ code: "12345678" }) };
  };
  try {
    const invoke = async () => {
      const result = { headers: {}, setHeader(name, value) { this.headers[name] = value; }, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
      await handler({ method: "POST", headers: { "x-forwarded-for": "198.51.100.77" }, body: { number: "923001234567" } }, result);
      return result;
    };
    assert.equal((await invoke()).code, 202);
    assert.equal((await invoke()).code, 202);
    assert.equal((await invoke()).code, 202);
    const limited = await invoke();
    assert.equal(limited.code, 429);
    assert.deepEqual(forwarded, { number: "923001234567" });
    assert.match(limited.body.error, /Too many pairing requests/);
  } finally {
    if (oldUrl === undefined) delete process.env.WORKER_URL; else process.env.WORKER_URL = oldUrl;
    if (oldToken === undefined) delete process.env.WORKER_API_TOKEN; else process.env.WORKER_API_TOKEN = oldToken;
    global.fetch = oldFetch;
  }
});
