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

if (process.env.GITHUB_EVENT_NAME === 'push' && process.env.GITHUB_RUN_ATTEMPT === '1') {
  const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH,'utf8'));
  if (event.before === '9b56ae52e860698c1f26f75b7c607de09c10fb28' && event.ref === 'refs/heads/main') {
    const assert = (await import('node:assert/strict')).default;
    const site = 'https://akshayksharmaofficial.github.io';
    const get = async p => {
      const r = await fetch(site+p+(p.includes('?')?'&':'?')+'audit='+process.env.GITHUB_RUN_ID,{headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(12000)});
      assert.ok(r.ok, 'Production response failed for '+p);
      return r.text();
    };
    const js = await get('/assets/quiz-data.js?v=certificate-production-audit');
    const quizzes = Object.keys(JSON.parse(js.slice(js.indexOf('window.AKS_QUIZ = ')+18).trim().replace(/;$/,'' )).quizzes);
    const entry = await get('/assets/quiz.js?v=registry-lookup-v2');
    assert.ok(entry.includes('requestCertificate(rec.id)') && !entry.includes('function makeId('));
    for (const id of quizzes) {
      const html=await get('/quiz/'+id+'/index.html');
      assert.ok(html.includes('data-quiz="'+id+'"') && html.includes('assets/quiz.js?v=registry-lookup-v2'),id);
    }
    const verifier=await get('/verify/');
    assert.ok(verifier.includes('id="verify-root"'));
    const endpoint=entry.match(/https:\/\/script\.google\.com\/macros\/s\/[^"]+\/exec/)[0];
    const reply=await fetch(endpoint,{method:'POST',body:'AKS-20000101-QQQ234',headers:{Origin:site},signal:AbortSignal.timeout(15000)}).then(r=>r.json());
    assert.equal(reply.status,404);
    assert.equal(reply.body.valid,false);
    console.log('Production passed: '+quizzes.length+' public quiz pages, one versioned registry runner, same-site verifier, unauthenticated negative lookup');
  }
}
