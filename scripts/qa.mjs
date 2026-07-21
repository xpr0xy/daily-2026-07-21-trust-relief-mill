import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const base=process.env.BASE_URL||'http://127.0.0.1:4173';
const out=path.resolve('captures');await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
const faults=[];
const watch=page=>{page.on('console',m=>{if(m.type()==='error')faults.push(`console: ${m.text()}`)});page.on('pageerror',e=>faults.push(`page: ${e.message}`));};

async function dimensions(page,w,h){const v=await page.evaluate(()=>({w:innerWidth,h:innerHeight,scroll:document.documentElement.scrollWidth}));if(v.w!==w||v.h!==h)throw new Error(`viewport ${v.w}x${v.h}`);if(v.scroll>w+1)throw new Error(`horizontal overflow ${v.scroll}>${w}`);}
async function targets(page){const small=await page.locator('button,input,select').evaluateAll(els=>els.map(e=>{const r=e.getBoundingClientRect();return {label:e.getAttribute('aria-label')||e.textContent?.trim(),w:r.width,h:r.height}}).filter(x=>x.w<44||x.h<44));if(small.length)throw new Error(`small targets ${JSON.stringify(small)}`);}
async function grab(page,label,selector,check){const p=page.waitForEvent('download');await page.locator(selector).click();const d=await p;const file=path.join(out,`qa-${label}-${d.suggestedFilename()}`);await d.saveAs(file);const b=await readFile(file);check(b);}

const desktop=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1,acceptDownloads:true});watch(desktop);await desktop.goto(base,{waitUntil:'networkidle'});await desktop.evaluate(()=>localStorage.clear());await desktop.reload({waitUntil:'networkidle'});await dimensions(desktop,1600,900);await desktop.waitForTimeout(3800);await desktop.evaluate(()=>{document.activeElement instanceof HTMLElement&&document.activeElement.blur();scrollTo(0,0)});await desktop.screenshot({path:path.join(out,'hero.png')});
const size=await desktop.evaluate(()=>({w:innerWidth,h:innerHeight,title:document.title}));if(size.title!=='Trust Relief Mill')throw new Error('wrong app');
const before=await desktop.locator('main').getAttribute('data-geometry-signature');await desktop.locator('[data-control=latency]').press('ArrowRight');const after=await desktop.locator('main').getAttribute('data-geometry-signature');if(before===after)throw new Error('latency control did not change geometry signature');
const relay=desktop.getByRole('button',{name:/Relay 1/});const pressed=await relay.getAttribute('aria-pressed');await relay.focus();await relay.press('Space');if(await relay.getAttribute('aria-pressed')===pressed)throw new Error('relay keyboard toggle failed');
await desktop.reload({waitUntil:'networkidle'});if(await desktop.getByRole('button',{name:/Relay 1/}).getAttribute('aria-pressed')===pressed)throw new Error('localStorage did not persist relay state');
await grab(desktop,'stl','button:text-is("STL")',b=>{const s=b.toString();if(!s.includes('solid trust_relief')||!s.includes('facet normal'))throw new Error('invalid STL')});
await grab(desktop,'svg','button:text-is("SVG")',b=>{if(!b.toString().includes('<svg xmlns='))throw new Error('invalid SVG')});
await grab(desktop,'png','button:text-is("PNG")',b=>{if(b.length<10000||!b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))throw new Error('invalid PNG')});
await grab(desktop,'json','button:text-is("JSON")',b=>{const j=JSON.parse(b.toString());if(!j.routes?.length)throw new Error('invalid JSON')});
await targets(desktop);

const mobile=await browser.newPage({viewport:{width:375,height:812},deviceScaleFactor:1});watch(mobile);await mobile.goto(base,{waitUntil:'networkidle'});await mobile.evaluate(()=>localStorage.clear());await mobile.reload({waitUntil:'networkidle'});await dimensions(mobile,375,812);await targets(mobile);const clipped=await mobile.locator('header strong, .hardware span, .export-magazine button, .relay-bank button').evaluateAll(els=>els.map(e=>({t:e.textContent?.trim(),sw:e.scrollWidth,cw:e.clientWidth,sh:e.scrollHeight,ch:e.clientHeight})).filter(x=>x.sw>x.cw+1||x.sh>x.ch+2));if(clipped.length)throw new Error(`text cutoff ${JSON.stringify(clipped)}`);await mobile.waitForTimeout(3800);await mobile.evaluate(()=>{document.activeElement instanceof HTMLElement&&document.activeElement.blur();scrollTo(0,0)});await mobile.screenshot({path:path.join(out,'mobile.png')});
await desktop.close();await mobile.close();await browser.close();
if(faults.length)throw new Error(faults.join('\n'));
console.log(JSON.stringify({pass:true,desktop:size,mobile:'375x812',hero:'captures/hero.png',faults:0,exports:['STL','SVG','PNG','JSON']},null,2));
