import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp, readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
const origin='https://akshayksharmaofficial.github.io';
const raw='https://raw.githubusercontent.com/AkshayKSharmaOfficial/AkshayKSharmaOfficial.github.io/d16ecbeec480942898b588938fdeac22b7ec06dc';
const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
if (process.env.GITHUB_REPOSITORY !== 'AkshayKSharmaOfficial/certificate-pilot-staging' || process.env.GITHUB_EVENT_NAME !== 'push' ||
    process.env.GITHUB_RUN_ATTEMPT !== '1' || event.ref !== 'refs/heads/main' ||
    event.before !== 'a6f23bcc02d79e98fefedb965f6edb552b7a9507' || !event.head_commit.message.startsWith('Run approved one-time certificate test')) {
  throw new Error('One-time production test is disabled for this event');
}
const endpoint="https://script.google.com/macros/s/AKfycbyVuyo9txOmlOoCPPnzcM3I1gVoQXplDb7xulTIih4G-QG8GI1j_FiaoE5anJzrQBFFXQ/exec";
const browser=await chromium.launch({channel:'chrome'});
try {
  const context=await browser.newContext({acceptDownloads:true});
  assert.deepEqual(await context.cookies(),[]);
  for(const path of ['/assets/quiz.js','/assets/verify.js','/verify/']){
    const response=await fetch(raw+(path==='/verify/'?'/verify/index.html':path));
    assert.ok(response.ok);
    const body=await response.text();
    await context.route(origin+path,route=>route.fulfill({body,contentType:path.endsWith('.js')?'application/javascript':'text/html'}));
  }
  const page=await context.newPage();
  page.setDefaultTimeout(18000);
  await page.goto(origin+'/quiz/daily-2026-12-03/index.html');
  const answers=await page.evaluate(()=>window.AKS_QUIZ.quizzes['daily-2026-12-03'].questions.map(q=>q.a));
  const name='TEST Certificate Release December Four',phone='6000000000';
  let issuanceRequests=0;
  await context.route(endpoint, async route => {
    const data=route.request().postData();
    if(data?.includes('"action":"issue"')){
      issuanceRequests++;
      if(issuanceRequests!==1) return route.abort();
    }
    await route.continue();
  });
  await page.locator('#quiz-name').fill(name);
  await page.locator('#quiz-phone').fill(phone);
  await page.locator('#quiz-start button').click();
  const response=page.waitForResponse(r=>r.url().startsWith('https://script.googleusercontent.com/')&&r.request().redirectedFrom()?.postData()?.includes('"action":"issue"'));
  for(let i=0;i<answers.length;i++){
    await page.locator('.quiz-opt[data-o="'+(i<15?answers[i]:(answers[i]+1)%4)+'"]').click();
    await page.locator('#quiz-next').click();
  }
  const http=await response, issued=await http.json();
  assert.equal(issued.status,201); assert.equal(issued.body.score,15);
  const id=issued.body.id;
  assert.match(id,/^AKS-\d{8}-[0-9A-F]{24}$/);
  console.log('Approved synthetic certificate ID:',id);
  assert.equal(issuanceRequests,1);
  const dir=await mkdtemp(join(tmpdir(),'certificate-e2e-'));
  for(const extension of ['png','pdf']){
    const pending=page.waitForEvent('download');
    await page.locator('#dl-'+extension).click();
    await (await pending).saveAs(join(dir,'certificate.'+extension));
  }
  assert.equal((await readFile(join(dir,'certificate.pdf'))).subarray(0,5).toString(),'%PDF-');
  assert.equal((await readFile(join(dir,'certificate.png'))).subarray(1,4).toString(),'PNG');
  const canvas=page.locator('#cert-canvas');
  const pngSnapshot=await canvas.evaluate(c=>new Promise(resolve=>c.toBlob(blob=>{const reader=new FileReader(); reader.onload=()=>resolve(reader.result.split(',')[1]); reader.readAsDataURL(blob);},'image/png')));
  const jpegSnapshot=await canvas.evaluate(c=>c.toDataURL('image/jpeg',0.92).split(',')[1]);
  assert.deepEqual(await readFile(join(dir,'certificate.png')),Buffer.from(pngSnapshot,'base64'));
  assert.ok((await readFile(join(dir,'certificate.pdf'))).includes(Buffer.from(jpegSnapshot,'base64')), 'PDF image differs from the same certificate canvas');
  console.log('PNG is the rendered canvas; PDF embeds the same canvas as JPEG.');
  await page.goto(origin+'/verify/');
  await page.locator('#vid').fill(id);
  await page.locator('#vf button').click();
  await page.getByText('Genuine certificate',{exact:true}).waitFor();
  const visible=await page.locator('#vout').innerText();
  assert.ok(visible.includes(id)&&visible.includes(name)&&!visible.includes(phone));
  assert.equal(new URL(page.url()).origin,origin);
  console.log('Signed-out production issuance, branded lookup and private-field checks passed');
} finally { await browser.close(); }
