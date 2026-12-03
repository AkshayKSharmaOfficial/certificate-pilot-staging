import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const origin='https://akshayksharmaofficial.github.io';
const raw='https://raw.githubusercontent.com/AkshayKSharmaOfficial/AkshayKSharmaOfficial.github.io/d16ecbeec480942898b588938fdeac22b7ec06dc';
const endpoint="https://script.google.com/macros/s/AKfycbyVuyo9txOmlOoCPPnzcM3I1gVoQXplDb7xulTIih4G-QG8GI1j_FiaoE5anJzrQBFFXQ/exec";
const browser=await chromium.launch({channel:'chrome'});
try {
  const context=await browser.newContext({acceptDownloads:true});
  assert.deepEqual(await context.cookies(),[]);
  for(const path of ['/assets/verify.js','/verify/']){
    const response=await fetch(raw+(path==='/verify/'?'/verify/index.html':path));
    assert.ok(response.ok);
    const body=await response.text();
    await context.route(origin+path,route=>route.fulfill({body,contentType:path.endsWith('.js')?'application/javascript':'text/html'}));
  }
  const page=await context.newPage();
  page.setDefaultTimeout(18000);
  await page.goto(origin+'/verify/');
  await page.locator('#vid').fill('AKS-20000101-QQQ234');
  await page.locator('#vf button').click();
  await page.getByText(/No certificate found/).waitFor();
  assert.equal(new URL(page.url()).origin,origin);
  assert.deepEqual(await context.cookies('https://script.google.com'),[]);
  console.log('PASS: signed-out Chrome rejected an unknown ID inside the branded website.');
} finally { await browser.close(); }
