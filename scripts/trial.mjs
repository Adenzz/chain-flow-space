// ทดลอง: ดูข้อมูลมีมที่ได้จริง และหมวดของแอปใน DefiLlama
import { readFileSync } from "node:fs";
const D = JSON.parse(readFileSync("site/data.json"));
console.log("@@DATA", JSON.stringify(D));
for (const c of ["Ethereum", "Solana", "BSC", "Base"]) {
  const x = await (await fetch(`https://api.llama.fi/overview/fees/${c}?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true`)).json();
  const k = {}; for (const p of x.protocols || []) if (p.total24h > 0) (k[p.category] ||= []).push(p);
  for (const n in k) if (/launch|bot|trading|meme|wallet|interface/i.test(n)) console.log("@@", c, "|", n, "|", k[n].sort((a, b) => b.total24h - a.total24h).slice(0, 8).map(p => `${p.displayName}=${Math.round(p.total24h / 1e3)}k`).join(", "));
}
