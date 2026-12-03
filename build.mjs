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
  if(event.before==='21b0b9f28c0be40fa8479f23d8b03ae32ce398a3'&&event.ref==='refs/heads/main'){
    const {execFileSync}=await import('node:child_process');
    execFileSync('npm',['install','--no-save','--package-lock=false','playwright@1.55.0','jsqr@1.4.0','pngjs@7.0.0','jpeg-js@0.4.4'],{stdio:'inherit',timeout:65000});
    for(const id of ['cyber-safety-for-students-and-families','daily-2026-12-03']){
      execFileSync(process.execPath,['certificate-json-check/approval-preview.mjs',id],{stdio:'inherit',timeout:100000});
    }
    await copyFile('certificate-json-check/approval-preview.html','public/certificate-preview/index.html');
  }
}
