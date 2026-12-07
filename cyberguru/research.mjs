// Only fixed official endpoints. User text, URLs, and source prose never reach fetch or the model.
const CATALOG = 'https://raw.githubusercontent.com/cisagov/kev-data/develop/known_exploited_vulnerabilities.json';
const CATALOG_PRIMARY = 'https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json';
const CVE_API = 'https://cveawg.mitre.org/api/cve/';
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
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),8000);
  try {
    const res=await fetch(url,{redirect:'error',signal:controller.signal,headers:{Accept:'application/json'}});
    if (!res.ok || !res.body) throw new ResearchError('HTTP '+res.status);
    return await readJson(res,maxBytes);
  } catch (error) {
    throw error instanceof ResearchError ? error : new ResearchError(controller.signal.aborted?'timeout':'transport');
  } finally { clearTimeout(timer); }
}

class ResearchError extends Error {}
async function readJson(res,maxBytes) {
  const reader=res.body.getReader();
  const text=new TextDecoder('utf-8',{fatal:true});
  let size=0, body='';
  try {
    while (true) {
      const {value,done}=await reader.read();
      if (done) break;
      size+=value.length;
      if (size>maxBytes) throw new ResearchError('size limit');
      body+=text.decode(value,{stream:true});
    }
    try { return JSON.parse(body+text.decode()); } catch { throw new ResearchError("invalid JSON"); }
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
    const last=await this.storage.get('lastAttempt');
    if (last && Date.now()-last<60_000) return read ? Response.json(null) : new Response(null,{status:409});
    await this.storage.put('lastAttempt',Date.now());
    try {
      let next, status;
      for (const url of [CATALOG, CATALOG_PRIMARY]) {
        try { next=validateCatalog(await fetchJson(url,4_000_000)); }
        catch (error) { status=error.message; continue; }
        if (next) break;
      }
      if (!next || (previous && (next.released<previous.released ||
          Object.keys(previous.entries).some(id=>!next.entries[id] || next.entries[id]!==previous.entries[id])))) {
        return Response.json({issue:status??'catalog validation'},{status:422});
      }
      const snapshot={...next,checkedAt:new Date().toISOString(),
        ...(read ? {} : {scheduledAt:new Date().toISOString()})};
      await this.storage.put('catalog',snapshot);
      return read ? Response.json(snapshot) : new Response(null,{status:204});
    } catch { return new Response(null,{status:503}); }
  }
}

function catalog(env) { return env.RESEARCH.get(env.RESEARCH.idFromName('official-kev')); }
export async function refreshCatalog(env) {
  return catalog(env).fetch('https://internal.invalid/catalog',{method:'POST'});
}

export function detectLanguage(question) {
  if (/[\u0900-\u097f]/u.test(question)) return 'hi';
  return /\b(?:hai|hain|kya|kaise|karo|karun|kaunsi|chahiye|nahi|mein|batao|aur|mujhe)\b/i.test(question) ? 'hinglish' : 'en';
}

export async function research(question,language,env) {
  const id=question.match(/\bCVE-\d{4}-\d{4,10}\b/i)?.[0]?.toUpperCase();
  const latest=/latest (?:cyber|vulnerabilit|security advisory|cisa|kev)|आज की.*(?:साइबर|सुरक्षा)|(?:latest|aaj).*advisory|latest.*threat/i.test(question);
  const check=/fact[- ]check|verify (?:this|a|the) (?:news|claim|advisory|alert)|fake news|फर्जी खबर|दावे की जांच|sach hai ya fake/i.test(question);
  if (!id && !latest && !check) return null;
  const mode=language==='auto' ? detectLanguage(question) : language;
  const say=(en,hi,hinglish)=>({en,hi,hinglish})[mode]??en;
  const sources=[];
  if (check && !id) {
    return {answer:say(
      'Unverified. This preview cannot verify an open-ended claim from the text alone. Give a public CVE ID if one is cited. An absence of evidence is not proof that a claim is false.',
      'असत्यापित। केवल संदेश से इस दावे की पुष्टि नहीं हो सकी। अगर सार्वजनिक CVE ID दी गई है, तो उसे साझा करें। सबूत न मिलना दावे को झूठा सिद्ध नहीं करता।',
      'Unverified. Sirf message se claim verify nahi ho saka. Agar public CVE ID di hai, to woh share karo. Evidence na milna claim ko jhootha sabit nahi karta.'
    ),sources};
  }

  const diagnostics={};
  const [snapshot, record, cveProgram]=await Promise.all([
    catalog(env).fetch('https://internal.invalid/catalog').then(async r=>{
      const body=await r.json();
      if (!r.ok) diagnostics.cisa=body?.issue??'catalog unavailable';
      return r.ok?body:null;
    }).catch(()=>{ diagnostics.cisa='storage or transport'; return null; }),
    id ? fetchJson(NVD+'?cveId='+encodeURIComponent(id),512_000).then(body=>{
      const cve=body?.vulnerabilities?.find(row=>row?.cve?.id===id)?.cve;
      return date(cve?.published) ? {published:date(cve.published),modified:date(cve.lastModified),rejected:cve.vulnStatus==='Rejected'} : null;
    }).catch(error=>{ diagnostics.nvd=error instanceof ResearchError ? error.message : 'schema'; return null; }) : null,
    id ? fetchJson(CVE_API+encodeURIComponent(id),512_000).then(body=>{
      const meta=body?.cveMetadata;
      if (meta?.cveId!==id || !['PUBLISHED','REJECTED'].includes(meta.state)) return null;
      const published=date(meta.datePublished);
      return published || meta.state==='REJECTED' ? {published,rejected:meta.state==='REJECTED'} : null;
    }).catch(error=>{ diagnostics.cve=error instanceof ResearchError ? error.message : 'schema'; return null; }) : null
  ]);
  const fresh=snapshot && Date.now()-Date.parse(snapshot.checkedAt)<2*DAY &&
    Date.now()-Date.parse(snapshot.released)<14*DAY;
  if (snapshot) sources.push({name:'CISA KEV · '+snapshot.released,url:CISA});
  const provenance=(snapshot?.scheduledAt ? say('Last scheduled validation: ','पिछली निर्धारित जाँच: ','Pichla scheduled check: ')+snapshot.scheduledAt+'\n' : '') + (snapshot ? say(
    'CISA catalog snapshot: '+snapshot.released+' (checked '+snapshot.checkedAt.slice(0,10)+').'+(fresh?'':' The snapshot may be stale.'),
    'CISA कैटलॉग: '+snapshot.released+' (जाँच '+snapshot.checkedAt.slice(0,10)+')।'+(fresh?'':' जानकारी पुरानी हो सकती है।'),
    'CISA catalog: '+snapshot.released+' (check '+snapshot.checkedAt.slice(0,10)+').'+(fresh?'':' Snapshot purana ho sakta hai.')
  ) : say('CISA catalog retrieval is unavailable.','CISA कैटलॉग उपलब्ध नहीं है।','CISA catalog abhi available nahi hai.'));
  if (!id) {
    const rows=Object.entries(snapshot?.entries??{}).sort((a,b)=>b[1].localeCompare(a[1])||b[0].localeCompare(a[0])).slice(0,5);
    const label=say('Recent entries by CISA catalog addition date','CISA कैटलॉग में हाल में जोड़ी गई प्रविष्टियाँ','CISA catalog mein recent additions');
    return {answer:provenance+(rows.length?'\n\n'+label+'\n'+rows.map(([c,d])=>c+' · '+d).join('\n'):''),sources, diagnostics};
  }
  const lines=[id];
  if (record) {
    sources.unshift({name:'NIST NVD · '+record.published,url:'https://nvd.nist.gov/vuln/detail/'+id});
    lines.push(say('NVD live lookup: published ','NVD की लाइव जाँच में प्रकाशन: ','NVD live check mein publication: ')+record.published+
      (record.modified?say(', last modified ',', अंतिम संशोधन ',', last update ')+record.modified:'')+'.');
  } else lines.push(say('NVD did not return a verifiable record.','NVD से सत्यापन योग्य रिकॉर्ड नहीं मिला।','NVD se verify karne layak record nahi mila.'));
  lines.push(provenance);
  if (cveProgram) {
    sources.push({name:'CVE Program'+(cveProgram.published?' · '+cveProgram.published:''),url:'https://www.cve.org/CVERecord?id='+id});
    lines.push(cveProgram.rejected
      ? say('The CVE Program marks this record rejected.','CVE Program ने यह रिकॉर्ड अस्वीकृत किया है।','CVE Program mein yeh record rejected hai.')
      : say('CVE Program live lookup: published ','CVE Program की लाइव जाँच में प्रकाशन: ','CVE Program live check mein publication: ')+cveProgram.published+'.');
    if (record && record.rejected!==cveProgram.rejected) {
      lines.push(say('NVD and the CVE Program disagree on the status. Check both records before acting.','NVD और CVE Program में स्थिति अलग है। कार्रवाई से पहले दोनों रिकॉर्ड देखें।','NVD aur CVE Program ka status alag hai. Action se pehle dono records dekho.'));
    }
  }
  const added=snapshot?.entries?.[id];
  if ((record?.rejected || cveProgram?.rejected) && added) lines.push(say('Conflicting records. A CVE source marks this ID rejected, while CISA lists it. Verify before acting.','रिकॉर्डों में विरोध है। एक CVE स्रोत ने ID अस्वीकृत की है, लेकिन CISA में यह दर्ज है। पुष्टि करें।','Records conflict karte hain. Ek CVE source mein ID rejected hai lekin CISA mein listed hai. Pehle verify karo.'));
  else if (record?.rejected) lines.push(say('NVD marks this ID rejected.','NVD के अनुसार यह ID अस्वीकृत है।','NVD mein yeh ID rejected hai.'));
  else if (added) lines.push(say('CISA lists known exploitation. Catalog addition date: ','CISA में ज्ञात शोषण दर्ज है। सूची में जोड़ने की तारीख: ','CISA mein known exploitation listed hai. Catalog mein add hone ki date: ')+added+'.');
  else if (snapshot) lines.push(say('This ID is absent from the snapshot. That does not establish that it has never been exploited.','इस प्रति में ID नहीं है। इससे यह साबित नहीं होता कि इसका कभी शोषण नहीं हुआ।','Is snapshot mein ID nahi hai. Isse yeh prove nahi hota ki exploitation kabhi nahi hua.'));
  lines.push(say('These records verify only the facts shown. Other claims in the submitted text remain unverified.','इन रिकॉर्डों से केवल ऊपर बताए तथ्य सत्यापित होते हैं। संदेश के अन्य दावे असत्यापित हैं।','In records se sirf upar diye facts verify hote hain. Message ke baaki claims unverified hain.'));
  return {answer:lines.join('\n'),sources, diagnostics};
}
