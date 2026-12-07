// S8 attack: framed sandboxed page, keyboard-only. Tab order, Enter start, focus state before/after activation.
const SDK='/Volumes/My Shared Files/claude/console-workspace/itch-io-console-kit/src';
const KIT='/Volumes/My Shared Files/claude/console-workspace/itch-io-gb-kit';
const { chromium } = await import(KIT+'/node_modules/@playwright/test/index.mjs');
const { startCrossOrigin } = await import(SDK+'/tests/browser/lib/cross-origin.mjs');
const file = KIT+'/dist/single-file/one-hundred-squares.html';
async function run(label, sandbox, scenario){
  const srv = await startCrossOrigin({ file, sandbox });
  const b = await chromium.launch(); const page = await (await b.newContext({viewport:{width:900,height:800}})).newPage();
  const errs=[]; page.on('console',m=>{ if(m.type()==='error'||m.type()==='warning') errs.push(m.text()); });
  await page.goto(srv.parentUrl); const fr = page.frameLocator('#game'); const frame = page.frames().find(f=>f.url().includes('game.html'));
  await frame.waitForFunction(()=>window.__consoleKit,null,{timeout:60000});
  const active = ()=>frame.evaluate(()=>({tag:document.activeElement?.tagName, act:document.activeElement?.dataset?.action||document.activeElement?.id, ua:navigator.userActivation.hasBeenActive}));
  const screen=()=>frame.evaluate(()=>window.__consoleKit.screen().name);
  const out={label, initial: await active()};
  await scenario({page,frame,active,screen,out});
  out.errs=errs; console.log(JSON.stringify(out)); await b.close(); await srv.close();
}
for (const sb of ['allow-scripts','allow-scripts allow-same-origin allow-popups allow-forms allow-pointer-lock allow-downloads']) {
 // A: keyboard only, never click: focus parent iframe via Tab, press Enter
 await run('A tab-into-iframe then Enter '+sb.length, sb, async({page,frame,active,screen,out})=>{
   await page.keyboard.press('Tab'); out.afterTab=await active();
   await page.keyboard.press('Tab'); out.afterTab2=await active();
   await page.keyboard.press('Shift+Tab'); out.afterShiftTab=await active();
   await page.keyboard.press('Enter'); await page.waitForTimeout(800); out.screenAfterEnter=await screen(); out.afterEnter=await active();
 });
 // B: click starts; then keyboard play
 await run('B click then arrows '+sb.length, sb, async({page,frame,active,screen,out})=>{
   await page.mouse.click(300,300); await page.waitForTimeout(800); out.screenAfterClick=await screen();
   const h0=await frame.evaluate(()=>window.__consoleKit.frameHash()); await page.keyboard.press('ArrowRight'); await page.keyboard.press('x'); await page.waitForTimeout(500);
   out.keysChange = h0 !== await frame.evaluate(()=>window.__consoleKit.frameHash());
 });
 // C: press a key (not Tab) with iframe focused programmatically via click on parent-body outside? use keyboard after clicking about? skip
 // D: after a click on the About button (activation) then Escape then focusStart? Tab through the start screen after activation
 await run('D mouse move only then Tab order '+sb.length, sb, async({page,frame,active,screen,out})=>{
   await page.keyboard.press('Tab'); const seq=[]; for(let i=0;i<5;i++){ await page.keyboard.press('Tab'); seq.push(await active()); } out.tabSeq=seq;
 });
}
