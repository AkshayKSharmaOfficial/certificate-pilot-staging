
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const site='https://akshayksharmaofficial.github.io';
const marker='assets/quiz.js?v=timed-quiz-v1';
const get=async path=>{const r=await fetch(site+path+'?timed-audit='+Date.now(),{signal:AbortSignal.timeout(12000)});assert.ok(r.ok,path);return r.text();};
let first;
for(let attempt=0;attempt<9;attempt++){
  first=await get('/quiz/cyber-safety-for-students-and-families/index.html');
  if(first.includes(marker))break;
  await new Promise(r=>setTimeout(r,7000));
}
assert.ok(first.includes(marker),'Pages did not publish timed quiz');
const d=await get('/assets/quiz-data.js');
const kits=JSON.parse(d.slice(d.indexOf('window.AKS_QUIZ = ')+18).trim().replace(/;$/,'')).quizzes;
for(const [id,quiz] of Object.entries(kits)){
  assert.equal(quiz.pass,15);
  assert.equal(quiz.questions.length,20);
  assert.ok((await get('/quiz/'+id+'/index.html')).includes(marker),id);
}
const browser=await chromium.launch({channel:'chrome'});
try {
  const context=await browser.newContext();
  let blocked=0;
  await context.route('https://script.google.com/**',route=>{
    let data;
    try {data=JSON.parse(route.request().postData()||'null');}catch{}
    if(data?.action==='issue'){blocked++;return route.abort();}
    return route.continue();
  });
  const page=await context.newPage();
  page.setDefaultTimeout(22000);
  for(const id of ['cyber-safety-for-students-and-families','daily-2026-12-03']){
    await page.goto(site+'/quiz/'+id+'/index.html?timed-browser='+process.env.GITHUB_RUN_ID);
    await page.locator('#quiz-name').fill('Synthetic Timer Test');
    await page.locator('#quiz-phone').fill('6000000000');
    const response=page.waitForResponse(res=>res.url().startsWith('https://script.googleusercontent.com/')&&res.request().redirectedFrom()?.postData()?.includes('"action":"begin"'));
    await page.locator('#quiz-start button').click();
    const begin=await (await response).json();
    assert.equal(begin.status,200);
    assert.equal(begin.body.deadline-begin.body.serverTime,600000);
    await page.locator('#quiz-timer').waitFor();
    const accepted=page.waitForResponse(res=>res.url().startsWith('https://script.googleusercontent.com/')&&res.request().redirectedFrom()?.postData()?.includes('"action":"answer"'));
    await page.locator('.quiz-opt').first().click();
    assert.equal((await (await accepted).json()).status,200);
    await page.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));});
    await page.getByText(/Attempt reset/).first().waitFor();
    const request=(await response).request().redirectedFrom();
    let status;
    for(let i=0;i<8;i++){
      await new Promise(resolve=>setTimeout(resolve,1200));
      const result=await fetch(request.url(),{method:'POST',body:JSON.stringify({action:'answer',input:{attempt:begin.body.token,quizId:id,index:1,choice:0}})});
      status=(await result.json()).status;
      if(status===403)break;
    }
    assert.equal(status,403,'Canceled attempt still accepted an answer');
    assert.equal(await page.locator('#quiz-timer').count(),0);
    console.log('Live '+id+': signed-out timer, answer accepted and restart confirmed; no issuance.');
  }
  assert.equal(blocked,0);
  await page.goto(site+'/verify/?id=AKS-20000101-FFFFFFFF');
  await page.getByText(/No certificate found/).waitFor();
  console.log('PASS: '+Object.keys(kits).length+' published quiz pages share timer with 15/20 threshold; live QR verification still rejects unknown IDs.');
}finally{await browser.close();}
