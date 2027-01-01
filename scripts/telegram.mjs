// สรุปเงิน stablecoin ไหลเข้าออกรายเชน แล้วส่งเข้าช่อง Telegram วันละครั้ง
// ไม่มี --send = แค่พิมพ์ข้อความตัวอย่าง ไม่ส่ง
const CHAINS = ["Ethereum", "Tron", "Solana", "BSC", "Hyperliquid L1", "Base", "Arbitrum", "Robinhood Chain", "Polygon"];
const E = process.env, LL = E.CF_LLAMA || "https://api.llama.fi", ST = E.CF_STABLE || "https://stablecoins.llama.fi";
export const SITE = "https://adenzz.github.io/chain-flow-space/";
export const BIG_X = 2, BIG_USD = 50e6; // ผิดปกติ = แรงกว่าปกติ 2 เท่าขึ้นไป และเกิน 50 ล้านดอลลาร์

async function get(url, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: { "user-agent": "ChainFlowSpace/1.0" }, signal: AbortSignal.timeout(30000) });
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.json();
    } catch (e) { if (i >= tries) throw e; await new Promise(r => setTimeout(r, 3000 * i)); }
  }
}

// series = [[เวลา(วินาที), ยอด], ...] เรียงจากเก่าไปใหม่
export function stats(series, nowSec = Date.now() / 1000) {
  const at = t => { let best = null; for (const p of series) if (best === null || Math.abs(p[0] - t) < Math.abs(best[0] - t)) best = p; return Math.abs(best[0] - t) <= 43200 ? best[1] : null; };
  const last = series.at(-1); if (!last || nowSec - last[0] > 2 * 86400) return null; // ข้อมูลเก่าเกินไป ไม่รายงาน
  const [t, now] = last, prev = at(t - 86400); if (!prev) return null;
  const typical = days => { // ขนาดการขยับต่อวันโดยเฉลี่ย (ไม่สนทิศ) ก่อนวันล่าสุด
    const m = [];
    for (let i = 1; i <= days; i++) { const a = at(t - i * 86400), b = at(t - (i + 1) * 86400); if (a != null && b != null) m.push(Math.abs(a - b)); }
    return m.length >= days * 0.8 ? m.reduce((s, x) => s + x, 0) / m.length : null;
  };
  const pct = days => { const a = at(t - days * 86400); return a ? (now / a - 1) * 100 : null; };
  const d = now - prev, x = v => v > 0 ? Math.abs(d) / v : null, x30 = x(typical(30)), x90 = x(typical(90));
  return { t, now, d, dp: (now / prev - 1) * 100, x30, x90, p30: pct(30), p90: pct(90), big: x30 >= BIG_X && Math.abs(d) >= BIG_USD };
}

const usd = v => { const a = Math.abs(v); return "$" + (a >= 1e9 ? (a / 1e9).toFixed(2) + "B" : a >= 1e6 ? (a / 1e6).toFixed(1) + "M" : (a / 1e3).toFixed(0) + "K"); };
const sign = v => (v >= 0 ? "+" : "-") + usd(v);
const pc = (v, n = 1) => v == null ? "ไม่มีข้อมูล" : (v >= 0 ? "+" : "") + v.toFixed(n) + "%";
const nm = c => c === "Hyperliquid L1" ? "Hyperliquid" : c === "BSC" ? "BNB Chain" : c;
const times = v => v == null ? "ไม่มีข้อมูล" : v.toFixed(1) + " เท่า";

// เชนที่ขึ้นบนสุด: เงินเข้ามากสุดเสมอ ตามด้วยเชนที่ผิดปกติ รวมไม่เกิน 3
export const pick = sorted => [...new Set([...(sorted[0]?.d > 0 ? [sorted[0]] : []), ...sorted.filter(r => r.big).sort((a, b) => b.x30 - a.x30)])].slice(0, 3);

export function message(rows, apps, missing, when = new Date()) {
  const day = when.toLocaleDateString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric" });
  const sorted = [...rows].sort((a, b) => b.d - a.d);
  const focus = pick(sorted);
  const out = [`📡 Chain Flow Space — ${day}`, "เงิน stablecoin เข้า/ออกแต่ละเชน (24 ชม.ล่าสุด)", "Data: DefiLlama https://defillama.com", ""];
  for (const r of focus) {
    const why = [r === sorted[0] && r.d > 0 ? "มากสุดวันนี้" : "", r.big ? "แรงผิดปกติ" : ""].filter(Boolean).join(" และ");
    out.push(`${r.d >= 0 ? "🟢" : "🔴"} ${nm(r.c)}: เงิน${r.d >= 0 ? "เข้า" : "ออก"}${why}`);
    out.push(`24 ชม.: ${sign(r.d)} (${pc(r.dp, 2)} ของยอดบนเชน)`);
    out.push(`แรงกว่าการขยับปกติต่อวัน: ${times(r.x30)} (เฉลี่ย 30 วัน), ${times(r.x90)} (เฉลี่ย 3 เดือน)`);
    out.push(`ยอดรวมตอนนี้ ${usd(r.now)} เทียบ 30 วันก่อน ${pc(r.p30)} เทียบ 3 เดือนก่อน ${pc(r.p90)}`);
    if (apps[r.c]?.length) out.push("แอปที่เก็บค่าธรรมเนียมสูงสุดบนเชนนี้: " + apps[r.c].map(a => `${a[0]} (${usd(a[1])})`).join(", "));
    out.push("");
  }
  out.push("ทุกเชน");
  for (const r of sorted) out.push(`${r.d >= 0 ? "▲" : "▼"} ${nm(r.c)} ${sign(r.d)}`);
  if (missing.length) out.push("ดึงข้อมูลไม่ได้รอบนี้: " + missing.map(nm).join(", "));
  out.push("", "แอปที่แสดงคือแอปที่คึกคัก ไม่ได้แปลว่าเงินก้อนนี้ไหลเข้าแอปนั้น", "ไม่ใช่คำแนะนำการลงทุน", SITE);
  return out.join("\n");
}

// เลขช่องที่คัดจาก Telegram Web บางรุ่นไม่มี -100 นำหน้า
export const chatId = s => { s = String(s).trim(); if (s.startsWith("@") || s.startsWith("-100")) return s; return "-100" + s.replace(/^-/, ""); };

async function main() {
  const send = process.argv.includes("--send");
  const rows = [], missing = [], apps = {};
  for (const c of CHAINS) {
    try {
      const a = await get(`${ST}/stablecoincharts/${encodeURIComponent(c)}`);
      const s = stats(a.map(p => [Number(p.date), Number(p.totalCirculating?.peggedUSD)]).filter(p => Number.isFinite(p[0]) && p[1] > 0));
      if (s) rows.push({ c, ...s }); else missing.push(c);
    } catch (e) { missing.push(c); console.log(`${c}: ${e.message}`); }
  }
  if (rows.length < 5) throw new Error("ข้อมูลไม่พอ ไม่ส่ง");
  const top = [...rows].sort((a, b) => b.d - a.d);
  for (const r of pick(top)) {
    try {
      const x = await get(`${LL}/overview/fees/${encodeURIComponent(r.c)}?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true`);
      apps[r.c] = (x.protocols || []).filter(p => !/stablecoin|chain|builder|mev/i.test(p.category || "") && p.total24h > 0)
        .sort((a, b) => b.total24h - a.total24h).slice(0, 3).map(p => [p.displayName || p.name, p.total24h]);
    } catch (e) { console.log(`fees ${r.c}: ${e.message}`); }
  }
  const text = message(rows, apps, missing);
  console.log(text);
  if (!send) return console.log("\n(โหมดตัวอย่าง ไม่ได้ส่ง)");
  if (!E.TELEGRAM_BOT_TOKEN || !E.TELEGRAM_CHAT_ID) throw new Error("ยังไม่ได้ใส่ TELEGRAM_BOT_TOKEN หรือ TELEGRAM_CHAT_ID ใน GitHub Secrets");
  // ห้ามพิมพ์ URL ออกมา เพราะมีกุญแจอยู่ข้างใน
  let r;
  try {
    r = await fetch(`https://api.telegram.org/bot${E.TELEGRAM_BOT_TOKEN.trim()}/sendMessage`, { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: chatId(E.TELEGRAM_CHAT_ID), text, link_preview_options: { is_disabled: true } }), signal: AbortSignal.timeout(30000) });
  } catch { throw new Error("ติดต่อ Telegram ไม่ได้"); }
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error("Telegram ไม่รับข้อความ: " + (j.description || r.status));
  console.log("ส่งแล้ว");
}
if (process.argv[1]?.endsWith("telegram.mjs")) await main();
