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
  {"name":"CISA and MS-ISAC · Ransomware response","url":"https://www.cisa.gov/sites/default/files/publications/CISA_MS-ISAC_Ransomware%20Guide_S508C.pdf#page=11","terms":["ransomware","रैनसमवेयर","रैंसमवेयर","files encrypted","encrypted files"],"guidance":"Identify affected systems and isolate them from the network promptly to contain spread. Coordinate with incident responders and prioritize critical services for restoration."},
  {"name":"NIST · Authentication and authenticators","url":"https://pages.nist.gov/800-63-4/sp800-63b.html","terms":["passkey","passkeys","पासकी","mfa","multi-factor authentication","बहु-कारक","phishing-resistant","security key","सिक्योरिटी की","password policy","पासवर्ड नीति"],"guidance":"Passwords alone are not phishing-resistant. Prefer a phishing-resistant authenticator, such as a properly implemented WebAuthn security key or passkey. A passkey is a public-key credential, not necessarily a separate physical device. Depending on the implementation, it may sync across devices. A physical security key is one possible way to hold a credential. NIST's 15-character minimum applies to single-factor passwords in the standard's scope; a password used within MFA may be shorter, subject to the standard's minimum."},
  {"name":"OWASP · Password storage","url":"https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html","terms":["argon2id","bcrypt","password storage","password hashing","unique salt","पासवर्ड स्टोरेज","पासवर्ड हैश","सॉल्ट"],"guidance":"Store passwords with a slow dedicated password hash, preferably Argon2id where available. Use a unique salt per stored password. Salts prevent reuse of precomputed tables across accounts, but attackers can still guess individual passwords. Plaintext storage and fast general-purpose hashes alone are unsuitable."},
  {"name":"FTC · QR-code scams","url":"https://consumer.ftc.gov/consumer-alerts/2023/12/scammers-hide-harmful-links-qr-codes-steal-your-information","terms":["qr code","qr scan","qr sticker","क्यूआर","क्यू आर","क्यू-आर","parking meter"],"guidance":"An unexpected or tampered QR code can lead to a fraudulent site. Inspect the destination and, when unsure, use the official service app or enter a known address yourself. Do not enter sensitive information after following a suspicious code."},
  {"name":"FTC · Task and job scams","url":"https://consumer.ftc.gov/consumer-alerts/2025/08/how-spot-avoid-task-scams","terms":["task scam","job scam","product boosting","optimization job","pay to get paid","जॉब स्कैम","टास्क स्कैम","रेटिंग वाला काम"],"guidance":"Unexpected messages offering paid ratings or product boosting can be task scams. A demand to deposit money to unlock earnings is a warning sign. Do not send money to obtain a job or collect supposed earnings."},
  {"name":"FTC · Tech-support scams","url":"https://consumer.ftc.gov/consumer-alerts/2025/04/seemingly-urgent-security-messages-could-lead-tech-support-scams","terms":["tech support","security popup","support scam","टेक सपोर्ट","सिक्योरिटी पॉपअप","support pop-up"],"guidance":"A pop-up that claims an urgent infection and asks you to call a number can be a tech-support scam. Ignore the number and use contact details from the vendor's official website."},
  {"name":"OWASP · CSRF prevention","url":"https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html","terms":["csrf","cross-site request forgery","सीएसआरएफ","synchronizer token","samesite"],"guidance":"For session-based applications, use framework-provided CSRF defenses or validate server-generated tokens on state-changing requests. In a synchronizer-token design, use a form field or custom request header to carry the token back, and compare it to the value held in the server-side session. A cookie by itself is not proof of request intent. SameSite cookies provide defense in depth; they do not universally replace CSRF tokens."},
  {"name":"OWASP · Safe application logging","url":"https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html","terms":["application logs","log passwords","logging","log access tokens","ऐप लॉग","लॉगिंग","लॉग में"],"guidance":"Exclude authentication passwords and access tokens from application logs. Redact sensitive data, restrict log access and sanitize untrusted log fields."},
  {"name":"CISA · Software updates","url":"https://www.cisa.gov/sites/default/files/2023-09/CISA_Web-Page-Animation_Software-Updates_Audio-Descriptions.pdf#page=1","terms":["software update","automatic updates","patching","software patches","सॉफ्टवेयर अपडेट","सॉफ़्टवेयर अपडेट","ऑटो अपडेट","सुरक्षा पैच"],"guidance":"Install software updates promptly from trusted vendor channels and enable automatic updates where practical. Updates can fix security flaws."}
];

export function retrieve(question) {
  const query = question.normalize('NFKC').toLowerCase();
  return notes.map(note=>({note, score:note.terms.reduce((sum,term)=>sum+(query.includes(term)?1:0),0)}))
    .filter(match=>match.score>0).sort((a,b)=>b.score-a.score).slice(0,2).map(match=>match.note);
}
