const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const root = path.resolve(__dirname, "..");
const failures = [];
function walk(dir) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".git", "session", "coverage"].includes(item.name)) continue;
    const file = path.join(dir, item.name);
    if (item.isDirectory()) walk(file);
    else if (item.isFile() && file.endsWith(".js")) checkFile(file);
  }
}
function checkFile(file) {
  const rel = path.relative(root, file);
  const syntax = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (syntax.status !== 0) failures.push(`${rel}: syntax error\n${syntax.stderr}`);
  const src = fs.readFileSync(file, "utf8");
  for (const m of src.matchAll(/require\s*\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)/g)) {
    const base = path.resolve(path.dirname(file), m[1]);
    if (![base, `${base}.js`, path.join(base, "index.js")].some(fs.existsSync)) failures.push(`${rel}: missing local import ${m[1]}`);
  }
}
walk(root);
try {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  if (!pkg.scripts?.start || !pkg.scripts?.test || !pkg.dependencies?.express) failures.push("package.json: required scripts/dependencies missing");
  if (Number(process.versions.node.split(".")[0]) < 20) failures.push("Node.js 20+ is required");
  const menu = require("../commands/commandMenu");
  if (menu.allCommands.length < 100) failures.push("command manifest unexpectedly small");
  const pairApi = fs.readFileSync(path.join(root, "api/pair.js"), "utf8");
  if (/require\(["']@(?:itsliaaa|whiskeysockets)\/baileys/.test(pairApi)) failures.push("Vercel pairing route must not instantiate Baileys");
  if (fs.existsSync(path.join(root, "api/creds.js"))) failures.push("credential-download endpoint must not exist");
  const ignore = fs.readFileSync(path.join(root, ".gitignore"), "utf8");
  if (!ignore.includes("session/") || !ignore.includes(".env")) failures.push(".gitignore must exclude session and .env");
} catch (e) { failures.push(`project check: ${e.message}`); }
if (failures.length) { console.error(failures.join("\n\n")); process.exit(1); }
console.log("Project checks passed: syntax, local imports, package metadata, command manifest and secret exclusions.");
