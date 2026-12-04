
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';

const origin='https://akshayksharmaofficial.github.io';
const endpoint='https://certificate-test.invalid/api';
const id='AKS-20261204-0000A901';
const draft='premium-draft/';
const paths={
  '/verify/':['verify/index.html','text/html'],
  '/assets/verify.js':['assets/verify.js','application/javascript'],
  '/assets/certificate-verification.css':['assets/certificate-verification.css','text/css'],
  '/assets/NotoSansDevanagari-Regular.ttf':['assets/NotoSansDevanagari-Regular.ttf','font/ttf'],
};
const browser=await chromium.launch({channel:'chrome'});
const output='public/premium-floating';
await mkdir(output,{recursive:true});
try {
  const context=await browser.newContext({reducedMotion:'reduce'});
  let historical=false;
  await context.route(origin+'/**',async route=>{
    const rule=paths[new URL(route.request().url()).pathname];
    if(!rule)return route.continue();
    let body=await readFile(draft+rule[0]);
    if(rule[0]==='assets/verify.js') body=body.toString().replace(/https:\/\/script\.google\.com\/macros\/s\/[^"]+\/exec/,endpoint);
    await route.fulfill({body,contentType:rule[1]});
  });
  await context.route('https://script.google.com/**',route=>route.abort());
  await context.route(endpoint,route=>{
    const profile=historical?{}:{issuer:'CyberBharat',signatory:'Akshay Kumar Sharma',signatoryRole:'Founder, CyberBharat · Cyber Security Educator'};
    const reply=route.request().postData()===id?{status:200,body:{valid:true,id,name:'Synthetic Participant for Visual Review',quiz:'Cyber Safety for Students and Families',quizHi:'छात्रों और परिवारों के लिए साइबर सुरक्षा',score:18,total:20,pct:90,date:'2026-12-03T18:30:00Z',...profile}}:{status:404,body:{valid:false}};
    return route.fulfill({json:reply,headers:{'Access-Control-Allow-Origin':'*'}});
  });
  const page=await context.newPage();
  await page.goto(origin+'/verify/?id='+id);
  await page.locator('.cv-card').waitFor();
  assert.equal(await page.locator('.footer-credit').count(),0);
  assert.ok(await page.locator('.site-header').count() && await page.locator('.site-footer').count());
  assert.ok((await page.locator('.cv-signatory').innerText()).includes('Akshay Kumar Sharma'));
  assert.equal(await page.locator('.cv-signatory p').count(),2);
  assert.equal(await page.locator('.cv-stat').count(),2);
  assert.equal(await page.locator('.cv-id dd').innerText(),id);
  for(const lang of ['en','hi']){
    await page.locator('button[data-lang="'+lang+'"]').first().click();
    await page.waitForFunction(l=>document.documentElement.lang===l,lang);
    const fonts=await page.evaluate(async()=>{
      const loaded=await document.fonts.load('16px "Noto Sans Devanagari"','हिन्दी');
      await document.fonts.ready;
      return loaded.some(f=>f.status==='loaded');
    });
    assert.ok(fonts,'Hindi font not loaded');
    for(const theme of ['dark','mix','light']){
      await page.locator('[data-theme-set="'+theme+'"]').click();
      assert.equal(await page.locator('[data-theme-set="'+theme+'"]').getAttribute('aria-pressed'),'true');
      for(const [size,width] of [['desktop',1366],['mobile',390],['narrow-desktop',1280],['small-mobile',320]]){
        await page.setViewportSize({width,height:900});
        const layout=await page.evaluate(()=>{
          const rect=s=>document.querySelector(s).getBoundingClientRect();
          const sw=rect('#theme-switch'), brand=rect('.cv-brand'), actions=rect('.cv-actions');
          return {viewport:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,
            switchBeforeBrand:sw.bottom<=brand.top, buttons:[...document.querySelectorAll('.cv-actions button')].map(b=>b.getBoundingClientRect().width),
            actionWidth:actions.width, card:rect('.cv-card').toJSON(),
            nav:rect('.header-inner').toJSON(), footer:rect('.site-footer').toJSON()};
        });
        assert.ok(layout.scroll<=width,lang+' '+theme+' '+size+' document overflow '+layout.scroll);
        assert.ok(layout.card.left>=0&&layout.card.right<=width&&layout.nav.right<=width&&layout.footer.right<=width);
        const safe=await page.evaluate(()=>{
          window.scrollTo({top:0,behavior:'instant'});
          const s=document.querySelector('#theme-switch'), box=s.getBoundingClientRect();
          if(getComputedStyle(s).position!=='fixed'||Math.abs(innerWidth-box.right-16)>1||Math.abs(innerHeight-box.bottom-16)>1)return false;
          for(const action of document.querySelectorAll('.cv-actions button')){
            action.scrollIntoView({block:'center',behavior:'instant'});
            const a=action.getBoundingClientRect();
            if(a.bottom>s.getBoundingClientRect().top||!action.contains(document.elementFromPoint(a.right-10,a.top+a.height/2)))return false;
          }
          const before=scrollY;
          window.scrollTo({top:before>100?0:250,behavior:'instant'});
          return scrollY!==before && Math.abs(box.top-s.getBoundingClientRect().top)<1;
        });
        assert.ok(safe,'Fixed positioning or action clearance failed: '+lang+' '+theme+' '+size);
        await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
        if(width<=390) assert.ok(layout.buttons.every(w=>Math.abs(w-layout.actionWidth)<2),'Mobile buttons not full width');
        if(size==='desktop'||size==='mobile')await page.screenshot({path:output+'/'+lang+'-'+theme+'-'+size+'.png',fullPage:true,animations:'disabled'});
      }
    }
  }
  for(const theme of ['dark','mix','light']){
    await page.locator('[data-theme-set="'+theme+'"]').click();
    await page.goto(origin+'/research/index.html');
    assert.equal(await page.locator('[data-theme-set="'+theme+'"]').getAttribute('aria-pressed'),'true');
    await page.goto(origin+'/verify/?id='+id);
    await page.locator('.cv-card').waitFor();
    assert.equal(await page.locator('[data-theme-set="'+theme+'"]').getAttribute('aria-pressed'),'true');
  }
  historical=true;
  await page.reload();
  await page.locator('.cv-card').waitFor();
  assert.equal(await page.locator('.cv-signatory').count(),0);
  console.log('PASS: all three themes, English and loaded Hindi, 320/390/1280/1366 widths, no document overflow, fixed bottom-right behavior, reachable buttons and shared theme settings, and registry-only signatory.');
} finally { await browser.close(); }
