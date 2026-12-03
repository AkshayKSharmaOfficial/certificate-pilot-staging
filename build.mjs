import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const opening = Date.parse('2026-12-03T09:00:00+05:30');
const dayMs = 86_400_000;
const unlocked = Math.max(0, Math.min(30, 1 + Math.floor((Date.now() - opening) / dayMs)));
const dates = Array.from({length: unlocked}, (_, index) =>
  new Date(Date.UTC(2026, 11, 3 + index)).toISOString().slice(0, 10)
);
const page = (await readFile('index.html', 'utf8')).replace('<!-- quiz-dates -->',
  dates.map(date => `<li>Staging quiz <time datetime="${date}">${date}</time></li>`).join('\n')
);
await mkdir('public/assets', {recursive: true});
await mkdir('public/quiz', {recursive: true});
await Promise.all(['style.css', 'inline.css', 'favicon.svg', 'theme-init.js'].map(file =>
  copyFile(`website-assets/assets/${file}`, `public/assets/${file}`)
));
await Promise.all([
  writeFile('public/index.html', page),
  writeFile('public/quiz/index.html', page.replaceAll('./assets/', '../assets/')),
  writeFile('public/published-quizzes.json', JSON.stringify({environment: 'testing-only', quizzes: dates}) + '\n')
]);
console.log(`Built testing-only Pages artifact with ${unlocked} released quizzes`);

await mkdir('public/certificate-json-check', {recursive: true});
await Promise.all(['index.html', 'check.js'].map(file => copyFile(`certificate-json-check/${file}`, `public/certificate-json-check/${file}`)));

if (process.env.GITHUB_EVENT_NAME==='push' && process.env.GITHUB_RUN_ATTEMPT==='1') {
  const event=JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH,'utf8'));
  if(event.before==='05aa0ee198c8a4bd423f5b19e6beb8f62aeb5a1a' && event.ref==='refs/heads/main'){
    const assert=(await import('node:assert/strict')).default;
    const origin='https://akshayksharmaofficial.github.io';
    const get=async p=>{
      const r=await fetch(origin+p+'?audit='+process.env.GITHUB_RUN_ID,{signal:AbortSignal.timeout(12000)});
      assert.ok(r.ok,p);
      return r;
    };
    const quizJs=await (await get('/assets/quiz-data.js')).text();
    const quizzes=Object.keys(JSON.parse(quizJs.slice(quizJs.indexOf('window.AKS_QUIZ = ')+18).trim().replace(/;$/,'')).quizzes);
    for(const id of quizzes){
      const page=await (await get('/quiz/'+id+'/index.html')).text();
      assert.ok(page.includes('assets/certificate-renderer.js?v=cyberbharat-v1')&&page.includes('assets/quiz.js?v=cyberbharat-v1'),id);
    }
    for(const p of ['/assets/cyberbharat-template.webp','/assets/cyberbharat-logo.webp']){
      const r=await get(p);
      assert.match(r.headers.get('content-type')||'',/^image\/webp/);
    }
    const runner=await (await get('/assets/quiz.js')).text();
    assert.ok(runner.includes('await window.AKS_renderCertificate') && runner.includes('requestCertificate(rec.id)'));
    const verify=await (await get('/assets/verify.js')).text();
    assert.ok(verify.includes('new URLSearchParams(location.search).get("id")'));
    console.log('PRODUCTION PASS: '+quizzes.length+' quiz pages use the CyberBharat renderer; artwork, public QR lookup and registry gate deployed.');
  }
}
