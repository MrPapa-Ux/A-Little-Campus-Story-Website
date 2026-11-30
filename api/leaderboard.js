const keys = { speedrun: "alcs:speedrun:v1", completion: "alcs:completion:v1" };

async function redis(commands, endpoint = "pipeline") {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error("Database belum dikonfigurasi");
  const response = await fetch(url.replace(/\/$/, "") + "/" + endpoint, {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) throw new Error("Database tidak tersedia");
  const data = await response.json();
  if (!Array.isArray(data) || data.length !== commands.length || data.some(item => item.error))
    throw new Error("Permintaan database gagal");
  return data.map(item => item.result);
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Metode tidak tersedia." });
  }
  if (req.method === "POST") {
    let data = req.body;
    if (typeof data === "string") {
      if (data.length > 512) return res.status(413).json({ error: "Data terlalu besar." });
      try { data = JSON.parse(data); } catch { return res.status(400).json({ error: "Format tidak valid." }); }
    }
    const nama = typeof data?.nama === "string" ? data.nama.trim() : "";
    const ms = data?.ms;
    if (nama.length < 2 || nama.length > 24 || /[<>\p{Cc}\p{Cf}\p{Cs}]/u.test(nama) ||
        !Number.isSafeInteger(ms) || ms < 1000 || ms > 86400000 || typeof data?.lengkap !== "boolean")
      return res.status(400).json({ error: "Nama atau waktu tidak valid." });
    const commands = [["ZADD", keys.speedrun, "LT", ms, nama]];
    if (data.lengkap) commands.push(["ZADD", keys.completion, "LT", ms, nama]);
    try {
      await redis(commands, "multi-exec");
      return res.status(200).json({ ok: true });
    } catch {
      return res.status(503).json({ error: "Papan peringkat belum tersedia." });
    }
  }
  try {
    const [speedrun, completion] = await redis(Object.values(keys).map(key => ["ZRANGE", key, 0, 49, "WITHSCORES"]));
    function rows(values) {
      const hasil = [];
      for (let i = 0; i < values.length; i += 2)
        hasil.push({ name: values[i], ms: Number(values[i + 1]) });
      return hasil;
    }
    return res.status(200).json({ speedrun: rows(speedrun), completion: rows(completion) });
  } catch {
    return res.status(503).json({ error: "Papan peringkat belum tersedia." });
  }
};
