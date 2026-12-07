// Independent check: build both ROMs, load from file:// with network blocked, compare with Node adapter, take screenshots.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const SDK='/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit/src';
const KIT='/Volumes/My Shared Files/claude/console-workspace/itch-io-gb-kit';
const OUT=process.argv[2];
const { loadKit } = await import(SDK+'/kit/load-kit.mjs');
const { buildSingleFile } = await import(SDK+'/build/single-file.mjs');
const { chromium } = await import(KIT+'/node_modules/@playwright/test/index.mjs');
const { kit } = await loadKit({ kitFile: KIT+'/src/kit.mjs', command: 'gb-itch', root: KIT });
const fnv=(rgba)=>{ let h=0x811c9dc5; for(let i=0;i<rgba.length;i+=4){ for(let k=0;k<3;k++){ h^=rgba[i+k]; h=Math.imul(h,0x01000193)>>>0; } } return h>>>0; };
const roms = { gbc: KIT+'/example/squares.gbc', gb: KIT+'/src/tests/fixtures/game-dmg/squares.gb' };
const report = {};
for (const [name, romPath] of Object.entries(roms)) {
  const dir = path.join(OUT,name); fs.mkdirSync(dir+'/game',{recursive:true});
  const cfg = JSON.parse(fs.readFileSync(KIT+'/example/build-config.json','utf8')); cfg.rom=null;
  fs.writeFileSync(dir+'/game/build-config.json', JSON.stringify(cfg,null,2));
  fs.copyFileSync(romPath, dir+'/game/'+path.basename(romPath));
  const built = buildSingleFile({ root: KIT, gameDir: dir+'/game', kit });
  const html = dir+'/page.html'; fs.writeFileSync(html, built.html);
  console.log(name,'built',built.html.length,'bytes');
  // Node side: script: run N frames no input, then press start at frame 500 hold 10 frames, etc. checkpoints
  const all={};
  { const a = await kit.createAdapter(); await a.load(new Uint8Array(fs.readFileSync(romPath)));
    for(let f=1; f<=900; f++){ if(f===500) a.button(1,'start',true); if(f===510) a.button(1,'start',false); a.frame(); all[f]=fnv(a.pixels()); } }
  const nodeHash=all;
  // page side: use hooks
  const browser = await chromium.launch(); const ctx = await browser.newContext({viewport:{width:1280,height:900}}); const page = await ctx.newPage();
  const reqs=[]; await page.route('**/*', r=>{ const u=r.request().url(); if(u.startsWith('file://')||u.startsWith('data:')||u.startsWith('blob:')){ if(!u.startsWith('file://'+html)&&!u.startsWith('file://')) reqs.push(u); r.continue(); } else { reqs.push(u); r.abort(); } });
  const errs=[]; page.on('console',m=>{ if(m.type()==='error') errs.push(m.text()); }); page.on('pageerror',e=>errs.push(String(e)));
  await page.goto(pathToFileURL(html).href);
  await page.waitForFunction(()=>window.__consoleKit, null, {timeout:60000});
  console.log(name,'hooks',await page.evaluate(()=>Object.keys(window.__consoleKit).join(',')));
  await page.screenshot({path:`${dir}/start.png`});
  await page.waitForFunction(()=>window.__consoleKit.screen().frames>=1,null,{timeout:90000}).catch(e=>console.log('no frames wait',e.message.slice(0,80)));
  console.log(name,'screen',JSON.stringify(await page.evaluate(()=>window.__consoleKit.screen())));
  report[name]={nodeHash,reqs,errs,built:built.html.length};
  const rows=[]; let flat=true;
  const f0 = await page.evaluate(()=>window.__consoleKit.screen().frames);
  await page.evaluate(()=>window.__consoleKit.startGame());
  for (const target of [60,300,499,520,700,900]) {
    // advance to target frames
    let cur = await page.evaluate(()=>window.__consoleKit.advanceFrame(0));
    cur = await page.evaluate(()=>window.__consoleKit.screen().frames);
    while (cur < target) { const step=Math.min(target-cur, 1); if (cur===500-1) {} 
      if (cur+1===500) await page.evaluate(()=>window.__consoleKit.press('start'));
      if (cur+1===510) await page.evaluate(()=>window.__consoleKit.release('start'));
      cur = await page.evaluate(()=>{ window.__consoleKit.advanceFrame(1); return window.__consoleKit.screen().frames; }); }
    const h = await page.evaluate(()=>window.__consoleKit.frameHash());
    rows.push({target,frames:cur,page:h,node:nodeHash[cur],match:h===nodeHash[cur]});
  }
  console.log(name,'startFrames',f0,'parity',JSON.stringify(rows));
  await page.screenshot({path:`${dir}/paused-900.png`});
  await page.evaluate(()=>window.__consoleKit.resume());
  const info = await page.evaluate(()=>{ const c=document.querySelector('canvas'); const r=c.getBoundingClientRect(); return {w:c.width,h:c.height,cw:r.width,ch:r.height}; });
  console.log(name,'canvas',JSON.stringify(info), 'ratio', (info.cw/info.ch).toFixed(4));
  // two screenshots to prove change
  const h1=await page.evaluate(()=>window.__consoleKit.frameHash()); await page.waitForTimeout(1500); const h2=await page.evaluate(()=>window.__consoleKit.frameHash());
  console.log(name,'live hashes',h1,h2);
  await page.screenshot({path:`${dir}/later.png`});
  console.log(name,'requests',JSON.stringify(reqs),'errors',JSON.stringify(errs));
  await browser.close();
}
fs.writeFileSync(OUT+'/report.json',JSON.stringify(report,null,1));
