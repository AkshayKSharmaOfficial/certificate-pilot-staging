import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
const origin='https://akshayksharmaofficial.github.io';
const endpoint='https://timer-staging.invalid/api';
const quizId=process.argv[2];
const path='/quiz/'+quizId+'/index.html';
const category=quizId.startsWith('daily-')?'daily':'original';
const runner=await readFile('timed-draft/quiz.js','utf8');
const staged=runner.replace(/https:\/\/script\.google\.com\/macros\/s\/[^"]+\/exec/,endpoint);
const out='public/timed-quiz-preview';
const browser=await chromium.launch({channel:'chrome'});
const context=await browser.newContext({reducedMotion:'reduce'});
let useTimed=false, serial=0, resultCalls=0, cancellations=0;
const records=new Map();
try {
  await context.route('https://script.google.com/**',r=>r.abort());
  await context.route(url=>url.origin===origin&&url.pathname==='/assets/quiz.js',async r=>{
    if(!useTimed)return r.continue();
    await r.fulfill({body:staged,contentType:'application/javascript'});
  });
  await context.route(endpoint,async r=>{
    const p=JSON.parse(r.request().postData()), i=p.input;
    let reply={status:409,body:{}};
    if(p.action==='begin'){
      const token='attempt-'+(++serial);
      records.set(token,{valid:true,answers:[]});
      reply={status:200,body:{token,serverTime:0,deadline:600000}};
    }else if(p.action==='cancel'){
      cancellations++;
      const state=records.get(i.attempt);
      if(state)state.valid=false;
      reply={status:200,body:{}};
    }else {
      const state=records.get(i.attempt);
      if(state?.valid&&p.action==='answer'){state.answers[i.index]=i.choice;reply={status:200,body:{}};}
      if(state?.valid&&p.action==='issue'){
        resultCalls++;reply={status:422,body:{score:0,total:20}};
      }
    }
    await r.fulfill({json:reply,headers:{'Access-Control-Allow-Origin':'*'}});
  });
  const p=await context.newPage();
  p.setDefaultTimeout(15000);
  const start=async()=>{
    await p.locator('#quiz-name').fill('Synthetic Tester');
    await p.locator('#quiz-phone').fill('6000000000');
    await p.locator('#quiz-start button').click();
    await p.locator('.quiz-q').waitFor();
  };
  async function visibleLayout(){
    return p.evaluate(()=>({
      title:document.querySelector('.page-header h1').textContent,
      header:document.querySelector('.site-header').innerHTML,
      footer:document.querySelector('.site-footer').innerHTML,
      card:Math.round(document.querySelector('#quiz-root .quiz-card').getBoundingClientRect().width),
      question:document.querySelector('.quiz-q').textContent,
      buttons:[...document.querySelectorAll('.quiz-opt')].map(x=>x.querySelector('span:last-child').textContent).sort(),
      overflow:document.documentElement.scrollWidth>innerWidth
    }));
  }
  await mkdir(out,{recursive:true});
  const widths={desktop:1366,mobile:390};
  const before={};
  for(const [layout,width] of Object.entries(widths)){
    await p.setViewportSize({width,height:900});
    await p.goto(origin+path);
    await start();
    before[layout]=await visibleLayout();
    await p.screenshot({path:out+'/'+category+'-before-'+layout+'.png',fullPage:true});
  }
  useTimed=true;
  for(const [layout,width] of Object.entries(widths)){
    await p.setViewportSize({width,height:900});
    await p.goto(origin+path);
    await start();
    assert.match(await p.locator('#quiz-timer').innerText(),/^(10:00|9:59)$/);
    assert.deepEqual(await visibleLayout(),before[layout]);
    await p.screenshot({path:out+'/'+category+'-after-'+layout+'.png',fullPage:true});
  }
  await p.locator('.quiz-opt').first().click();
  await p.locator('#quiz-next').click();
  await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));});
  await p.getByText(/Attempt reset/).first().waitFor();
  assert.equal(await p.locator('.quiz-q').count(),0);
  assert.equal(resultCalls,0);
  await p.evaluate(()=>delete document.visibilityState);
  await start();
  const afterRestart=await p.locator('.quiz-count').innerText();
  assert.match(afterRestart,/Question 1 of 20/);
  await p.reload();
  await p.getByText(/Attempt reset/).first().waitFor();
  assert.equal(await p.locator('.quiz-q').count(),0);
  await p.clock.install();
  await start();
  await p.clock.fastForward(600001);
  await p.locator('#quiz-res-h').waitFor();
  assert.equal(resultCalls,1);
  assert.equal(await p.locator('#dl-png').count(),0);
  assert.ok(cancellations>=2);
  console.log('PASS '+category+': desktop/mobile baseline matched, tab-hidden and refresh restarted, expiry submitted once.');
}finally{await browser.close();}
