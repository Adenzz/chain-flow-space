// อ่าน RSS และจับคู่ข่าวกับเชน
const KEEP = 31 * 864e5;

// คำที่ใช้จับคู่ข่าวกับเชน (ตัวพิมพ์ใหญ่เล็กมีผลเมื่อไม่มี i ท้ายสุด)
const MATCH = {
  "Ethereum": [/\bethereum\b|อีเธอเรียม/i, /\bETH\b/, /\bEther\b/],
  "Tron": [/\bTRON\b|\bTron\b/, /\bTRX\b/, /justin sun/i],
  "Solana": [/\bsolana\b|โซลานา/i, /\bSOL\b/, /pump\.fun|pumpswap/i],
  "BSC": [/\bBNB\b/, /\bBSC\b/, /binance smart chain|pancakeswap|four\.meme/i],
  "Hyperliquid L1": [/hyperliquid/i, /\bHYPE\b/],
  "Base": [/\bBase (chain|network|blockchain|app|mainnet|ecosystem|layer|L2|token)\b/i, /\b(on|to|from|via) Base\b(?! (of|for|case|rate|level))/, /coinbase['’]s (layer|L2|base)|\baerodrome\b/i],
  "Arbitrum": [/\barbitrum\b/i, /\bARB\b/],
  "Robinhood Chain": [/robinhood chain/i, /robinhood['’]?s? (layer|L2|blockchain|network)/i],
  "Polygon": [/\bpolygon\b/i, /\bPOL\b/, /\bagglayer\b/i],
};
// ข่าวที่น่าจะเกี่ยวกับเงินหรือการใช้งานบนเชน ให้ขึ้นก่อน
const MONEY = /stablecoin|usdt|usdc|tether|circle|inflow|outflow|\btvl\b|defi|\bdex\b|bridge|hack|exploit|breach|launch|upgrade|airdrop|etf|burn|mint|unlock|volume|stak|สเตเบิล|แฮก|เงินไหล|สเตก/i;

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—" };
const point = n => { try { return String.fromCodePoint(n); } catch { return ""; } };
const decode = s => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => point(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => point(+d)).replace(/&([a-z]+);/gi, (m, k) => ENT[k.toLowerCase()] ?? m);
const clean = s => decode(decode(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")).replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, "i")); return m ? m[1] : ""; };
function link(raw) {
  try { const u = new URL(clean(raw)); if (!/^https?:$/.test(u.protocol)) return ""; for (const k of [...u.searchParams.keys()]) if (/^utm_/.test(k)) u.searchParams.delete(k); return u.href; } catch { return ""; }
}
export function parse(xml, source, now = Date.now()) {
  return (xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || []).map(x => {
    const title = clean(tag(x, "title")).slice(0, 220), url = link(tag(x, "link")), t = Date.parse(clean(tag(x, "pubDate")));
    const desc = clean(tag(x, "description")).slice(0, 700), chains = {};
    for (const [n, rs] of Object.entries(MATCH)) {
      const inTitle = rs.some(r => r.test(title)), inDesc = rs.some(r => r.test(desc));
      if (inTitle || inDesc) chains[n] = (inTitle ? 3 : 1) + (MONEY.test(title) ? 1 : 0);
    }
    return { title, desc, url, source, t, chains };
  }).filter(i => i.title && i.url && i.t > now - KEEP && i.t < now + 36e5);
}

// รวมข่าวใหม่กับข่าวเดิม ตัดข่าวซ้ำและข่าวเก่ากว่า 31 วัน
export function merge(list) {
  const seen = new Set(), key = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  return list.filter(i => i.t > Date.now() - KEEP && Object.keys(i.chains).length).sort((a, b) => b.t - a.t).filter(i => {
    const k = key(i.title); if (seen.has(i.url) || seen.has(k)) return false; seen.add(i.url); seen.add(k); return true;
  }).slice(0, 1500);
}
