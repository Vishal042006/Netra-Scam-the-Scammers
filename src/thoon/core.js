const crypto=require('crypto');
function extract(text,msgId){
 const out=[];const add=(type,value,cls='observed')=>{if(value&&!out.some(x=>x.type===type&&x.value.toLowerCase()===String(value).toLowerCase()))out.push({type,value:String(value),classification:cls,sourceMessageId:msgId,evidence:text.slice(0,240)})};
 (text.match(/[\w.+-]+@(?:okaxis|okhdfc|okicici|paytm|ybl|upi|gpay|phonepe)\b/gi)||[]).forEach(v=>add('upi',v));
 (text.match(/[\w.+-]+@[\w-]+\.[\w.]+/g)||[]).forEach(v=>add('email',v));
 (text.match(/(?:\+91[\s-]?)?[6-9]\d{9}\b/g)||[]).forEach(v=>add('phone',v.replace(/[\s-]/g,'')));
 (text.match(/https?:\/\/[^\s]+|(?:www\.)?[a-z0-9-]+\.(?:com|in|io|xyz|top|site|online|click)(?:\/[^\s]*)?/gi)||[]).forEach(v=>add('url',v.replace(/[.,)]$/,'')));
 (text.match(/(?<![\w.])@[a-zA-Z0-9_]{4,}/g)||[]).forEach(v=>add('handle',v));
 (text.match(/\b\d{9,18}\b/g)||[]).forEach(v=>{if(v.length>=11)add('bank_account_claim',v,'claim')});
 (text.match(/\b(?:IFSC[:\s]*)?[A-Z]{4}0[A-Z0-9]{6}\b/g)||[]).forEach(v=>add('ifsc_claim',v.replace(/IFSC[:\s]*/i,''),'claim'));
 (text.match(/\b(?:0x[a-fA-F0-9]{40}|bc1[a-z0-9]{20,}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})\b/g)||[]).forEach(v=>add('crypto_wallet',v));
 const loc=text.match(/(?:from|based in|office in|located in)\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/);if(loc)add('claimed_location',loc[1],'claim');
 const name=text.match(/(?:I am|myself|name is)\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/);if(name)add('alias',name[1],'claim');
 return out;
}
const UNSAFE=/\b(otp|password|pin|cvv|send money|transfer now|pay now|click and pay)\b/i;
function safetyCheck(text){ // honeypot must never send these / comply
 const blocked=[];
 if(/\b\d{4,8}\b/.test(text)&&/otp|code/i.test(text))blocked.push('OTP-like code');
 if(/password|pin|cvv/i.test(text))blocked.push('credential');
 if(/i (have )?(sent|paid|transferred)|payment done/i.test(text))blocked.push('false payment claim');
 return {safe:blocked.length===0,blocked};
}
function classify(text){
 const t=text.toLowerCase();
 if(/digital arrest|cbi|police|aadhaar|money laundering/.test(t))return'Digital arrest / impersonation';
 if(/invest|trading|profit|stock|crypto|returns/.test(t))return'Investment / trading fraud';
 if(/job|work from home|salary|task|like.*earn/.test(t))return'Fake job / task scam';
 if(/kyc|account.*block|otp/.test(t))return'KYC / customer-care impersonation';
 return'Unknown / other fraud';
}
const PERSONAS={
 investment:{label:'Investment Scam',platform:'Telegram (test)',handle:'@wealthgrowth_test',script:[
  "Hello sir, I am Rajesh from WealthGrowth. Our AI trading gives guaranteed 30% monthly profit. Many Chennai people joined.",
  "First deposit only Rs 5000. Send to wealthgrow@okaxis UPI. Website wealthgrow-pro.xyz la account open pannunga.",
  "Sir trust issue na small amount try pannunga. My number 9876543210, Telegram @wealthgrowth_test. Office in Dubai, team in Mumbai.",
  "Profit withdraw panna tax fee Rs 2000 anupanum. Bank account 50100234567890 IFSC HDFC0001234 ku transfer pannunga.",
  "Innaiku offer mudiyum sir. Senior manager Arun Kumar pesuvar, avar number 8765432109. Link wealthgrow-pro.xyz/login"]},
 digital:{label:'Digital Arrest',platform:'WhatsApp (test)',handle:'+91 90000 11111',script:[
  "I am Inspector Verma, CBI Delhi. Your Aadhaar used in money laundering case. Digital arrest, do not disconnect.",
  "Share screen and transfer security deposit to verify. UPI cbi.verify@paytm, call 9123456780 for officer.",
  "Do not tell family. Court order website cbi-case-verify.online la check pannunga. I am from Delhi.",
  "Senior officer name is ACP Sharma. Amount refund aagum after verification. Bank account 30123456789012 IFSC SBIN0004567."]},
 job:{label:'Job / Task Scam',platform:'Instagram DM (test)',handle:'@easyjobs_test',script:[
  "Hi, part time job, daily Rs 3000 salary. Just like videos and complete tasks. I am Priya from HR team.",
  "Registration fee Rs 499 only. Pay to easyjobs@ybl UPI. Website easyjobs-earn.top la register pannunga.",
  "Tasks Telegram la varum @easyjobs_test. My WhatsApp 9988776655. Office in Bengaluru.",
  "First salary release panna security deposit venum. Manager Karthik number 8877665544 pesunga."]}
};
function honeypotReply(state,incoming){
 const known=new Set(state.extracted.map(x=>x.type));
 const t=incoming.toLowerCase();let reply,goal;
 if(/otp|password|pin/.test(t)){reply="Sir, enakku OTP share panna bayama iruku. Vera vazhi iruka? Neenga yaar, office enga nu sollunga first.";goal='refuse credential, ask identity'}
 else if(!known.has('upi')&&!/upi|pay|deposit|fee|transfer/.test(t)){reply="Puriyudhu sir. Aana payment eppadi pannanum? UPI id illa bank details kudunga, naan check panni solren.";goal='elicit payment identifier'}
 else if(!known.has('url')){reply="Ok sir. Company website iruka? Link anupunga, naan paathutu decide panren.";goal='elicit website'}
 else if(!known.has('phone')){reply="Seri sir. Doubt vandha call panna number kudunga. Neenga enga irundhu pesuringa?";goal='elicit phone + location'}
 else if(state.turn<4){reply="Konjam time kudunga sir, family kitta ketutu solren. Unga senior / manager yaar? Avar kitta pesalama?";goal='elicit network roles'}
 else{reply="Naan bank la ketutu solren sir. Ella details-um message la anupunga, naan verify pannitu varen.";goal='stall + collect written evidence'}
 const s=safetyCheck(reply);if(!s.safe)reply="Konjam time kudunga sir, yosichu solren.";
 return {reply,goal,safety:s};
}
function correlate(cases){
 const map=new Map();
 cases.forEach(c=>c.extracted.forEach(e=>{const k=e.type+':'+e.value.toLowerCase();if(!map.has(k))map.set(k,[]);map.get(k).push(c.id)}));
 return [...map.entries()].filter(([,v])=>new Set(v).size>1).map(([k,v])=>({indicator:k,cases:[...new Set(v)],strength:'exact match',note:'Shared indicator = lead only, not proof same person'}));
}
function hashEvidence(obj){return crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex')}
module.exports={extract,safetyCheck,classify,PERSONAS,honeypotReply,correlate,hashEvidence};
