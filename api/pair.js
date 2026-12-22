const recentRequests = new Map();
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 3;

function isRateLimited(ip, now = Date.now()) {
  let entry = recentRequests.get(ip);
  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt: now + WINDOW_MS };
    recentRequests.set(ip, entry);
  }
  if (entry.count >= MAX_REQUESTS) return true;
  entry.count += 1;
  if (recentRequests.size > 2000) {
    for (const [key, value] of recentRequests) if (now >= value.resetAt) recentRequests.delete(key);
  }
  return false;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST required." });
  const number = String(req.body?.number || "").replace(/\D/g, "");
  if (number.length < 10 || number.length > 15) return res.status(400).json({ error: "Enter a valid country code and WhatsApp number." });

  const forwarded = String(req.headers?.["x-forwarded-for"] || "").split(",")[0].trim();
  const ip = (forwarded || req.socket?.remoteAddress || "unknown").slice(0, 100);
  if (isRateLimited(ip)) return res.status(429).json({ error: "Too many pairing requests. Wait one minute before trying again." });

  const worker = String(process.env.WORKER_URL || "").replace(/\/$/, "");
  const token = process.env.WORKER_API_TOKEN || "";
  if (!worker || !token) return res.status(503).json({ error: "Pairing worker is not configured. Set WORKER_URL and WORKER_API_TOKEN." });
  try {
    const upstream = await fetch(`${worker}/internal/pair`, {
      method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ number }), signal: AbortSignal.timeout(20000)
    });
    const data = await upstream.json().catch(() => ({}));
    return res.status(upstream.status).json(data);
  } catch (err) {
    return res.status(502).json({ error: `Could not reach pairing worker: ${err.message}` });
  }
};
