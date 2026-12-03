import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp, readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
const origin='https://akshayksharmaofficial.github.io';
const raw='https://raw.githubusercontent.com/AkshayKSharmaOfficial/AkshayKSharmaOfficial.github.io/d16ecbeec480942898b588938fdeac22b7ec06dc';
const endpoint="https://certificate-test.invalid/api";
const browser=await chromium.launch({channel:'chrome'});
try {
  const context=await browser.newContext({acceptDownloads:true});
  assert.deepEqual(await context.cookies(),[]);
  for(const path of ['/assets/quiz.js','/assets/verify.js','/verify/']){
    const response=await fetch(raw+(path==='/verify/'?'/verify/index.html':path));
    assert.ok(response.ok);
    const body=(await response.text()).replaceAll("https://script.google.com/macros/s/AKfycbyVuyo9txOmlOoCPPnzcM3I1gVoQXplDb7xulTIih4G-QG8GI1j_FiaoE5anJzrQBFFXQ/exec",endpoint);
    await context.route(origin+path,route=>route.fulfill({body,contentType:path.endsWith('.js')?'application/javascript':'text/html'}));
  }
  const page=await context.newPage();
  page.setDefaultTimeout(18000);
  await page.goto(origin+'/quiz/daily-2026-12-03/index.html');
  const answers=await page.evaluate(()=>window.AKS_QUIZ.quizzes['daily-2026-12-03'].questions.map(q=>q.a));
  const recordId='AKS-20261203-23456789ABCDEF23456789AB';
  const syntheticRecords = new Map();
  await context.route(endpoint, async route=>{
    const body=route.request().postData();
    let reply={status:400,body:{}};
    if(body.startsWith('AKS-')) reply=syntheticRecords.has(body)?{status:200,body:syntheticRecords.get(body)}:{status:404,body:{valid:false}};
    else {
      const payload=JSON.parse(body);
      if(payload.action==='begin') reply={status:200,body:{token:'isolated-test-attempt'}};
      if(payload.action==='issue'){
        const input=payload.input;
        const score=input.answers.filter((a,i)=>a===answers[i]).length;
        if(score<15) reply={status:422,body:{score,total:answers.length}};
        else {
          const certificate={id:recordId,date:'2026-12-03T05:30:00Z',score,total:answers.length};
          syntheticRecords.set(recordId,{...certificate,valid:true,name:input.name,quiz:'Practical Digital Security',pct:75});
          reply={status:201,body:certificate};
        }
      }
    }
    await route.fulfill({json:reply,headers:{'Access-Control-Allow-Origin':'*'}});
  });
  const post=body=>page.evaluate(async ({endpoint,body})=>(await fetch(endpoint,{method:'POST',body:JSON.stringify(body),credentials:'omit',signal:AbortSignal.timeout(15000)})).json(),{endpoint,body});
  const name='Certificate Browser Test',phone='6000000000',quizId='daily-2026-12-03';
  const begin=await post({action:'begin',quizId});
  assert.equal(begin.status,200);
  const denied=await post({action:'issue',input:{quizId,name,phone,attempt:begin.body.token,answers:answers.map((a,i)=>i<14?a:(a+1)%4)}});
  assert.equal(denied.status,422);
  assert.equal(denied.body.score,14);
  assert.equal(denied.body.id,undefined);
  console.log('Signed-out Chrome with isolated backend: rejected 14/20');
  await page.locator('#quiz-name').fill(name);
  await page.locator('#quiz-phone').fill(phone);
  await page.locator('#quiz-start button').click();
  const response=page.waitForResponse(r=>r.url()===endpoint&&r.request().postData()?.includes('"action":"issue"'));
  for(let i=0;i<answers.length;i++){
    await page.locator('.quiz-opt[data-o="'+(i<15?answers[i]:(answers[i]+1)%4)+'"]').click();
    await page.locator('#quiz-next').click();
  }
  const http=await response, issued=await http.json();
  assert.equal(issued.status,201); assert.equal(issued.body.score,15);
  const id=issued.body.id;
  assert.match(id,/^AKS-\d{8}-[0-9A-F]{24}$/);
  const repeated=await post(JSON.parse(http.request().postData()));
  assert.equal(repeated.body.id,id);
  const dir=await mkdtemp(join(tmpdir(),'certificate-e2e-'));
  for(const extension of ['png','pdf']){
    const pending=page.waitForEvent('download');
    await page.locator('#dl-'+extension).click();
    await (await pending).saveAs(join(dir,'certificate.'+extension));
  }
  assert.equal((await readFile(join(dir,'certificate.pdf'))).subarray(0,5).toString(),'%PDF-');
  assert.equal((await readFile(join(dir,'certificate.png'))).subarray(1,4).toString(),'PNG');
  execFileSync('pdftoppm',['-singlefile','-r','300','-png',join(dir,'certificate.pdf'),join(dir,'pdf')]);
  execFileSync('pdftoppm',['-singlefile','-r','300','-x','1500','-y','2140','-W','1950','-H','155','-png',join(dir,'certificate.pdf'),join(dir,'pdf-id')]);
  const canvasJpeg=await page.locator('#cert-canvas').evaluate(canvas=>canvas.toDataURL('image/jpeg',0.92).split(',')[1]);
  assert.ok((await readFile(join(dir,'certificate.pdf'))).includes(Buffer.from(canvasJpeg,'base64')), 'PDF does not embed the rendered certificate canvas');
  execFileSync('pdfimages',['-j',join(dir,'certificate.pdf'),join(dir,'embedded')]);
  for(const file of ['certificate.png','embedded-000.jpg']){
    const options={encoding:'utf8',stdio:['ignore','pipe','ignore']};
    let words=execFileSync('tesseract',[join(dir,file),'stdout','--psm','11'],options);
    if(file==='embedded-000.jpg') words+=' '+execFileSync('tesseract',[join(dir,'pdf-id.png'),'stdout','--psm','7'],options);
    console.log('Synthetic printed ID text:', words.split('\n').filter(l=>/AKS|certificate\s*id/i.test(l)).slice(0,2).join(' '));
    assert.ok(words.toUpperCase().replace(/[^A-Z0-9]/g,'').includes(id.replaceAll('-','')),file+' OCR ID differs');
    console.log(file+' exact ID matched');
  }
  await page.goto(origin+'/verify/');
  await page.locator('#vid').fill(id);
  await page.locator('#vf button').click();
  await page.getByText('Genuine certificate',{exact:true}).waitFor();
  const visible=await page.locator('#vout').innerText();
  assert.ok(visible.includes(id)&&visible.includes(name)&&!visible.includes(phone));
  assert.equal(new URL(page.url()).origin,origin);
  console.log('Signed-out branded lookup and idempotent registration passed');
} finally { await browser.close(); }
