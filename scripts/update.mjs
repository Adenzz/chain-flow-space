// ดึงข้อมูลและข่าวทั้งหมด แล้วเขียน site/data.json กับ site/news.json
// ส่วนไหนดึงไม่ได้จะใช้ค่ารอบก่อนที่อยู่บนเว็บ พร้อมเวลาเดิมของส่วนนั้น
import { appendFile, readFile, writeFile } from "node:fs/promises";
import { parse, merge, isMeme, mentions } from "./news.mjs";

const CHAINS = ["Ethereum", "Tron", "Solana", "BSC", "Hyperliquid L1", "Base", "Arbitrum", "Robinhood Chain", "Polygon"];
const COINS = ["ethereum", "tron", "solana", "binancecoin", "hyperliquid", "arbitrum", "polygon-ecosystem-token"];
const FEEDS = process.env.CF_FEEDS ? JSON.parse(process.env.CF_FEEDS) : [
  ["Cointelegraph", "https://cointelegraph.com/rss"],
  ["Decrypt", "https://decrypt.co/feed"],
  ["The Block", "https://www.theblock.co/rss.xml"],
  ["CryptoSlate", "https://cryptoslate.com/feed/"],
  ["CoinDesk", "https://www.coindesk.com/arc/outboundfeeds/rss/"],
  ["Siam Blockchain", "https://siamblockchain.com/feed/"],
  ["Cointelegraph Memecoin", "https://cointelegraph.com/rss/tag/memecoin", true], // true = ทุกข่าวในฟีดเป็นเรื่องมีม
  ["crypto.news", "https://crypto.news/feed/"],
];
const MEME_CATS = ["Launchpad", "Telegram Bot", "Trading App"];
const MEME_COINS = { "Solana": "solana-meme-coins", "BSC": "four-meme-ecosystem", "Base": "base-meme-coins", "Robinhood Chain": "robinhood-chain-meme", "Tron": "tron-meme" };
const E = process.env, LL = E.CF_LLAMA || "https://api.llama.fi", ST = E.CF_STABLE || "https://stablecoins.llama.fi", CG = E.CF_GECKO || "https://api.coingecko.com";
const OLD = (E.SITE_URL || "").replace(/\/?$/, "/"), OUT = new URL("../site/", import.meta.url);

const wait = ms => new Promise(r => setTimeout(r, ms));
async function get(url, as = "json", tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: { "user-agent": "ChainFlowSpace/1.0 (RSS and data reader)" }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r[as]();
    } catch (e) { if (i >= tries) throw e; await wait(E.CF_FAST ? 10 : (e.message === "HTTP 429" ? 20000 : 4000) * i); } // โดนจำกัดความถี่ให้พักนานขึ้น
  }
}
const num = (...v) => v.every(Number.isFinite), log = [];
const old = async f => { if (!E.SITE_URL) return null; try { return await get(OLD + f + "?" + Date.now(), "json", 2); } catch { return null; } };
const [was, wasNews] = await Promise.all([old("data.json"), old("news.json")]);
const now = Date.now(), DX = {}, D = { apps: { ...was?.apps }, updated: now, at: { ...was?.at }, live: was?.live || null, dx: { ...was?.dx }, meme: { apps: { ...was?.meme?.apps }, coins: { ...was?.meme?.coins }, list: { ...was?.meme?.list } }, tv: { ...was?.tv }, prices: { ...was?.prices } };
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
    if (!num(...v) || v.some(n => n <= 0)) throw new Error("ตัวเลขไม่ครบ"); D.dx[c] = v.map(Math.round); DX[c] = x.protocols || [];
  });
  await part("tv " + c, async () => {
    const a = await get(`${LL}/v2/historicalChainTvl/${id}`), z = a.at(-1);
    const ago = n => { const t = z.date - n * 86400, b = a.slice(-60).reduce((p, q) => Math.abs(q.date - t) < Math.abs(p.date - t) ? q : p); return +((z.tvl / b.tvl - 1) * 100).toFixed(2); };
    const v = [Math.round(z.tvl), ago(1), ago(7), ago(30)]; if (!num(...v) || !v[0]) throw new Error("ตัวเลขไม่ครบ"); D.tv[c] = v;
  });
}
// ตัวเลขของ dApp แต่ละตัวในรายชื่อ dapps.json
const R = JSON.parse(await readFile(new URL("dapps.json", import.meta.url), "utf8")), Q = "?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true";
let PROT = null;
await part("protocols", async () => { PROT = await get(LL + "/protocols"); if (!Array.isArray(PROT) || PROT.length < 1000) { PROT = null; throw new Error("รายชื่อไม่ครบ"); } });
if (PROT) for (const c of CHAINS) await part("apps " + c, async () => {
  const id = encodeURIComponent(c), key = c === "BSC" ? "Binance" : c;
  // ใช้เฉพาะ API ฟรีของ DefiLlama (จำนวนผู้ใช้งานไม่อยู่ในรายการฟรี จึงไม่ดึงและไม่เผยแพร่)
  const F = await get(`${LL}/overview/fees/${id}${Q}`).then(x => x.protocols || []).catch(e => { log.push(`fees ${c}: ${e.message}`); return []; });
  // แอปมีม = แท่นออกเหรียญและบอตเทรด นับจากค่าธรรมเนียมที่ผู้ใช้จ่ายบนเชนนี้
  if (F.length) {
    const M = F.filter(p => MEME_CATS.includes(p.category) || p.displayName === "pump.fun Mobile App");
    const tot = k => M.reduce((s, p) => s + (Number(p[k]) || 0), 0), w = tot("total7d"), prev = tot("total14dto7d");
    D.meme.apps[c] = { at: now, d: Math.round(tot("total24h")), w: Math.round(w), t: prev > 0 ? +((w / prev - 1) * 100).toFixed(1) : null,
      top: M.filter(p => p.total24h >= 1000).sort((a, b) => b.total24h - a.total24h).slice(0, 3).map(p => [p.displayName || p.name, Math.round(p.total24h)]) };
  }
  const pick = (l, n) => l.filter(p => n.includes(p.displayName) || n.includes(p.name)), sum = (l, f) => l.reduce((s, p) => s + (Number(f(p)) || 0), 0), out = {};
  const week = l => { const a = sum(l, p => p.total7d), b = sum(l, p => p.total14dto7d); return b > 0 && a > 0 ? +((a / b - 1) * 100).toFixed(1) : null; };
  for (const a of R[c]) {
    const t = pick(PROT, a.P), v = pick(DX[c] || [], a.V), f = pick(F, a.V), m = {};
    const tvl = sum(t, p => p.chainTvls?.[key]); if (tvl > 0) { m.t = Math.round(tvl); const w = t.filter(p => p.chainTvls?.[key] > 0 && Number.isFinite(p.change_7d)); if (w.length) m.t7 = +(sum(w, p => p.chainTvls[key] * p.change_7d) / sum(w, p => p.chainTvls[key])).toFixed(1); }
    const vol = sum(v, p => p.total24h), fee = sum(f, p => p.total24h);
    if (vol > 1e5) { m.v = Math.round(vol); if (["dex", "fun", "oracle"].includes(a.z)) m.v7 = week(v); }
    if (fee > 0) { m.f = Math.round(fee); m.f7 = week(f); if (["race", "fun", "oracle"].includes(a.z)) m.by = "f"; }
    for (const k in m) if (m[k] == null) delete m[k];
    out[a.n] = m;
  }
  if (!Object.values(out).some(m => m.t)) throw new Error("ไม่มีตัวเลข"); D.apps[c] = out;
});
// ค่ารอบก่อนอาจยังมีจำนวนผู้ใช้ค้างอยู่ ต้องลบออกก่อนเผยแพร่
for (const l of Object.values(D.apps)) for (const m of Object.values(l)) delete m.u;
// หมวดเหรียญมีมของ CoinGecko มีเฉพาะบางเชน (BSC มีแค่เหรียญจาก Four.meme)
await part("meme coins", async () => {
  const l = await get(`${CG}/api/v3/coins/categories`), out = {};
  for (const [c, id] of Object.entries(MEME_COINS)) {
    const x = l.find(y => y.id === id);
    if (x && x.market_cap > 0 && num(x.market_cap_change_24h, x.volume_24h)) out[c] = { mc: Math.round(x.market_cap), p: +x.market_cap_change_24h.toFixed(2), v: Math.round(x.volume_24h) };
  }
  if (!Object.keys(out).length) throw new Error("ว่าง"); D.meme.coins = out;
});
await part("price", async () => {
  const p = await get(`${CG}/api/v3/simple/price?vs_currencies=usd&include_market_cap=true&ids=${COINS.join(",")}`), out = {};
  for (const k in p) if (p[k].usd_market_cap) out[k] = { price: p[k].usd, mc: Math.round(p[k].usd_market_cap) };
  if (!Object.keys(out).length) throw new Error("ว่าง"); D.prices = { ...D.prices, ...out };
});
// เหรียญมีมที่มีวอลลุ่มสูงสุดของแต่ละเชน (วอลลุ่มรวมทุกกระดานเทรด) เว้นจังหวะกันโดนจำกัดความถี่
for (const [c, id] of Object.entries(MEME_COINS)) await part("coins " + c, async () => {
  await wait(E.CF_FAST ? 10 : 7000);
  const l = await get(`${CG}/api/v3/coins/markets?vs_currency=usd&category=${id}&order=volume_desc&per_page=5&page=1`);
  const out = l.filter(x => x.total_volume > 0).map(x => ({ id: x.id, n: x.name, s: String(x.symbol).toUpperCase(), v: Math.round(x.total_volume), p: Number.isFinite(x.price_change_percentage_24h) ? +x.price_change_percentage_24h.toFixed(1) : null }));
  if (!out.length) throw new Error("ว่าง"); D.meme.list[c] = out;
});
const feeds = {}, memeUrls = new Set(), got = (await Promise.all(FEEDS.map(async ([n, u, all]) => {
  try { const l = parse(await get(u, "text", 2), n); if (!l.length) throw new Error("ไม่มีข่าว"); feeds[n] = "ok"; if (all) for (const i of l) { i.meme = 1; memeUrls.add(i.url); } return l; } catch (e) { feeds[n] = e.message; log.push(`ข่าว ${n}: ${e.message}`); return []; }
}))).flat();
// คำแปลไทยที่ทำไว้แล้วในรอบก่อนใช้ต่อได้เลย ข่าวใหม่ส่งต่อให้ scripts/translate.mjs
const done = new Map((wasNews?.items || []).map(i => [i.url, i]));
for (const i of got) { const w = done.get(i.url); if (w?.th && w.title === i.title) i.th = w.th; if (w?.tried) i.tried = w.tried; }
const items = merge([...got, ...(wasNews?.items || [])]);
// ติดป้ายข่าวมีม และจับคู่กับเหรียญที่วอลลุ่มเข้า
for (const i of items) {
  const hit = [];
  for (const [c, l] of Object.entries(D.meme.list)) for (const x of l) if (mentions(i.title, x.n, x.s)) { hit.push(x.id); i.chains[c] ||= 2; }
  if (hit.length) i.coins = hit; else delete i.coins;
  if (hit.length || memeUrls.has(i.url) || isMeme(i.title)) i.meme = 1;
}
const todo = [...items].sort((a, b) => (b.meme || 0) - (a.meme || 0) || b.t - a.t).filter(i => !i.th && (i.tried || 0) < 2 && !/[\u0E00-\u0E7F]{4}/.test(i.title)).slice(0, 24).map(i => ({ url: i.url, title: i.title, desc: i.desc || "" }));
for (const i of items) delete i.desc; // ไม่เผยแพร่เนื้อหาจากต้นฉบับ เก็บแค่หัวข้อกับลิงก์
const news = { updated: got.length ? now : wasNews?.updated || 0, feeds, items };

if (!D.live && !Object.keys(D.dx).length && !Object.keys(D.tv).length) { console.error("ดึงข้อมูลไม่ได้เลย\n" + log.join("\n")); process.exit(1); }
await writeFile(new URL("data.json", OUT), JSON.stringify(D)); await writeFile(new URL("news.json", OUT), JSON.stringify(news));
await writeFile(new URL("../todo.json", import.meta.url), JSON.stringify(todo));
if (E.GITHUB_OUTPUT) await appendFile(E.GITHUB_OUTPUT, `todo=${todo.length}\n`);
console.log(`ข้อมูลสำเร็จ ${Object.values(D.at).filter(t => t === now).length}/${4 + CHAINS.length * 3 + Object.keys(MEME_COINS).length} ส่วน, ข่าว ${FEEDS.filter(f => feeds[f[0]] === "ok").length}/${FEEDS.length} สำนัก, รวม ${news.items.length} ข่าว, รอแปล ${todo.length}` + (log.length ? "\n" + log.join("\n") : ""));
