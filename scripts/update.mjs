// ดึงข้อมูลและข่าวทั้งหมด แล้วเขียน site/data.json กับ site/news.json
// ส่วนไหนดึงไม่ได้จะใช้ค่ารอบก่อนที่อยู่บนเว็บ พร้อมเวลาเดิมของส่วนนั้น
import { appendFile, writeFile } from "node:fs/promises";
import { parse, merge } from "./news.mjs";

const CHAINS = ["Ethereum", "Tron", "Solana", "BSC", "Hyperliquid L1", "Base", "Arbitrum", "Robinhood Chain", "Polygon"];
const COINS = ["ethereum", "tron", "solana", "binancecoin", "hyperliquid", "arbitrum", "polygon-ecosystem-token"];
const FEEDS = process.env.CF_FEEDS ? JSON.parse(process.env.CF_FEEDS) : [
  ["Cointelegraph", "https://cointelegraph.com/rss"],
  ["Decrypt", "https://decrypt.co/feed"],
  ["The Block", "https://www.theblock.co/rss.xml"],
  ["CryptoSlate", "https://cryptoslate.com/feed/"],
  ["CoinDesk", "https://www.coindesk.com/arc/outboundfeeds/rss/"],
  ["Siam Blockchain", "https://siamblockchain.com/feed/"],
];
const E = process.env, LL = E.CF_LLAMA || "https://api.llama.fi", ST = E.CF_STABLE || "https://stablecoins.llama.fi", CG = E.CF_GECKO || "https://api.coingecko.com";
const OLD = (E.SITE_URL || "").replace(/\/?$/, "/"), OUT = new URL("../site/", import.meta.url);

const wait = ms => new Promise(r => setTimeout(r, ms));
async function get(url, as = "json", tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: { "user-agent": "ChainFlowSpace/1.0 (RSS and data reader)" }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r[as]();
    } catch (e) { if (i >= tries) throw e; await wait(E.CF_FAST ? 10 : 4000 * i); }
  }
}
const num = (...v) => v.every(Number.isFinite), log = [];
const old = async f => { if (!E.SITE_URL) return null; try { return await get(OLD + f + "?" + Date.now(), "json", 2); } catch { return null; } };
const [was, wasNews] = await Promise.all([old("data.json"), old("news.json")]);
const now = Date.now(), D = { updated: now, at: { ...was?.at }, live: was?.live || null, dx: { ...was?.dx }, tv: { ...was?.tv }, prices: { ...was?.prices } };
const part = async (name, f) => { try { await f(); D.at[name] = now; } catch (e) { log.push(`${name}: ${e.message}`); } };

await part("flow", async () => {
  const data = await get(ST + "/stablecoins?includePrices=false"), out = {}, F = { now: "current", d: "circulatingPrevDay", w: "circulatingPrevWeek", m: "circulatingPrevMonth" };
  for (const c of CHAINS) {
    const z = () => ({ now: 0, d: 0, w: 0, m: 0 }), o = out[c] = { total: z(), USDT: z(), USDC: z() };
    for (const a of data.peggedAssets) {
      const x = a.pegType === "peggedUSD" && a.chainCirculating?.[c]; if (!x) continue;
      for (const k in F) { const n = Math.round(x[F[k]]?.peggedUSD || 0); o.total[k] += n; if (a.symbol === "USDT" || a.symbol === "USDC") o[a.symbol][k] += n; }
    }
    if (!o.total.now || !o.total.d || !o.total.w || !o.total.m) throw new Error("ไม่มีข้อมูล " + c);
  }
  D.live = out;
});
for (const c of CHAINS) {
  const id = encodeURIComponent(c);
  await part("dx " + c, async () => {
    const x = await get(`${LL}/overview/dexs/${id}?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true`), v = [x.total24h, x.total7d, x.total30d];
    if (!num(...v) || v.some(n => n <= 0)) throw new Error("ตัวเลขไม่ครบ"); D.dx[c] = v.map(Math.round);
  });
  await part("tv " + c, async () => {
    const a = await get(`${LL}/v2/historicalChainTvl/${id}`), z = a.at(-1);
    const ago = n => { const t = z.date - n * 86400, b = a.slice(-60).reduce((p, q) => Math.abs(q.date - t) < Math.abs(p.date - t) ? q : p); return +((z.tvl / b.tvl - 1) * 100).toFixed(2); };
    const v = [Math.round(z.tvl), ago(1), ago(7), ago(30)]; if (!num(...v) || !v[0]) throw new Error("ตัวเลขไม่ครบ"); D.tv[c] = v;
  });
}
await part("price", async () => {
  const p = await get(`${CG}/api/v3/simple/price?vs_currencies=usd&include_market_cap=true&ids=${COINS.join(",")}`), out = {};
  for (const k in p) if (p[k].usd_market_cap) out[k] = { price: p[k].usd, mc: Math.round(p[k].usd_market_cap) };
  if (!Object.keys(out).length) throw new Error("ว่าง"); D.prices = { ...D.prices, ...out };
});
const feeds = {}, got = (await Promise.all(FEEDS.map(async ([n, u]) => {
  try { const l = parse(await get(u, "text", 2), n); if (!l.length) throw new Error("ไม่มีข่าว"); feeds[n] = "ok"; return l; } catch (e) { feeds[n] = e.message; log.push(`ข่าว ${n}: ${e.message}`); return []; }
}))).flat();
// คำแปลไทยที่ทำไว้แล้วในรอบก่อนใช้ต่อได้เลย ข่าวใหม่ส่งต่อให้ scripts/translate.mjs
const done = new Map((wasNews?.items || []).map(i => [i.url, i]));
for (const i of got) { const w = done.get(i.url); if (w?.th && w.title === i.title) i.th = w.th; if (w?.tried) i.tried = w.tried; }
const items = merge([...got, ...(wasNews?.items || [])]);
const todo = items.filter(i => !i.th && (i.tried || 0) < 2 && !/[\u0E00-\u0E7F]{4}/.test(i.title)).slice(0, 24).map(i => ({ url: i.url, title: i.title, desc: i.desc || "" }));
for (const i of items) delete i.desc; // ไม่เผยแพร่เนื้อหาจากต้นฉบับ เก็บแค่หัวข้อกับลิงก์
const news = { updated: got.length ? now : wasNews?.updated || 0, feeds, items };

if (!D.live && !Object.keys(D.dx).length && !Object.keys(D.tv).length) { console.error("ดึงข้อมูลไม่ได้เลย\n" + log.join("\n")); process.exit(1); }
await writeFile(new URL("data.json", OUT), JSON.stringify(D)); await writeFile(new URL("news.json", OUT), JSON.stringify(news));
await writeFile(new URL("../todo.json", import.meta.url), JSON.stringify(todo));
if (E.GITHUB_OUTPUT) await appendFile(E.GITHUB_OUTPUT, `todo=${todo.length}\n`);
console.log(`ข้อมูลสำเร็จ ${Object.values(D.at).filter(t => t === now).length}/${2 + CHAINS.length * 2} ส่วน, ข่าว ${FEEDS.filter(f => feeds[f[0]] === "ok").length}/${FEEDS.length} สำนัก, รวม ${news.items.length} ข่าว, รอแปล ${todo.length}` + (log.length ? "\n" + log.join("\n") : ""));
