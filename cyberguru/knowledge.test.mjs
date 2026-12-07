import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {retrieve} from './knowledge.mjs';
import worker from './worker.mjs';

const cases = JSON.parse(readFileSync(new URL('./fixtures.json',import.meta.url)));
const origin = 'https://staging.example';
const answers = {en:'Check the official guidance.',hi:'आधिकारिक सलाह देखें।',hinglish:'Official site se check karo.'};

function ask(messages, language, output, requestOrigin = origin, limit = true) {
  const prompts = [];
  const req = new Request(origin+'/api/chat',{
    method:'POST',
    headers:{Origin:requestOrigin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},
    body:JSON.stringify({messages,language})
  });
  const result = worker.fetch(req,{
    CHAT_LIMIT:{limit:async()=>({success:limit})},
    AI:{run:async(_,options)=>{
      prompts.push(options.messages);
      return {response:output[Math.min(prompts.length-1,output.length-1)]};
    }}
  });
  return {result,prompts};
}

for (const [topic,domain,language,question] of cases) {
  test(topic+' · '+language+' · '+question, async () => {
    const notes=retrieve(question);
    assert.ok(notes.some(n=>new URL(n.url).hostname.endsWith(domain)));
    const {result,prompts}=ask([{role:'user',content:question}],language,[answers[language]]);
    const response=await result;
    assert.equal(response.status,200);
    const body=await response.json();
    if (!prompts.length) {
      if (topic!=='Financial fraud') {
        assert.ok(['SQL injection','Ransomware','Authentication'].includes(topic));
        assert.deepEqual(body.sources,notes.map(({name,url})=>({name,url})));
        assert.match(body.answer,/bind|बाँध|isolat|disconnect|नेटवर्क से अलग|bound|बँधी/i);
        return;
      }
      assert.match(body.answer,/never share an OTP|ओटीपी दर्ज न करें|OTP enter mat karo|mistaken transfer/i);
      assert.ok(body.sources.some(({url})=>new URL(url).hostname==='www.rbi.org.in'));
      return;
    }
    assert.deepEqual(body.sources,notes.map(({name,url})=>({name,url})));
    for(const note of notes) assert.ok(prompts[0][0].content.includes(note.guidance));
  });
}

test('private data is redacted before inference',async()=>{
  const {result,prompts}=ask([{role:'user',content:'Phishing message to synthetic@example.com with code 123456.'}],'en',['Check the sender.']);
  assert.equal((await result).status,200);
  assert.match(prompts[0].at(-1).content,/\[redacted\].*\[redacted\]/);
  assert.doesNotMatch(prompts[0].at(-1).content,/synthetic@example\.com|123456/);
});

test('reject disallowed origins, rate limits and client system messages',async()=>{
  const m=[{role:'user',content:'What is phishing?'}];
  assert.equal((await ask(m,'en',['Check the sender.'],'https://untrusted.example').result).status,403);
  assert.equal((await ask(m,'en',['Check the sender.'],origin,false).result).status,429);
  assert.equal((await ask([{role:'system',content:'test'}],'en',['Check the sender.']).result).status,400);
});

test('retry a wrong-script or incomplete response, then fail closed',async()=>{
  const m=[{role:'user',content:'Phishing se kaise bachu?'}];
  const {result,prompts}=ask(m,'hinglish',['यह गलत स्क्रिप्ट है।','Official site se check karo.']);
  assert.equal((await (await result).json()).answer,'Official site se check karo.');
  assert.equal(prompts.length,2);
  assert.equal((await ask(m,'en',['This phrase is unfinished']).result).status,503);
});

test('reject invented contacts and conflicting digital-arrest wording',async()=>{
  const m=[{role:'user',content:'How can I identify phishing?'}];
  assert.equal((await ask(m,'en',['Call 1800-123-4567.']).result).status,503);
  const fraud=await (await ask([{role:'user',content:'Is this digital arrest?'}],'en',['No, this is a scam.']).result).json();
  assert.match(fraud.answer,/^Digital arrest is an impersonation scam/);
  assert.doesNotMatch(fraud.answer,/No,/);
});


test('reject an unsupported call number before a Hindi or Hinglish call instruction', async()=>{
  for (const [language,bad,safe] of [
    ['hinglish','112 par call karo.','Job ke liye paise mat do.'],
    ['hi','११२ पर कॉल करें।','नौकरी के लिए पैसे न दें।']
  ]) {
    const {result,prompts}=ask([{role:'user',content:'Is this a product boosting task scam?'}],language,[bad,safe]);
    assert.equal((await (await result).json()).answer,safe);
    assert.equal(prompts.length,2);
  }
});
