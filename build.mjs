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

try {
  const target = "https://script.google.com/macros/s/AKfycbyVuyo9txOmlOoCPPnzcM3I1gVoQXplDb7xulTIih4G-QG8GI1j_FiaoE5anJzrQBFFXQ/exec";
  const origin = 'https://akshayksharmaofficial.github.io';
  const first = await fetch(target, {method:'POST', body:'AKS-20000101-QQQ234', headers:{Origin:origin}, redirect:'manual', signal:AbortSignal.timeout(12000)});
  const location = first.headers.get('location');
  console.log('Anonymous certificate POST:', first.status, 'CORS:', first.headers.get('access-control-allow-origin'), 'redirect host:', location ? new URL(location).hostname : '(none)');
  if (location && new URL(location).origin === 'https://script.googleusercontent.com') {
    const last = await fetch(location, {headers:{Origin:'null'}, redirect:'manual', signal:AbortSignal.timeout(12000)});
    console.log('Anonymous JSON hop:', last.status, 'CORS:', last.headers.get('access-control-allow-origin'), 'type:', last.headers.get('content-type'));
    if ((last.headers.get('content-type') || '').includes('application/json')) {
      const answer = await last.json();
      console.log('Unknown ID rejected:', answer.status === 404 && answer.body?.valid === false);
    }
  }
} catch (error) { console.log('Certificate HTTP probe failed:', error.name, error.cause?.code ?? ''); }

if(process.env.GITHUB_EVENT_NAME==='push'){
  const {execFileSync}=await import('node:child_process');
  try {
    execFileSync('npm',['install','--no-save','--package-lock=false','playwright@1.55.0'],{stdio:'inherit',timeout:60000});
    execFileSync(process.execPath,['certificate-json-check/signed-out-lookup.mjs'],{stdio:'inherit',timeout:65000});
    execFileSync(process.execPath,['certificate-json-check/isolated-download-test.mjs'],{stdio:'inherit',timeout:100000});
  } catch(error) {console.log('Browser or isolated download test failed:',error.code??error.status??error.name);}
}

if(process.env.GITHUB_REPOSITORY==='AkshayKSharmaOfficial/certificate-pilot-staging'&&process.env.GITHUB_EVENT_NAME==='push'&&process.env.GITHUB_RUN_ATTEMPT==='1'){
  const event=JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH,'utf8'));
  if(event.ref==='refs/heads/main'&&event.before==='a6f23bcc02d79e98fefedb965f6edb552b7a9507'&&event.head_commit.message.startsWith('Run approved one-time certificate test')){
    const {execFileSync}=await import('node:child_process');
    execFileSync(process.execPath,['certificate-json-check/approved-one-time-production-test.mjs'],{stdio:'inherit',timeout:120000});
  }
}
