// Only fixed official endpoints. User text, URLs, and source prose never reach fetch or the model.
const CATALOG = 'https://raw.githubusercontent.com/cisagov/kev-data/develop/known_exploited_vulnerabilities.json';
const CISA = 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog';
const NVD = 'https://services.nvd.nist.gov/rest/json/cves/2.0';
const CVE = /^CVE-\d{4}-\d{4,10}$/;
const DAY = 86_400_000;
const date = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value)) return null;
  const time = Date.parse(value);
  const day = value.slice(0,10);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0,10) === day &&
    time <= Date.now()+DAY ? day : null;
};

async function fetchJson(url, maxBytes) {
  const res = await fetch(url,{redirect:'error',signal:AbortSignal.timeout(4000),headers:{Accept:'application/json'}});
  if (!res.ok || !res.body) throw Error('Source unavailable');
  const reader=res.body.getReader();
  const text=new TextDecoder('utf-8',{fatal:true});
  let size=0, body='';
  try {
    while (true) {
      const {value,done}=await reader.read();
      if (done) break;
      size+=value.length;
      if (size>maxBytes) throw Error('Feed too large');
      body+=text.decode(value,{stream:true});
    }
    return JSON.parse(body+text.decode());
  } finally {
    await reader.cancel().catch(()=>{});
  }
}

export function validateCatalog(body) {
  const released = date(body?.dateReleased);
  const items = body?.vulnerabilities;
  if (!released || Date.parse(released)<Date.now()-120*DAY ||
      !Array.isArray(items) || items.length<100 || items.length>10000 || body.count!==items.length) return null;
  const entries=Object.create(null);
  for (const row of items) {
    const added=date(row?.dateAdded);
    if (!CVE.test(row?.cveID??'') || !added || added>released || Object.hasOwn(entries,row.cveID)) return null;
    entries[row.cveID]=added;
  }
  return {released,entries};
}

export class ResearchCatalog {
  constructor(ctx) { this.storage=ctx.storage; }
  async fetch(request) {
    const previous=await this.storage.get('catalog');
    const read=request.method==='GET';
    if (read && previous) return Response.json(previous);
    if (!read && request.method!=='POST') return new Response(null,{status:405});
    const acquired=await this.storage.transaction(async tx=>{
      const last=await tx.get('lastAttempt');
      if (last && Date.now()-last<60_000) return false;
      await tx.put('lastAttempt',Date.now());
      return true;
    });
    if (!acquired) return read ? Response.json(null) : new Response(null,{status:204});
    try {
      const next=validateCatalog(await fetchJson(CATALOG,3_000_000));
      if (!next || (previous && (next.released<previous.released ||
          Object.keys(previous.entries).some(id=>!next.entries[id] || next.entries[id]!==previous.entries[id])))) {
        return new Response(null,{status:422});
      }
      const snapshot={...next,checkedAt:new Date().toISOString()};
      await this.storage.put('catalog',snapshot);
      return read ? Response.json(snapshot) : new Response(null,{status:204});
    } catch { return new Response(null,{status:503}); }
  }
}

function catalog(env) { return env.RESEARCH.get(env.RESEARCH.idFromName('official-kev')); }
export async function refreshCatalog(env) {
  return catalog(env).fetch('https://internal.invalid/catalog',{method:'POST'});
}

export async function research(question,language,env) {
  const id=question.match(/\bCVE-\d{4}-\d{4,10}\b/i)?.[0]?.toUpperCase();
  const latest=/latest (?:cyber|vulnerabilit|security advisory|cisa|kev)|आज की.*(?:साइबर|सुरक्षा)|(?:latest|aaj).*advisory|latest.*threat/i.test(question);
  const check=/fact[- ]check|verify (?:this|a|the) (?:news|claim|advisory|alert)|fake news|फर्जी खबर|दावे की जांच|sach hai ya fake/i.test(question);
  if (!id && !latest && !check) return null;
  const mode=language==='auto' ? (/[\u0900-\u097f]/u.test(question)?'hi':/\b(?:hai|kya|aaj|kaise|karo)\b/i.test(question)?'hinglish':'en') : language;
  const say=(en,hi,hinglish)=>({en,hi,hinglish})[mode]??en;
  const sources=[];
  if (check && !id) {
    return {answer:say(
      'Unverified. This preview cannot verify an open-ended claim from the text alone. Give a public CVE ID if one is cited. An absence of evidence is not proof that a claim is false.',
      'असत्यापित। केवल संदेश से इस दावे की पुष्टि नहीं हो सकी। अगर सार्वजनिक CVE ID दी गई है, तो उसे साझा करें। सबूत न मिलना दावे को झूठा सिद्ध नहीं करता।',
      'Unverified. Sirf message se claim verify nahi ho saka. Agar public CVE ID di hai, to woh share karo. Evidence na milna claim ko jhootha sabit nahi karta.'
    ),sources};
  }

  const [snapshot, record]=await Promise.all([
    catalog(env).fetch('https://internal.invalid/catalog').then(r=>r.ok?r.json():null).catch(()=>null),
    id ? fetchJson(NVD+'?cveId='+encodeURIComponent(id),128_000).then(body=>{
      const cve=body?.vulnerabilities?.find(row=>row?.cve?.id===id)?.cve;
      return date(cve?.published) ? {published:date(cve.published),modified:date(cve.lastModified),rejected:cve.vulnStatus==='Rejected'} : null;
    }).catch(()=>null) : null
  ]);
  const fresh=snapshot && Date.now()-Date.parse(snapshot.checkedAt)<2*DAY &&
    Date.now()-Date.parse(snapshot.released)<14*DAY;
  if (snapshot) sources.push({name:'CISA KEV · '+snapshot.released,url:CISA});
  const provenance=snapshot ? say(
    'CISA catalog snapshot: '+snapshot.released+' (checked '+snapshot.checkedAt.slice(0,10)+').'+(fresh?'':' The snapshot may be stale.'),
    'CISA कैटलॉग: '+snapshot.released+' (जाँच '+snapshot.checkedAt.slice(0,10)+')।'+(fresh?'':' जानकारी पुरानी हो सकती है।'),
    'CISA catalog: '+snapshot.released+' (check '+snapshot.checkedAt.slice(0,10)+').'+(fresh?'':' Snapshot purana ho sakta hai.')
  ) : say('CISA catalog retrieval is unavailable.','CISA कैटलॉग उपलब्ध नहीं है।','CISA catalog abhi available nahi hai.');
  if (!id) {
    const rows=Object.entries(snapshot?.entries??{}).sort((a,b)=>b[1].localeCompare(a[1])||b[0].localeCompare(a[0])).slice(0,5);
    const label=say('Recent entries by CISA catalog addition date','CISA कैटलॉग में हाल में जोड़ी गई प्रविष्टियाँ','CISA catalog mein recent additions');
    return {answer:provenance+(rows.length?'\n\n'+label+'\n'+rows.map(([c,d])=>c+' · '+d).join('\n'):''),sources};
  }
  const lines=[id];
  if (record) {
    sources.unshift({name:'NIST NVD · '+record.published,url:'https://nvd.nist.gov/vuln/detail/'+id});
    lines.push(say('NVD live lookup: published ','NVD की लाइव जाँच में प्रकाशन: ','NVD live check mein publication: ')+record.published+
      (record.modified?say(', last modified ',', अंतिम संशोधन ',', last update ')+record.modified:'')+'.');
  } else lines.push(say('NVD did not return a verifiable record.','NVD से सत्यापन योग्य रिकॉर्ड नहीं मिला।','NVD se verify karne layak record nahi mila.'));
  lines.push(provenance);
  const added=snapshot?.entries?.[id];
  if (record?.rejected && added) lines.push(say('Conflicting records. NVD marks this ID rejected, while CISA lists it. Verify before acting.','रिकॉर्डों में विरोध है। NVD ने ID अस्वीकृत की है, लेकिन CISA में यह दर्ज है। पुष्टि करें।','Records conflict karte hain. NVD mein ID rejected hai lekin CISA mein listed hai. Pehle verify karo.'));
  else if (record?.rejected) lines.push(say('NVD marks this ID rejected.','NVD के अनुसार यह ID अस्वीकृत है।','NVD mein yeh ID rejected hai.'));
  else if (added) lines.push(say('CISA lists known exploitation. Catalog addition date: ','CISA में ज्ञात शोषण दर्ज है। सूची में जोड़ने की तारीख: ','CISA mein known exploitation listed hai. Catalog mein add hone ki date: ')+added+'.');
  else if (snapshot) lines.push(say('This ID is absent from the snapshot. That does not establish that it has never been exploited.','इस प्रति में ID नहीं है। इससे यह साबित नहीं होता कि इसका कभी शोषण नहीं हुआ।','Is snapshot mein ID nahi hai. Isse yeh prove nahi hota ki exploitation kabhi nahi hua.'));
  lines.push(say('These records verify only the facts shown. Other claims in the submitted text remain unverified.','इन रिकॉर्डों से केवल ऊपर बताए तथ्य सत्यापित होते हैं। संदेश के अन्य दावे असत्यापित हैं।','In records se sirf upar diye facts verify hote hain. Message ke baaki claims unverified hain.'));
  return {answer:lines.join('\n'),sources};
}
