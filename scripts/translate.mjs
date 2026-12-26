// แปลข่าวใหม่ใน todo.json แล้วเขียนกลับลง site/news.json หยุดเมื่อครบเวลาที่กำหนด ที่เหลือทำต่อรอบหน้า
import { readFile, writeFile } from "node:fs/promises";
import { translate } from "./thai.mjs";
const MODEL = process.env.THAI_MODEL || "gemma4:e4b", LIMIT = Date.now() + 7 * 60e3;
const at = f => new URL("../" + f, import.meta.url), news = JSON.parse(await readFile(at("site/news.json"), "utf8")), todo = JSON.parse(await readFile(at("todo.json"), "utf8"));
const by = new Map(news.items.map(i => [i.url, i])); let ok = 0, n = 0;
for (const t of todo) {
  if (Date.now() > LIMIT) break;
  const i = by.get(t.url); if (!i) continue; n++;
  try { const r = await translate(t, MODEL); if (r.th) { i.th = r.th; delete i.tried; ok++; } else { i.tried = (i.tried || 0) + 1; console.log(`ทิ้ง (${r.bad}): ${t.title}`); } }
  catch (e) { console.log("ผิดพลาด:", e.message); if (/HTTP|fetch/.test(e.message)) break; }
}
await writeFile(at("site/news.json"), JSON.stringify(news));
console.log(`แปลสำเร็จ ${ok}/${n} ข่าว เหลือ ${todo.length - n}`);
