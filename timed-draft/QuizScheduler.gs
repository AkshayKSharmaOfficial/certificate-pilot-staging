// Install in a standalone Apps Script project with no web app deployment.
// Script Properties: QUIZ_TARGET=staging (default) or production, QUIZ_DISPATCH_TOKEN.
// Optional: QUIZ_MINUTES=1 or 5 (default 5), STAGING_WORKFLOW=the staging workflow filename.
// Use an expiring fine-grained token for only the selected repository, Actions: write.
function installQuizScheduler() {
  const props = PropertiesService.getScriptProperties();
  quizSchedulerConfig_(props);
  const minutes = Number(props.getProperty('QUIZ_MINUTES') || 5);
  if (minutes !== 1 && minutes !== 5) throw new Error('Use a 1- or 5-minute interval');
  const lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'checkDailyQuiz')) {
      ScriptApp.newTrigger('checkDailyQuiz').timeBased().everyMinutes(minutes).create();
    }
  } finally {
    lock.releaseLock();
  }
}

function quizSchedulerConfig_(props) {
  const mode = props.getProperty('QUIZ_TARGET') || 'staging';
  const token = props.getProperty('QUIZ_DISPATCH_TOKEN');
  if (!token || !['staging', 'production'].includes(mode)) throw new Error('Scheduler configuration incomplete');
  const workflow = mode === 'production' ? 'daily-quiz.yml' : props.getProperty('STAGING_WORKFLOW');
  if (!workflow || !/^[a-z0-9-]+\.ya?ml$/.test(workflow)) throw new Error('Configure the staging workflow filename');
  const repo = mode === 'production' ? 'AkshayKSharmaOfficial.github.io' : 'certificate-pilot-staging';
  return {mode, token, workflow, api: 'https://api.github.com/repos/AkshayKSharmaOfficial/' + repo};
}

function checkDailyQuiz() {
  const now = new Date();
  const day = Utilities.formatDate(now, 'Asia/Kolkata', 'yyyy-MM-dd');
  if (day < '2026-12-03' || Utilities.formatDate(now, 'Asia/Kolkata', 'HHmm') < '0900') return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(0)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const config = quizSchedulerConfig_(props);
    const prefix = 'QUIZ_' + config.mode + '_';
    const lastDue = day < '2027-01-01' ? day : '2027-01-01';
    if (props.getProperty(prefix + 'COMPLETE') === lastDue) return;
    if (+now - Number(props.getProperty(prefix + 'CHECKED')) < 900000) return;
    props.setProperty(prefix + 'CHECKED', String(+now));

    const headers = {Authorization: 'Bearer ' + config.token, Accept: 'application/vnd.github+json'};
    let missing;
    if (config.mode === 'production') {
      const response = UrlFetchApp.fetch(config.api + '/contents/quiz/index.html?ref=main', {
        headers: {...headers, Accept: 'application/vnd.github.raw+json'}, muteHttpExceptions: true, followRedirects: false
      });
      if (response.getResponseCode() !== 200) throw new Error('Quiz index lookup HTTP ' + response.getResponseCode());
      const html = response.getContentText();
      if (!html.includes('grid grid-3 quiz-grid')) throw new Error('Unrecognized quiz index');
      missing = false;
      for (let date = Date.parse('2026-12-03'); date <= Date.parse(lastDue); date += 86400000) {
        const slug = new Date(date).toISOString().slice(0, 10);
        if (!html.includes('href="../quiz/daily-' + slug + '/index.html"')) missing = true;
      }
    } else {
      // Staging dispatches its own testing-only Pages workflow, once per date.
      missing = true;
    }
    if (missing) {
      const response = UrlFetchApp.fetch(config.api + '/actions/workflows/' + config.workflow + '/dispatches', {
        method: 'post', contentType: 'application/json', payload: JSON.stringify({ref: 'main'}),
        headers, muteHttpExceptions: true, followRedirects: false
      });
      if (![200, 204].includes(response.getResponseCode())) throw new Error('Quiz dispatch HTTP ' + response.getResponseCode());
      console.log('Quiz dispatch accepted for ' + config.mode + ' at ' + now.toISOString());
    }
    if (!missing || config.mode === 'staging') props.setProperty(prefix + 'COMPLETE', lastDue);
  } finally {
    lock.releaseLock();
  }
}
