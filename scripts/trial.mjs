// ทดลอง: หาแหล่งข่าวมีมคอยที่อ่านได้ และรายชื่อเหรียญมีมตามวอลลุ่ม
import { parse } from "./news.mjs";
const H = { headers: { "user-agent": "ChainFlowSpace/1.0 (RSS and data reader)" }, signal: AbortSignal.timeout(30000) };
for (const u of ["https://cointelegraph.com/rss/tag/memecoin", "https://cointelegraph.com/rss/tag/memecoins", "https://beincrypto.com/tag/meme-coins/feed/", "https://news.bitcoin.com/tag/meme-coins/feed/", "https://crypto.news/tag/meme-coins/feed/", "https://cryptoslate.com/news/meme-coins/feed/", "https://u.today/rss", "https://beincrypto.com/feed/", "https://crypto.news/feed/"]) {
  try { const r = await fetch(u, H), x = await r.text(), n = (x.match(/<item[\s>]/g) || []).length; console.log("@@", r.status, n, u); 
    const l = parse(x, "x").filter(i => /meme|pump\.fun|doge|pepe|bonk|shib|four\.meme|launchpad/i.test(i.title + " " + i.desc));
    for (const i of l.slice(0, 4)) console.log("@@    ", new Date(i.t).toISOString().slice(0, 10), i.title); console.log("@@     meme items", l.length);
  } catch (e) { console.log("@@ ERR", u, e.message); }
}
for (const c of ["solana-meme-coins", "base-meme-coins"]) {
  const r = await fetch(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&category=${c}&order=volume_desc&per_page=6&page=1&price_change_percentage=24h`, H);
  console.log("@@", c, r.status); if (r.ok) for (const x of await r.json()) console.log("@@    ", x.id, x.symbol, x.name, Math.round(x.total_volume), x.price_change_percentage_24h, Math.round(x.market_cap));
}
