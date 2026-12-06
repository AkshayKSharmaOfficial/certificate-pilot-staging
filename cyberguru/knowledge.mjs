// ChatGPT-assisted summaries of official publications. URLs are never supplied by the model.
const notes = [
  {
    name: 'RBI · BE(A)WARE: phishing and vishing',
    url: 'https://www.rbi.org.in/commonman/Upload/english/Content/PDFs/English%20BEAWARE.pdf#page=6',
    terms: ['phishing','vishing','फिशिंग','फ़िशिंग','link','लिंक','sms','kyc','केवाईसी','email','ईमेल'],
    guidance: 'Avoid opening unexpected links or attachments. Contact your bank using its official app, website or a number you obtained independently. Never reveal OTPs, PINs, passwords or card security codes.'
  },
  {
    name: 'RBI · Financial fraud reporting and KYC scams',
    url: 'https://www.rbi.org.in/FinancialEducation/FLW2026/English/69656_RBI%20FLW%20KYC%20Fraud%20POSM_Leaflet%20A5.pdf',
    terms: ['upi','यूपीआई','fraud','ठगी','धोखाधड़ी','bank','बैंक','transaction','पैसे','paisa','otp','ओटीपी','1930','kyc'],
    guidance: 'Report financial fraud promptly at India’s cybercrime reporting portal or by calling 1930. Do not share OTPs, PINs or passwords, or enter KYC details through an unknown link.'
  },
  {
    name: 'Ministry of Home Affairs · Digital arrest advisory',
    url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2020570',
    terms: ['digital arrest','डिजिटल अरेस्ट','डिजिटल गिरफ्तारी','video call','वीडियो कॉल','police','पुलिस','parcel','पार्सल','cbi'],
    guidance: 'Fraudsters impersonate authorities and demand money to settle a fake case, sometimes keeping victims on video. End the call, independently verify the claim through official channels, and report it. Do not pay the caller.'
  },
  {
    name: 'I4C · National Cyber Crime Reporting Portal',
    url: 'https://cybercrime.gov.in/',
    terms: ['report','complaint','शिकायत','रिपोर्ट','1930','cybercrime','साइबर अपराध'],
    guidance: 'India’s National Cyber Crime Reporting Portal accepts cybercrime complaints. Financial cyber fraud can also be reported by calling 1930.'
  },
  {
    name: 'CERT-In · Cyber Swachhta Kendra',
    url: 'https://www.cert-in.org.in/csk/index.html',
    terms: ['malware','मैलवेयर','virus','वायरस','botnet','infected','संक्रमित','antivirus'],
    guidance: 'Cyber Swachhta Kendra is CERT-In’s botnet cleaning and malware analysis centre. Use the official site to locate published cleaning resources.'
  },
  {"name":"OWASP · SQL injection prevention","url":"https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html","terms":["sql injection","parameterized","prepared statement","एसक्यूएल इंजेक्शन"],"guidance":"Use prepared statements with parameter binding to separate SQL code from data. Apply least privilege to database accounts; escaping alone is not the preferred primary defense."},
  {"name":"OWASP · Cross-site scripting prevention","url":"https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html","terms":["xss","cross-site scripting","एक्सएसएस","output encoding","आउटपुट एन्कोडिंग","एचटीएमएल सैनिटाइज़ेशन","html सैनिटाइज़ेशन","html sanitization"],"guidance":"Render untrusted text with safe sinks such as textContent and use context-specific output encoding. If intentionally rendering untrusted HTML, use a maintained HTML sanitizer. Output encoding displays data as text in a specific context; it does not sanitize HTML. Parsing HTML alone does not make it safe."},
  {"name":"NIST · Zero Trust Architecture","url":"https://csrc.nist.gov/pubs/sp/800/207/final","terms":["zero trust","ज़ीरो ट्रस्ट","जीरो ट्रस्ट","network location"],"guidance":"Zero trust does not grant implicit trust based on network location or asset ownership. Authentication and authorization are performed before granting access to a resource."},
  {"name":"CISA and MS-ISAC · Ransomware response","url":"https://www.cisa.gov/sites/default/files/publications/CISA_MS-ISAC_Ransomware%20Guide_S508C.pdf#page=11","terms":["ransomware","रैनसमवेयर","रैंसमवेयर","files encrypted","encrypted files"],"guidance":"Identify affected systems and isolate them from the network promptly to contain spread. Coordinate with incident responders and prioritize critical services for restoration."}
];

export function retrieve(question) {
  const query = question.normalize('NFKC').toLowerCase();
  return notes.map(note=>({note, score:note.terms.reduce((sum,term)=>sum+(query.includes(term)?1:0),0)}))
    .filter(match=>match.score>0).sort((a,b)=>b.score-a.score).slice(0,2).map(match=>match.note);
}
