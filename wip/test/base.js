const {chromium}=require('playwright');const L=require('./lib');
(async()=>{const s=await L.serve(8801);const b=await chromium.launch();const errs=[];
const ctx=await b.newContext({viewport:{width:1360,height:860}});await L.cdn(ctx);const p=await ctx.newPage();L.errs(p,errs);
await p.goto('http://localhost:8801/');await p.waitForTimeout(2000);
for(const r of ['home','upload','digest','checklist','exam','plan','practice','quick','summaries','review','news','ask','settings','summarize','leg/civil','subject/civil-01']){errs.push('--'+r);await p.goto('http://localhost:8801/#'+r);await p.waitForTimeout(700);if(['home','digest','settings','leg/civil','plan'].includes(r))await p.screenshot({path:'../shots/base-'+r.replace('/','-')+'.png'});}
const m=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await L.cdn(m);const q=await m.newPage();L.errs(q,errs);await q.goto('http://localhost:8801/');await q.waitForTimeout(1500);await q.screenshot({path:'../shots/base-m.png'});
console.log(errs.join('\n'));await b.close();s.close()})();
