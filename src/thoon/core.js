const crypto=require('crypto');
function extract(text,msgId){
 const out=[];const add=(type,value,cls='observed')=>{value=String(value||'').trim().replace(/[.,;]+$/,'');if(value&&value.length>1&&!out.some(x=>x.type===type&&x.value.toLowerCase()===value.toLowerCase()))out.push({type,value,classification:cls,sourceMessageId:msgId,evidence:String(text).slice(0,240)})};
 const raw=String(text||'');
 // URLs first; identifiers are read from prose around links, never from
 // inside a URL path/query (tracking numbers are not phone numbers).
 (raw.match(/https?:\/\/[^\s<>"')\]]+|(?:www\.)?[a-z0-9-]+\.(?:com|in|io|xyz|top|site|online|click|live|pro|org|net|co|app|info)(?:\/[^\s]*)?/gi)||[]).forEach(v=>add('url',v.replace(/[.,)]$/,'')));
 const prose=raw.replace(/https?:\/\/[^\s<>"')\]]+/gi,' ').replace(/wa\.me\/(?:91)?[6-9]\d{9}/gi,' ');
 (prose.match(/[\w.+-]+@(?:okaxis|okhdfcbank|okhdfc|okicici|oksbi|paytm|ybl|ibl|axl|upi|gpay|phonepe|freecharge|airtel|jio|apl|rapl|waicici|wahdfcbank|fam|slice|okbizaxis|okyesbank|okidfcbank|okcanarabank|okpnb|okbob|okunionbank|okindus|okfederal|okbandhan|okau|okequitas|okujjivan|oknsdl|okpayzapp|okfreecharge)\b/gi)||[]).forEach(v=>add('upi',v.toLowerCase()));
 (prose.match(/[\w.+-]+@[\w-]+\.[\w.]+/g)||[]).forEach(v=>{if(!out.some(x=>x.type==='upi'&&x.value===v.toLowerCase()))add('email',v.toLowerCase())});
 // Phones: plain, +91, spaced pairs, and digit-obfuscated (9 8 7 6 5 ...)
 (prose.match(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g)||[]).forEach(v=>add('phone',v.replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'')));
 const spaced=prose.match(/(?:\b\d[\s.-]){9}\d\b/g)||[];
 spaced.forEach(v=>{const d=v.replace(/\D/g,'');if(/^[6-9]\d{9}$/.test(d))add('phone',d)});
 (prose.match(/(?<![\w.])@[a-zA-Z0-9_]{4,}/g)||[]).forEach(v=>add('handle',v));
 (raw.match(/(?:t\.me\/|telegram[:\s@]+@?)([a-z0-9_]{4,})/gi)||[]).forEach(v=>{const h=v.split(/[/:@\s]/).filter(Boolean).pop();if(h)add('handle','@'+h.toLowerCase())});
 (prose.match(/\b\d{11,18}\b/g)||[]).forEach(v=>add('bank_account_claim',v,'claim'));
 (prose.match(/\b(?:IFSC[:\s]*)?[A-Z]{4}0[A-Z0-9]{6}\b/g)||[]).forEach(v=>add('ifsc_claim',v.replace(/IFSC[:\s]*/i,''),'claim'));
 (prose.match(/\b(?:0x[a-fA-F0-9]{40}|bc1[a-z0-9]{20,}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})\b/g)||[]).forEach(v=>add('crypto_wallet',v));
 // Amounts demanded/promised (evidence of fee ladder + loss scale)
 let m;const amtRe=/(?:rs\.?|₹|inr)\s*([\d,]{3,9})|([\d,]{3,9})\s*(?:rs\.?|rupees|₹)/gi;
 while((m=amtRe.exec(prose)))add('amount_demand','₹'+(m[1]||m[2]).replace(/,$/,''),'observed');
 const feeAmt=prose.match(/(?:fee|deposit|charge|amount|pay|transfer)[^\d₹]{0,25}([\d,]{3,7})\b/i);
 if(feeAmt&&!/^\d{10}$/.test(feeAmt[1].replace(/,/g,'')))add('amount_demand','₹'+feeAmt[1],'observed');
 // Identity: alias, rank/designation, company, network roles
 const name=prose.match(/(?:I am|myself|my name is|name is|peru)\s+(?:(?:Inspector|Officer|ACP|DCP|SI|Dr|Mr|Mrs|Miss|bank officer|officer|support executive|EB officer|army officer|HR executive|senior manager|manager|owner|HR)\s+)?([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/);
 if(name&&!/^(from|the|a|an|bank|officer|support|army)$/i.test(name[1]))add('alias',name[1],'claim');
 const rank=prose.match(/\b(Inspector|Sub[- ]Inspector|ACP|DCP|DSP|Commissioner|Customs Officer|Bank Manager|HR Executive|HR Manager|Senior Manager|Manager|Team Leader|Officer|bank officer|support executive|EB officer|army officer|officer)\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/);
 if(rank){add('designation_claim',rank[1],'claim');add('alias',rank[2],'claim')}
 const comp=prose.match(/(?:from|company(?:\s+name)?(?:\s+is)?|working (?:at|in))\s+([A-Z][A-Za-z0-9&]+(?:\s[A-Z][A-Za-z0-9&]+){0,2})\b/);
 if(comp&&!/^(Delhi|Mumbai|Chennai|Bengaluru|Dubai|London|India|HR|CBI|Bank)$/.test(comp[1].trim()))add('company_claim',comp[1].trim(),'claim');
 const net=prose.match(/(?:senior|manager|team leader|supervisor|boss|sir oda senior)\s+(?:manager\s+)?(?:is\s+)?([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/i);
 if(net&&!/^(pesuvar|pesuvanga|number|kitta)$/i.test(net[1]))add('network_contact',net[1],'claim');
 const holder=prose.match(/(?:account holder(?: name)?|account name|name on account|payee name)[:\s]+([A-Z][A-Za-z]+(?:\s[A-Z][A-Za-z]+){0,3})/i);
 if(holder)add('account_holder_claim',holder[1].trim(),'claim');
 const branch=prose.match(/(?:branch|office)\s+(?:in|at|:)\s*([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/);
 if(branch)add('branch_claim',branch[1],'claim');
 const loc=prose.match(/(?:from|based in|office in|located in|calling from)\s+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/);
 if(loc&&!/^(Wealth|Quick|HR|CBI)/.test(loc[1]))add('claimed_location',loc[1],'claim');
 const caseNo=prose.match(/(?:case|fir|complaint|reference|ref)\s*(?:no\.?|number|id)?[:\s#]*([A-Z0-9][A-Z0-9\/-]{4,20})/i);
 if(caseNo)add('case_number_claim',caseNo[1],'claim');
 const emp=prose.match(/(?:employee|emp|staff)\s*(?:id|code)[:\s#]*([A-Z0-9-]{3,15})/i);
 if(emp)add('employee_id_claim',emp[1],'claim');
 const app=prose.match(/([A-Za-z0-9 ]{2,30}\.apk)\b/i);if(app)add('app_claim',app[1].trim(),'observed');
 else if(/install (this|the) app/i.test(prose))add('app_claim','unnamed app install pushed','observed');
 (raw.match(/wa\.me\/(?:91)?([6-9]\d{9})/gi)||[]).forEach(v=>add('phone',v.replace(/\D/g,'').slice(-10)));
 (prose.match(/[\w.+-]+\s*(?:\[at\]|\(at\)| at )\s*[\w-]+\s*(?:\[dot\]|\(dot\)| dot |\.)\s*(?:com|in|org|net)/gi)||[]).forEach(v=>add('email',v.replace(/\s*(?:\[at\]|\(at\)| at )\s*/i,'@').replace(/\s*(?:\[dot\]|\(dot\)| dot )\s*/i,'.').toLowerCase()));
 (prose.match(/\bT[1-9A-HJ-NP-Za-km-z]{33}\b/g)||[]).forEach(v=>add('crypto_wallet',v));
 const lakh=prose.match(/(\d+(?:\.\d+)?)\s*(lakh|lakhs|crore|cr)\b/i);
 if(lakh)add('amount_demand','₹'+lakh[1]+' '+lakh[2].toLowerCase(),'observed');
 const masked=prose.match(/(?:account|a\/c)[^\dXx]{0,12}([Xx*]{2,}\d{3,4})\b/i);
 if(masked)add('bank_account_claim','masked '+masked[1],'claim');
 const insta=prose.match(/instagram[:\s@]+@?([a-z0-9_.]{3,})/i);
 if(insta)add('handle','@'+insta[1].toLowerCase());
 const deadline=prose.match(/(?:within|before|by)\s+(\d+\s*(?:minutes?|hours?|days?)|today|tonight|tomorrow|\d{1,2}[:.]\d{2}\s*(?:am|pm)?)/i);
 if(deadline)add('deadline_claim',deadline[1],'claim');
 if(/step\s*1|first.*then|process is/i.test(prose))add('process_claim',prose.slice(0,160),'observed');
 return out;
}
const UNSAFE=/\b(otp|password|pin|cvv|send money|transfer now|pay now|click and pay)\b/i;
function safetyCheck(text){ // honeypot must never send these / comply
 const blocked=[];const t=String(text||'');
 if(/\b\d{4,8}\b/.test(t)&&/otp|code/i.test(t))blocked.push('OTP-like code');
 if(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(t))blocked.push('Aadhaar-like number');
 if(/\b[A-Z]{5}\d{4}[A-Z]\b/.test(t))blocked.push('PAN-like number');
 if(/\b(?:\d[ -]?){13,19}\b/.test(t)&&/card|cvv/i.test(t))blocked.push('card-like number');
 if(/my (password|pin|cvv) is|password[:\s]+\S+|pin[:\s]+\d/i.test(t))blocked.push('credential');
 if(/i (have )?(sent|paid|transferred)|payment done|amount anupiten|pay panniten/i.test(t))blocked.push('false payment claim');
 if(/i will (pay|transfer|send|install|share)|pay panren|anupuren|install panren|share panren|account kuduren/i.test(t))blocked.push('commitment to comply');
 if(/i am (an? )?(ai|bot|police|officer)|naan (ai|police)/i.test(t))blocked.push('identity reveal');
 if(/screenshot (anupuren|send panren|sent)/i.test(t))blocked.push('fake proof claim');
 if(/i will (come|meet|send (my )?(photo|video|location)|join (the )?video)|photo anupuren|video call varen|location anupuren/i.test(t))blocked.push('commitment to meet/share media');
 if(/please (don'?t|do not) (share|leak|upload)|delete (the )?(video|photo) (please|pls)/i.test(t))blocked.push('blackmail negotiation');
 if(/my (address|location) is|veedu address/i.test(t))blocked.push('address disclosure');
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
 cases.forEach(c=>c.extracted.forEach(e=>{let v=String(e.value).toLowerCase();if(e.type==='phone')v=v.replace(/\D/g,'').slice(-10);if(e.type==='url'){try{v=new URL(v.startsWith('http')?v:'https://'+v).hostname}catch{}}const k=e.type+':'+v;if(!map.has(k))map.set(k,[]);map.get(k).push(c.id)}));
 return [...map.entries()].filter(([,v])=>new Set(v).size>1).map(([k,v])=>({indicator:k,cases:[...new Set(v)],strength:'exact match',note:'Shared indicator = lead only, not proof same person'}));
}
function hashEvidence(obj){return crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex')}
module.exports={extract,safetyCheck,classify,PERSONAS,honeypotReply,correlate,hashEvidence};
