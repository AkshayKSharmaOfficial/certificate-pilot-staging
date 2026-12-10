const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const site = path.resolve('isolated-site');
const preview = path.resolve('cyberguru/public/avatar-preview');
const supported = {'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const server = http.createServer((req,res)=>{
  const url = new URL(req.url,'http://127.0.0.1');
  const name = url.pathname;
  const file = name === '/assets/cyberguru.js' ? path.join(preview,'widget.js') : name === '/assets/assistant.webp' ? path.join(preview,'assistant.webp') : path.join(site,name.endsWith('/')?name+'index.html':name);
  if (!file.startsWith(site+'/') && !file.startsWith(preview+'/')) return res.writeHead(404).end();
  fs.readFile(file,(err,body)=>{
    if(err) return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':supported[path.extname(file)]||'application/octet-stream'}).end(body);
  });
});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const browser=await chromium.launch();
 try {
 const quizzes=fs.readdirSync(path.join(site,'quiz')).filter(n=>fs.existsSync(path.join(site,'quiz',n,'index.html')));
 const pages=['/','/quiz/','/cyber-news/','/verify/',...quizzes.map(n=>'/quiz/'+n+'/')];
 const failures=[];
 for(const width of [390,1366]) {
   const context=await browser.newContext({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390});
   await context.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
   for(const route of pages){
     const page=await context.newPage();
     try {
       await page.clock.install();
       const response=await page.goto(origin+route,{waitUntil:'domcontentloaded',timeout:10000});
       if(!response.ok()) throw Error('HTTP '+response.status());
       const dock=page.locator('.dock');
       await dock.waitFor({state:'attached',timeout:4000});
       await page.clock.runFor(500);
       const result=await page.evaluate(async()=>{
         const host=[...document.body.children].find(x=>x.shadowRoot?.querySelector('.dock'));
         const root=host.shadowRoot,dock=root.querySelector('.dock');
         const image=root.querySelector('.portrait img');
         await image.decode();
         const targets=[...document.querySelectorAll('header a,header button,.theme-switch button,main a,main button,main input,main select,main textarea,footer a')];
         const rect=dock.getBoundingClientRect();
         const overlaps=targets.filter(el=>{
           const r=el.getBoundingClientRect();
           if(r.width<=0||r.height<=0||r.x<0||r.y<0||r.right>innerWidth||r.bottom>innerHeight)return false;
           const x=r.x+r.width/2,y=r.y+r.height/2;
           if(x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)return false;
           return document.elementFromPoint(x,y)===host;
         }).map(x=>x.textContent.trim()||x.id);
         return {image:image.naturalWidth,width:innerWidth,overlaps,quizRoot:Boolean(document.querySelector('#quiz-root'))};
       });
       if(!result.image||result.overlaps.length)failures.push({route,width,result});
       console.log(JSON.stringify({route,width,result}));
     }catch(error){failures.push({route,width,error:String(error)});}
     finally{await page.close();}
   }
   await context.close();
 }
 console.log(JSON.stringify({checks:pages.length*2,failures}));
 if(failures.length)process.exitCode=1;
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
