import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import pngjs from 'pngjs';
import jpeg from 'jpeg-js';
import {execFileSync} from 'node:child_process';
import {mkdtemp, readFile, copyFile, mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
const origin='https://akshayksharmaofficial.github.io';
const quizId=process.argv[2];
const endpoint="https://certificate-test.invalid/api";
const browser=await chromium.launch({channel:'chrome'});
try {
  const context=await browser.newContext({acceptDownloads:true});
  await context.addInitScript(()=>{
    window.certificateLabels=[];
    const draw=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(value,...args){
      if(this.canvas.id==='cert-canvas')window.certificateLabels.push(String(value));
      return draw.call(this,value,...args);
    };
  });
  assert.deepEqual(await context.cookies(),[]);
  await context.route('https://script.google.com/**',route=>route.abort());
  for(const path of ['/assets/quiz.js','/assets/verify.js','/assets/certificate-renderer.js','/assets/vendor/qrcode-generator.js','/assets/cyberbharat-template.webp','/assets/cyberbharat-logo.webp','/quiz/'+quizId+'/index.html','/verify/']){
    const response=await fetch(origin+path+'?release-check='+process.env.GITHUB_RUN_ID,{signal:AbortSignal.timeout(15000)});
    assert.ok(response.ok,path);
    if(path.startsWith('/quiz/')) assert.match(await response.clone().text(),/assets\/certificate-renderer\.js\?v=cyberbharat-score-only-v1/);
    const body=path.endsWith(".webp")?Buffer.from(await response.arrayBuffer()):(await response.text()).replaceAll("https://script.google.com/macros/s/AKfycbyVuyo9txOmlOoCPPnzcM3I1gVoQXplDb7xulTIih4G-QG8GI1j_FiaoE5anJzrQBFFXQ/exec",endpoint);
    await context.route(url=>url.origin===origin&&url.pathname===path,route=>route.fulfill({body,contentType:path.endsWith('.webp')?'image/webp':path.endsWith('.js')?'application/javascript':'text/html'}));
  }
  const page=await context.newPage();
  page.setDefaultTimeout(18000);
  await page.goto(origin+'/quiz/'+quizId+'/index.html');
  const answers=await page.evaluate(id=>window.AKS_QUIZ.quizzes[id].questions.map(q=>q.a),quizId);
  const recordId=quizId.startsWith('daily-')?'AKS-20261204-8F2C91A7':'AKS-20261204-1023ABCD';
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
          const certificate={id:recordId,date:'2026-12-03T18:30:00Z',score,total:answers.length};
          syntheticRecords.set(recordId,{...certificate,valid:true,name:input.name,quiz:'Practical Digital Security',pct:Math.round(score/answers.length*100)});
          reply={status:201,body:certificate};
        }
      }
    }
    await route.fulfill({json:reply,headers:{'Access-Control-Allow-Origin':'*'}});
  });
  const post=body=>page.evaluate(async ({endpoint,body})=>(await fetch(endpoint,{method:'POST',body:JSON.stringify(body),credentials:'omit',signal:AbortSignal.timeout(15000)})).json(),{endpoint,body});
  const name='Synthetic Certificate Browser Test Long Name',phone='6000000000';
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
    await page.locator('.quiz-opt[data-o="'+(i<18?answers[i]:(answers[i]+1)%4)+'"]').click();
    await page.locator('#quiz-next').click();
  }
  const http=await response, issued=await http.json();
  assert.equal(issued.status,201); assert.equal(issued.body.score,18);
  const id=issued.body.id;
  assert.match(id,/^AKS-\d{8}-[0-9A-F]{8}$/);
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
  const labels=await page.evaluate(()=>window.certificateLabels);
  assert.ok(labels.includes('Score: 18 / 20 (90%)'));
  assert.ok(!labels.some(x=>/pass mark/i.test(x)));
  console.log('Printed only Score: 18 / 20 (90%) for '+quizId);
  const canvas=page.locator('#cert-canvas');
  await page.setViewportSize({width:390,height:844});
  const bounds=await canvas.boundingBox();
  assert.ok(bounds.x>=0 && bounds.x+bounds.width<=390 && Math.abs(bounds.width/bounds.height-3508/2480)<0.015);
  console.log('Mobile preview fits a 390px viewport without distortion.');
  const pngSnapshot=await canvas.evaluate(c=>new Promise(resolve=>c.toBlob(blob=>{const reader=new FileReader(); reader.onload=()=>resolve(reader.result.split(',')[1]); reader.readAsDataURL(blob);},'image/png')));
  const jpegSnapshot=await canvas.evaluate(c=>c.toDataURL('image/jpeg',0.98).split(',')[1]);
  assert.deepEqual(await readFile(join(dir,'certificate.png')),Buffer.from(pngSnapshot,'base64'));
  assert.ok((await readFile(join(dir,'certificate.pdf'))).includes(Buffer.from(jpegSnapshot,'base64')), 'PDF image differs from the same certificate canvas');
  const png=pngjs.PNG.sync.read(await readFile(join(dir,'certificate.png')));
  assert.equal(png.width,3508); assert.equal(png.height,2480);
  const pdfImage=jpeg.decode(Buffer.from(jpegSnapshot,'base64'));
  for(const [kind,pixels] of [['PNG',png],['PDF',pdfImage]]){
    const scan=jsQR(new Uint8ClampedArray(pixels.data),pixels.width,pixels.height,{inversionAttempts:'dontInvert'});
    assert.ok(scan,kind+' QR did not decode');
    const link=new URL(scan.data);
    assert.equal(link.origin,origin);
    assert.equal(link.pathname,'/verify/');
    assert.equal(link.searchParams.get('id'),id);
    assert.equal(link.searchParams.size,1);
    await page.goto(link.href);
    await page.getByText('Genuine certificate',{exact:true}).waitFor();
    const visible=await page.locator('#vout').innerText();
    assert.ok(visible.includes(id)&&visible.includes(name)&&!visible.includes(phone));
    assert.equal(new URL(page.url()).origin,origin);
    console.log(kind+' QR decoded from the downloaded file and auto-verified the exact ID.');
  }
  syntheticRecords.delete(id);
  await page.reload();
  await page.getByText(/No certificate found/).waitFor();
  console.log('The same QR link rejected the revoked isolated record.');
  console.log('PASS '+quizId+': 21-character registered ID, both downloads and immediate lookup');
  const fresh=await browser.newContext();
  const live=await fresh.newPage();
  await live.goto(origin+'/verify/?id=AKS-20000101-FFFFFFFF');
  await live.getByText(/No certificate found/).waitFor({timeout:20000});
  assert.equal(await live.locator('#vid').inputValue(),'AKS-20000101-FFFFFFFF');
  assert.equal(new URL(live.url()).origin,origin);
  console.log('Live signed-out QR-style link automatically rejected an unknown record.');
} finally { await browser.close(); }

