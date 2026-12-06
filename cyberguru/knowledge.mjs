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
  }
];

export function retrieve(question) {
  const query = question.normalize('NFKC').toLowerCase();
  return notes.map(note=>({note, score:note.terms.reduce((sum,term)=>sum+(query.includes(term)?1:0),0)}))
    .filter(match=>match.score>0).sort((a,b)=>b.score-a.score).slice(0,2).map(match=>match.note);
}
