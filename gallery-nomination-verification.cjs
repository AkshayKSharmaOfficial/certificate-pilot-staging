const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {chromium}=require('playwright');
const origin='https://akshayksharmaofficial.github.io';
const name='national-achievers-award-2027-nomination.webp';
(async()=>{
 let ready=false;
 for(let i=0;i<25;i++){
  const r=await fetch(origin+'/assets/gallery-data.js?check='+Date.now());
  if(r.ok&&(await r.text()).includes(name)){ready=true;break;}
  await new Promise(r=>setTimeout(r,10000));
 }
 assert(ready,'Gallery change has not reached Pages');
 const r=await fetch(origin+'/assets/images/gallery/'+name);
 assert(r.ok);
 const bytes=Buffer.from(await r.arrayBuffer());
 const sha=crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 assert.equal(sha,'2e8a8af33625b3f5e456319c6f2ced0769343917');
 const browser=await chromium.launch();
 try{
  for(const width of [390,1366]){
   const page=await browser.newPage({viewport:{width,height:850},isMobile:width===390,hasTouch:width===390});
   await page.goto(origin+'/gallery/?check='+Date.now(),{waitUntil:'domcontentloaded'});
   const card=page.locator('#filter-list .g-item').first();
   const photo=card.locator('img');
   await photo.scrollIntoViewIfNeeded();
   assert((await photo.getAttribute('src')).endsWith(name));
   const caption=await card.locator('.g-cap').innerText();
   for(const chunk of ['National Achiever’s Award 2027 – Nomination','नामांकन','17 January 2027','17 जनवरी 2027','Radisson Blu, Dwarka, New Delhi','Arbaaz Khan','Excellence in Cybersecurity Education, Awareness & Digital Safety'])assert(caption.includes(chunk),chunk);
   for(const theme of ['Dark','Mix','Light']){
    await page.locator('#theme-switch').getByRole('button',{name:theme,exact:true}).click();
    assert.equal(await page.locator('#theme-switch').getByRole('button',{name:theme,exact:true}).getAttribute('aria-pressed'),'true');
    const dimensions=await photo.evaluate(async img=>{await img.decode();const r=img.getBoundingClientRect();return [img.naturalWidth,img.naturalHeight,r.width,r.height,r.left,r.right,innerWidth];});
    const [nw,nh,w,h,left,right,vw]=dimensions;
    assert(nw===1536&&nh===1536&&Math.abs(w-h)<1&&left>=0&&right<=vw,JSON.stringify(dimensions));
    console.log(JSON.stringify({width,theme,first:true,dimensions}));
   }
   await card.locator('button').click();
   const dialog=page.locator('dialog.lightbox');
   assert(await dialog.evaluate(d=>d.open));
   assert((await dialog.locator('img').getAttribute('src')).endsWith(name));
   assert((await dialog.locator('.lb-cap').innerText()).includes('नामांकन'));
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
