import {readFile} from "node:fs/promises";const R=JSON.parse(await readFile("scripts/dapps.json"));
const g=async u=>{for(let i=0;i<3;i++){const r=await fetch(u);if(r.ok)return r.json();await new Promise(r=>setTimeout(r,3000))}throw new Error(u)},L="https://api.llama.fi",Q="?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true";
const P=await g(L+"/protocols"),host=u=>{try{return new URL(u).hostname.replace(/^(www|app|swap)\./,"")}catch{return""}};
console.log("@@ NAMES",P.filter(p=>/veranta|avantis|trade\[|gains|zora|virtuals|cowswap/i.test(p.name)).map(p=>p.name+" "+p.url).join(" | "));
for(const c in R){const e=encodeURIComponent(c),k=c==="BSC"?"Binance":c;const [D,F,A]=await Promise.all(["dexs","fees","active-users"].map(x=>g(`${L}/overview/${x}/${e}${Q}`).then(d=>d.protocols||[]).catch(()=>[])));
 const f=(l,n)=>l.filter(p=>n.includes(p.displayName)||n.includes(p.name));
 for(const a of R[c]){const t=P.filter(p=>a.P.includes(p.name)),d=f(D,a.V),fe=f(F,a.V),u=f(A,a.U),ok=t.some(p=>host(p.url)===host(a.url));
  console.log("@@",c,"|",a.n,"|",!a.url?"NOLINK":ok?"OK":"DIFF "+t.map(p=>p.url),"| tvl",t.reduce((s,p)=>s+(p.chainTvls[k]||0),0)/1e6|0,"vol",d.reduce((s,p)=>s+(p.total24h||0),0)/1e6|0,"fee",fe.reduce((s,p)=>s+(p.total24h||0),0)/1e3|0,"k users",u.map(p=>p.total24h).join())}}
for(const u of ["https://gains.trade","https://www.veranta.xyz","https://app.hyperswap.exchange","https://app.meteora.ag","https://kyberswap.com","https://kittenswap.finance","https://www.usefelix.xyz"])try{const r=await fetch(u,{signal:AbortSignal.timeout(12000),headers:{"user-agent":"Mozilla/5.0"}});console.log("@@ URL",u,r.status,new URL(r.url).hostname,((await r.text()).match(/<title[^>]*>([^<]*)/i)||[])[1]?.slice(0,60))}catch(e){console.log("@@ URL",u,e.message)}
