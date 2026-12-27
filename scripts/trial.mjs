// ทดลอง: ดูว่า CoinGecko มีหมวดมีมคอยของเชนไหนบ้าง
const r = await fetch("https://api.coingecko.com/api/v3/coins/categories", { headers: { "user-agent": "ChainFlowSpace/1.0 (RSS and data reader)" } });
console.log("@@ status", r.status);
if (r.ok) { const l = await r.json(); console.log("@@ total", l.length);
  for (const c of l) if (/meme|pump|dog-themed|cat-themed/i.test(c.id + " " + c.name)) console.log("@@", c.id, "|", c.name, "|", Math.round(c.market_cap), "|", c.market_cap_change_24h, "|", Math.round(c.volume_24h)); }
