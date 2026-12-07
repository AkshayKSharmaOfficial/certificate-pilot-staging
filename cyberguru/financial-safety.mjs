const otp = /\botp\b|ओटीपी/i;
const caller = /\b(?:call(?:er|ing)?|phone|bank|asked?|maang\w*)\b|कॉल|फोन|बैंक|मांग|माँग/i;
const upi = /\bupi\b|यूपीआई/i;
const mistakenTransfer = /wrong (?:person|recipient|beneficiary)|(?:galat|ghalat) (?:aadmi|insaan|account)|गलत (?:व्यक्ति|खाते|नंबर)/i;

export function financialSafety(question, language) {
  if (otp.test(question) && caller.test(question)) {
    return {
      en:'Never share an OTP with a caller or enter it to follow a caller’s instructions. End the call and contact your bank independently using its official app, website, or a number you already trust. If you already shared it or see an unauthorized transaction, alert your bank immediately and report financial cyber fraud on 1930.',
      hi:'कॉलर को ओटीपी कभी न बताएं और उसके कहने पर ओटीपी दर्ज न करें। कॉल काटें और बैंक के आधिकारिक ऐप, वेबसाइट या भरोसेमंद नंबर से खुद संपर्क करें। अगर ओटीपी दे चुके हैं या अनधिकृत लेनदेन दिखे, तुरंत बैंक को सूचित करें और वित्तीय साइबर धोखाधड़ी की रिपोर्ट 1930 पर करें।',
      hinglish:'Caller ko OTP kabhi mat batao aur uske kehne par OTP enter mat karo. Call kaat do aur bank ki official app, website ya trusted number se khud contact karo. Agar OTP share kar diya hai ya unauthorized transaction dikhe, bank ko turant batao aur financial cyber fraud ko 1930 par report karo.'
    }[language];
  }
  if (upi.test(question) && mistakenTransfer.test(question)) {
    return {
      en:'Contact your bank or UPI app support promptly and keep the transaction reference. If you entered the wrong recipient, explain it as a mistaken transfer. If you were deceived or see an unauthorized payment, alert your bank immediately and call 1930 to report financial cyber fraud.',
      hi:'जल्द अपने बैंक या यूपीआई ऐप की सहायता सेवा से संपर्क करें और लेनदेन का संदर्भ नंबर सुरक्षित रखें। गलत प्राप्तकर्ता चुन लिया था तो इसे गलती से हुआ ट्रांसफ़र बताएं। अगर धोखा हुआ या अनधिकृत भुगतान दिखा, तुरंत बैंक को सूचित करें और वित्तीय साइबर धोखाधड़ी की रिपोर्ट 1930 पर करें।',
      hinglish:'Bank ya UPI app support se jaldi contact karo aur transaction reference sambhal kar rakho. Agar galat recipient select hua tha, use mistaken transfer ke roop mein batao. Agar dhokha hua ya unauthorized payment dikha, bank ko turant batao aur financial cyber fraud ko 1930 par report karo.'
    }[language];
  }
}
