import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base='https://akshayksharmaofficial.github.io';
const browser=await chromium.launch({channel:'chrome'});
try {
  const context=await browser.newContext();
  const page=await context.newPage();
  await page.goto(base+'/verify/',{waitUntil:'domcontentloaded'});
  await page.locator('#vid').waitFor({timeout:20000});
  await page.locator('#vid').fill("AKS-20261203-458ABAD6BA9BF10F40955FD3");
  await page.locator('#vf button').click();
  await page.getByText(/No certificate found/).waitFor({timeout:20000});
  assert.equal(new URL(page.url()).origin,base);
  const script=await (await context.request.get(base+'/assets/quiz.js')).text();
  assert.ok(script.includes('function requestCertificate')&&!script.includes('You can still download it.'));
  assert.deepEqual(await context.cookies('https://script.google.com'),[]);
  console.log('Live production passed: branded signed-out verification, revoked ID rejected, registration runner deployed.');
}finally{await browser.close();}
