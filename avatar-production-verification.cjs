const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');
const origin = 'https://akshayksharmaofficial.github.io';
const routes = ['/', '/quiz/', '/quiz/phishing-and-fake-websites/', '/quiz/daily-2026-12-09/', '/cyber-news/', '/verify/'];
(async()=>{
 const expected=fs.readFileSync('cyberguru/public/avatar-preview/widget.js');
 const expectedPhoto=fs.readFileSync('cyberguru/public/avatar-preview/assistant.webp');
 let ready=false;
 for(let i=0;i<32;i++){
   try {
     const files=await Promise.all(['cyberguru.js','assistant.webp'].map(name=>fetch(origin+'/assets/'+name+'?avatar-check='+Date.now(),{signal:AbortSignal.timeout(10000)})));
     const bytes=await Promise.all(files.map(async f=>Buffer.from(await f.arrayBuffer())));
     if(files.every(f=>f.ok)&&bytes[0].equals(expected)&&bytes[1].equals(expectedPhoto)){ready=true;break;}
   } catch (error) { console.log('Publication check:',error.message); }
   await new Promise(r=>setTimeout(r,10000));
 }
 assert(ready,'Published assets did not match approved staging bytes');
 const browser=await chromium.launch();
 try {
 for(const width of [390,1366]){
   const context=await browser.newContext({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390});
   for(const route of routes){
     const page=await context.newPage();
     const url=origin+route+'?avatar-check='+Date.now();
     assert((await page.goto(url,{waitUntil:'domcontentloaded'})).ok(),url);
     const dock=page.locator('.dock');
     await dock.waitFor({state:'attached'});
     const launcher=dock.getByRole('button',{name:'Open CyberGuru AI'});
     await launcher.click({timeout:65000});
     const panel=page.locator('.panel');
     const position=await panel.evaluate(el=>{
       const r=el.getBoundingClientRect();
       return {topLayer:el.matches(':popover-open'),fits:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,portrait:el.getRootNode().querySelector('.portrait img').naturalWidth};
     });
     assert(position.topLayer&&position.fits&&position.portrait>0,JSON.stringify(position));
     const welcome=await panel.getByRole('log').textContent();
     assert(welcome.includes('Hello! नमस्ते 🙏')&&welcome.includes('बताइए, मैं आपकी क्या सहायता कर सकता हूँ?'));
     await panel.getByRole('button',{name:'Close chat'}).click();
     if(width===390){
       const menu=page.locator('#menu-toggle');
       await menu.click({timeout:8000});
       assert(await dock.evaluate(el=>el.getRootNode().host.hidden),'Launcher should yield to the menu');
     }
     console.log(JSON.stringify({route,width,position,welcome:true,mobileMenu:width===390?'clear':'not applicable'}));
     await page.close();
   }
   await context.close();
 }
 console.log('12 live browser checks passed; both assets match staging byte for byte.');
 } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
