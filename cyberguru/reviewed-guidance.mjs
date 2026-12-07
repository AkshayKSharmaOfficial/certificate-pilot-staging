const guidance = [
  {
    source:'OWASP · SQL injection prevention',
    matches:/sql injection|parameterized|prepared statement|एसक्यूएल इंजेक्शन/i,
    answers:{
      en:'Use prepared statements and bind untrusted values as parameters so the database treats them as data, not SQL code. If an identifier cannot be bound, choose it from a fixed allowlist. This addresses SQL injection in those queries; it does not protect against unrelated attacks.',
      hi:'तैयार SQL स्टेटमेंट में बाहरी मान पैरामीटर के रूप में बाँधें। डेटाबेस उन्हें डेटा समझता है, SQL कोड नहीं। जिन पहचानकर्ताओं को बाँधना संभव नहीं है, उनके लिए पहले से तय सुरक्षित सूची का उपयोग करें। यह उन क्वेरी में SQL इंजेक्शन रोकने में मदद करता है।',
      hinglish:'Prepared statements use karo aur untrusted values ko parameters ki tarah bind karo. Database unhe data samajhta hai, SQL code nahi. Jo identifiers bind nahi ho sakte, unhe fixed allowlist se select karo. Isse un queries mein SQL injection roka ja sakta hai.'
    }
  },
  {
    source:'CISA and MS-ISAC · Ransomware response',
    matches:/ransomware|रैनसमवेयर|रैंसमवेयर|files encrypted|encrypted files/i,
    answers:{
      en:'Immediately isolate affected devices from the network to limit spread. Disconnecting the network does not guarantee that encryption already running on the device will stop. Notify your IT or incident response team and coordinate containment and recovery.',
      hi:'फैलाव सीमित करने के लिए प्रभावित डिवाइस तुरंत नेटवर्क से अलग करें। नेटवर्क से अलग करने से डिवाइस पर पहले से चल रहा एन्क्रिप्शन रुकने की गारंटी नहीं है। अपनी आईटी या घटना प्रतिक्रिया टीम को तुरंत सूचित करें।',
      hinglish:'Affected device ko turant network se disconnect karo taaki spread kam ho. Network disconnect karne se device par chal rahi encryption rukne ki guarantee nahi hai. IT ya incident response team ko turant batao aur recovery unke saath coordinate karo.'
    }
  },
  {
    source:'NIST · Authentication and authenticators',
    matches:/passkeys?|पासकी|security key|सिक्योरिटी की|phishing-resistant/i,
    answers:{
      en:'A WebAuthn security key or passkey uses a public-key credential bound to the legitimate service. A lookalike site cannot use the credential for that service. This binding provides phishing resistance; a USB connection, tap or separate physical device is not the reason.',
      hi:'WebAuthn सुरक्षा कुंजी या पासकी की सार्वजनिक-कुंजी पहचान असली सेवा से बँधी होती है। नकली वेबसाइट उस सेवा के लिए उसका उपयोग नहीं कर सकती। फ़िशिंग से सुरक्षा इसी बंधन से मिलती है। हर पासकी के लिए अलग भौतिक उपकरण आवश्यक नहीं है।',
      hinglish:'WebAuthn security key ya passkey ka public-key credential asli service se bound hota hai. Nakli site us service ke liye credential use nahi kar sakti. Phishing resistance is binding se milti hai. Har passkey ke liye alag physical device zaroori nahi hai.'
    }
  }
];

export function reviewedGuidance(question, language, notes) {
  const topic=guidance.find(entry=>entry.matches.test(question) && notes.some(note=>note.name===entry.source));
  return topic?.answers[language];
}
