module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST required." });
  const worker = String(process.env.WORKER_URL || "").replace(/\/$/, "");
  const token = process.env.WORKER_API_TOKEN || "";
  if (!worker || !token) return res.status(503).json({ error: "Pairing worker is not configured." });
  try {
    const upstream = await fetch(`${worker}/internal/status`, {
      headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000)
    });
    return res.status(upstream.status).json(await upstream.json().catch(() => ({ error: "Invalid worker response" })));
  } catch (err) {
    return res.status(502).json({ error: `Could not reach pairing worker: ${err.message}` });
  }
};
