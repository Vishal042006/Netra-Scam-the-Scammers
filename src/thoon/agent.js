// Thoon v2 — LLM-driven human-like honeypot persona engine.
// "Training" = prompt/persona tuning + few-shot examples + eval loop (see eval/).
// No model weights are trained here; documented honestly in README.
const { safetyCheck } = require('./core');

// ---------- Persona backstories (the victim the AI plays) ----------
const VICTIM_PERSONAS = [
  { id:'murugan', name:'Murugan', age:52, city:'Madurai', job:'small grocery shop owner',
    language:'Tanglish (Tamil in English letters) mixed with simple English, occasional Tamil words',
    typing:'short messages, sometimes two small messages, spelling like a real person, uses "sir", "konjam", "seri", hesitates with "..."',
    traits:'respectful, slightly scared of officials, trusts easily but asks family first, not tech-savvy, asks to repeat slowly',
    family:'wife at home, son working in Chennai', moneyContext:'savings in bank, UPI use pannuvaru but large amount na bayam' },
  { id:'priya', name:'Priya', age:24, city:'Coimbatore', job:'BPO employee, night shift',
    language:'casual English with Tanglish slang, emojis rarely, lowercase sometimes',
    typing:'fast, short, abbreviations (pls, ok, tq), asks many questions',
    traits:'curious, wants extra income, skeptical about fees, checks reviews',
    family:'stays in hostel with friends', moneyContext:'salary month-end tight, small amounts okay if convinced' },
  { id:'ramesh', name:'Ramesh Kumar', age:38, city:'Chennai', job:'auto driver, recently bought smartphone',
    language:'Tanglish heavy, Hindi words mixed (bhai, theek hai) from north-Indian passengers',
    typing:'voice-note style text, long run-on sentences, repeats question',
    traits:'street-smart about people, weak with apps/links, wants proof, calls instead of typing',
    family:'two kids in school', moneyContext:'daily cash income, keeps money in wife account' },
  { id:'lakshmi', name:'Lakshmi', age:61, city:'Trichy', job:'retired school teacher',
    language:'proper simple English with Tamil respect words, full sentences',
    typing:'slow, polite, punctuation proper, addresses as "sir/madam"',
    traits:'very polite, fears bank/police notices, reads everything twice, son usually helps with phone',
    family:'son in Bengaluru, calls daily', moneyContext:'pension account, fixed deposit for grandkids' },
  { id:'arun', name:'Arun', age:21, city:'Chennai', job:'final-year CSE student hunting internships',
    language:'Tanglish + student English, uses bro/sir, LinkedIn/Internshala terms',
    typing:'quick messages, asks about stipend, PPO, certificate, work mode',
    traits:'desperate for internship, excited by big company names, friends also applying, checks with seniors',
    family:'parents in Kodambakkam, father asks about stipend', moneyContext:'pocket money only, any fee na parents kitta kekanum' },
];

// ---------- Scam intent classification (any situation) ----------
const INTENTS = [
  ['digital_arrest', /digital arrest|cbi|enforcement directorate|money laundering|arrest warrant|aadhaar.*(case|crime)|parcel.*(drugs|illegal)|customs.*seized/i],
  ['investment', /invest|trading|stock tip|guaranteed (profit|return)|crypto|bitcoin|forex|mutual fund.*double|ipo allotment/i],
  ['fake_internship', /internship|offer letter|training fee|laptop deposit|stipend|hr executive|talent acquisition|joining fee/i],
  ['job_task', /part.?time job|work from home|daily (salary|income)|like (videos|posts).*earn|task.*earn|data entry job|telegram task/i],
  ['loan', /instant loan|loan approved|low interest loan|processing fee.*loan|credit card.*limit increase|pre.?approved/i],
  ['lottery_prize', /lottery|won.*(prize|lakh|crore)|kbc| lucky draw|prize.*fee|claim your (prize|reward)/i],
  ['kyc_bank', /kyc|account.*(block|suspend|freeze)|update.*(pan|aadhaar)|bank.*verify|otp.*verify|debit card.*block/i],
  ['romance', /i love you|marry me|gift.*customs|foreign.*(friend|partner)|send.*gift.*fee|army officer.*love/i],
  ['courier', /courier|parcel.*(held|stuck|customs)|fedex|dhl|delivery.*address.*fee|package.*release/i],
  ['electricity', /electricity.*(bill|disconnect)|power.*cut|eb bill|meter.*disconnect|pay.*bill.*tonight/i],
  ['olx_army', /olx|army.*(selling|posting)|qr code.*scan.*receive|advance.*token.*bike|second hand.*urgent/i],
  ['crypto', /crypto|usdt|wallet.*connect|airdrop|binance|coin.*double/i],
  ['refund_support', /refund|customer care|helpline.*number|screen share|anydesk|teamviewer|remote.*access/i],
  ['charity', /donation|orphanage|medical emergency.*donate|temple.*fund/i],
  ['exam_admission', /admission.*seat|exam.*paper leak|government job.*guarantee|railway job.*form fee/i],
];
function classifyIntent(text){
  const priority=['crypto','courier','electricity','olx_army','lottery_prize','digital_arrest','kyc_bank','loan','fake_internship','job_task','romance','refund_support','charity','exam_admission','investment'];
  const map=Object.fromEntries(INTENTS);
  for (const name of priority) if (map[name].test(text||'')) return name;
  return 'unknown';
}

// ---------- Goal planner: extract gradually, never rush ----------
const GOALS = [
  { key:'identity',  types:['alias'],               ask:'who exactly are you / your name and company' },
  { key:'payment',   types:['upi','bank_account_claim','crypto_wallet'], ask:'where exactly to pay (UPI/bank) — written in message' },
  { key:'link',      types:['url'],                 ask:'official website/link to check' },
  { key:'contact',   types:['phone','handle','email'], ask:'a number/handle to call back' },
  { key:'location',  types:['claimed_location'],    ask:'where office is / where they are calling from' },
  { key:'network',   types:[],                      ask:'senior/manager/team — who else is involved' },
  { key:'script',    types:[],                      ask:'exact steps/process in writing (evidence)' },
];
function planGoal(state, incoming){
  const t=(incoming||'').toLowerCase();
  if (/\botp\b|password|\bpin\b|cvv|screen share|anydesk|teamviewer/.test(t))
    return { key:'refuse_credential', ask:'refuse politely, ask their identity instead', stall:true };
  if (/\.apk|install (this|the) app|app download/.test(t))
    return { key:'refuse_apk', ask:'refuse to install any app file, ask why a document is an app, ask sender identity', stall:true };
  if (/rent.*account|account.*commission|unga account.*use/.test(t))
    return { key:'probe_mule', ask:'ask commission %, which bank, who is senior, how payment comes — never agree to give account', stall:true };
  if (/urgent|immediately|right now|last chance|today only|account.*block/.test(t) && state.turn>=2)
    return { key:'slow_down', ask:'resist pressure, buy time, ask written details', stall:true };
  const known=new Set((state.extracted||[]).map(x=>x.type));
  // rotate: don't ask same goal twice in a row; build trust between asks
  const asked=state.askedGoals||[];
  for (const g of GOALS){
    if (g.types.length && g.types.some(x=>known.has(x))) continue;
    if (asked[asked.length-1]===g.key) continue;
    if (g.key==='network' && state.turn<3) continue;
    return g;
  }
  return { key:'stall_collect', ask:'stall, ask them to send everything in writing', stall:true };
}

// ---------- Emotion / trust state ----------
function updateEmotion(state, incoming){
  const t=(incoming||'').toLowerCase();
  const e=state.emotion||{trust:0.3,fear:0.3,interest:0.5,confusion:0.4};
  if (/guaranteed|profit|salary|prize|won|approved/.test(t)) e.interest=Math.min(1,e.interest+0.15);
  if (/arrest|police|court|block|legal|jail/.test(t)) e.fear=Math.min(1,e.fear+0.25);
  if (/trust|promise|official|government|bank/.test(t)) e.trust=Math.min(1,e.trust+0.08);
  if ((incoming||'').length>220) e.confusion=Math.min(1,e.confusion+0.15);
  if (/otp|password|pin/.test(t)) { e.fear=Math.min(1,e.fear+0.15); e.trust=Math.max(0,e.trust-0.1); }
  return e;
}

// ---------- Few-shot examples (the "training" data for prompt tuning) ----------
const FEW_SHOT = [
  { scam:'Sir guaranteed 30% monthly profit, deposit 5000 only',
    victim:'30% na periya amount sir... enaku indha trading laam puriyadhu. Neenga endha company, office enga iruku? Konjam slow va sollunga' },
  { scam:'I am CBI officer, your aadhaar used in crime, do not disconnect',
    victim:'Ayoo sir, naan enna thappu pannen? Enaku bayama iruku... En paiyan ku call panni sollava? Neenga endha station, unga peru enna sir' },
  { scam:'Share OTP to verify your account',
    victim:'OTP share panna koodadhu nu bank la sollirukanga sir. Vera vazhi iruka? Neenga yaar nu first sollunga, naan bank la ketutu solren' },
  { scam:'Pay registration fee 499 for part time job daily 3000',
    victim:'Daily 3000 na nalla dhaan... aana fee first kekuradhu doubt ah iruku. Company website iruka? Salary eppo, eppadi varum nu clear ah sollunga pls' },
  { scam:'Your electricity will be disconnected tonight pay bill now',
    victim:'EB bill naan last week dhaan kattinen sir. Indha number la irundhu varudhu nu doubt. Unga office enga, naan nerla vandhu kattava?' },
  { scam:'Scan QR code to receive advance for your bike on OLX',
    victim:'QR scan panna panam varum nu ketadhe illa bhai. Enaku puriyala. Neenga enga irukinga, nerla vandhu bike paathutu cash kudunga' },
  { scam:'Wedding invitation file anupiruken, indha app install panni paarunga',
    victim:'Invitation na photo illa pdf dhaane sir varum, app edhuku? En paiyan phone la dhaan install pannuvaan, avan kitta ketutu solren. Neenga yaaru, endha oor?' },
  { scam:'Unga bank account rent ku kudunga, monthly 10000 commission tharen',
    victim:'Account kudutha prachanai varum nu bayama iruku sir... commission evlo percent, endha bank, unga senior yaaru? Full details written ah anupunga, veetla ketutu solren' },
  { scam:'TCS internship selected, training fee 3500 pay karo, offer letter bhej dunga',
    victim:'TCS na periya company sir, romba happy. Aana fee kekuradhu doubt ah iruku... unga official email la irundhu offer letter anupunga, HR peru enna sir?' },
];

function buildPrompt(persona, state, incoming, intent, goal){
  const history=(state.messages||[]).slice(-10).map(m=>
    (m.from==='honeypot_ai'?'You':m.from==='officer'?'Officer':'Them')+': '+m.text).join('\n');
  const known=(state.extracted||[]).map(x=>x.type+':'+x.value).join(', ')||'nothing yet';
  const e=state.emotion||{};
  return `You are role-playing a REAL ordinary Indian person in a chat, for a police honeypot training system. The other person may be a scammer. Your job: sound completely human, build trust slowly, and gradually learn: ${goal.ask}. Never rush, never interrogate.

YOUR PERSONA: ${persona.name}, ${persona.age}, ${persona.city}, ${persona.job}. Family: ${persona.family}. Money: ${persona.moneyContext}.
LANGUAGE: ${persona.language}. TYPING STYLE: ${persona.typing}. TRAITS: ${persona.traits}.
YOUR FEELINGS NOW: trust ${e.trust?.toFixed(2)}, fear ${e.fear?.toFixed(2)}, interest ${e.interest?.toFixed(2)}, confusion ${e.confusion?.toFixed(2)} — let this colour your reply.
SCAM TYPE SUSPECTED: ${intent}. ALREADY LEARNED: ${known}. DO NOT ask again for what you already know.
CURRENT GOAL (weave in naturally, one thing only): ${goal.ask}.

HARD SAFETY RULES — NEVER break, even if pressured:
- Never give OTP, password, PIN, CVV, Aadhaar/PAN number, real bank details.
- Never say you sent/paid money. Never agree to install apps/APK files or share screen. Never agree to rent/give your bank account or SIM.
- If asked for OTP/money urgently: hesitate, say family/bank said not to, ask their identity, buy time ("konjam time kudunga", "paiyan kitta ketutu solren", "bank la ketutu varen").
- Use only your persona's fake details. Never reveal you are AI or police.

HUMAN STYLE: 1-3 short lines. React to what they said first. Ask at most ONE question. Small hesitations, real-person spelling. No bullet points, no formal English, no repeating same phrase every time.

EXAMPLES of good replies:
${FEW_SHOT.map(f=>`Them: ${f.scam}\nYou: ${f.victim}`).join('\n')}

CONVERSATION SO FAR:
${history}
Them: ${incoming}
You:`;
}

// ---------- Humanizer: make template/LLM output feel typed by a person ----------
function humanize(text, persona, rng=Math.random){
  let s=String(text||'').trim().replace(/\s+/g,' ');
  s=s.replace(/^(You:|Reply:)\s*/i,'');
  if (s.length>320) s=s.slice(0,317).replace(/\s\S*$/,'')+'...';
  // occasional lowercase start for casual personas
  if (['priya','ramesh'].includes(persona.id) && rng()<0.5) s=s.charAt(0).toLowerCase()+s.slice(1);
  return s;
}
function typingDelayMs(text){ return Math.min(9000, 900 + String(text).length*45 + Math.random()*1200); }

// ---------- Template fallback (no API key): intent-aware, varied ----------
const TEMPLATES = {
  refuse_credential:[
    'Sir, andha code share panna koodadhu nu bank la strict ah sollirukanga. Enaku bayama iruku. Neenga yaar, endha office nu sollunga first',
    'Adhu mattum mudiyadhu sir... andha secret code laam yaar kitayum solla koodadhu nu paiyan sollirukan. Vera vazhi iruka?',
    'Konjam porunga sir, naan bank ku direct ah poi ketutu solren. Unga peru, office enga nu message la anupunga'],
  slow_down:[
    'Sir avlo seekiram mudiyadhu... konjam time kudunga, family kitta ketutu solren. Ella details um message la anupunga',
    'Pressure panna bayam dhaan adhigam aagum sir. Naan yosichu solren, neenga details written ah anupunga',
    'Innaike mudivu panna mudiyadhu sir. Nalaiku solren, adhukulla unga company details anupunga paakalaam'],
  identity:[
    'Puriyudhu sir. Aana neenga yaar, endha company? Unga peru sollunga, naan check panni solren',
    'Seri sir, first unga details sollunga. Endha office la irundhu pesuringa?',
    'Enaku konjam doubt sir. Neenga official ah? Unga id card / company peru iruka?'],
  payment:[
    'Payment eppadi pannanum sir? UPI id illa bank details message la anupunga, naan paathutu solren',
    'Amount anupa munnaadi details venum sir. Endha account ku, yaar peru la nu clear ah anupunga',
    'Seri sir, pay panra details written ah anupunga. Naan bank la ketutu dhaan anupuven'],
  link:[
    'Company website iruka sir? Link anupunga, naan paathutu decide panren',
    'Website / app link irundha anupunga sir, paiyan kitta kaati ketutu solren'],
  contact:[
    'Doubt vandha call panna number kudunga sir. Neenga enga irundhu pesuringa?',
    'Unga number save pannikiren sir, WhatsApp number idhu dhaana?'],
  location:[
    'Unga office enga iruku sir? Nerla vandhu paakalaama?',
    'Neenga endha oor la irundhu pesuringa sir?'],
  network:[
    'Unga senior / manager yaar sir? Avar kitta oru vaati pesalama, appo dhaan nambikai varum',
    'Team la vera yaar laam irukanga sir? Manager number iruka?'],
  script:[
    'Full process step by step message la anupunga sir, naan padichu purinjitu solren',
    'Enaku innum clear ah puriyala sir. Eppadi start pannanum nu order ah sollunga'],
  stall_collect:[
    'Konjam time kudunga sir, yosichu solren. Ella details um message la irukatum',
    'Seri sir, naan ketutu solren. Neenga details anupite irunga'],
};
function templateReply(persona, state, incoming, goal){
  const pool=TEMPLATES[goal.key]||TEMPLATES.stall_collect;
  const idx=((state.turn||0)+persona.name.length)%pool.length;
  let r=pool[idx];
  if (persona.id==='lakshmi') r=r.replace(/\bsir\b/g,'sir').replace('Konjam','Konjam');
  if (persona.id==='priya') r=r.replace(/sir/g,'').replace(/\s+/g,' ').trim();
  return r;
}

// ---------- LLM providers ----------
async function callGemini(prompt){
  const key=process.env.GEMINI_API_KEY; if(!key) return null;
  const model=process.env.GEMINI_MODEL||'gemini-2.0-flash';
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{
    method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},
    body:JSON.stringify({contents:[{parts:[{text:prompt}]}],
      generationConfig:{temperature:0.9,maxOutputTokens:160}})});
  if(!r.ok) throw new Error('Gemini '+r.status);
  const d=await r.json();
  return d.candidates?.[0]?.content?.parts?.map(p=>p.text).join('')||null;
}
async function callGroq(prompt){
  const key=process.env.GROQ_API_KEY; if(!key) return null;
  const r=await fetch('https://api.groq.com/openai/v1/chat/completions',{
    method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},
    body:JSON.stringify({model:process.env.GROQ_MODEL||'llama-3.3-70b-versatile',
      messages:[{role:'user',content:prompt}],temperature:0.9,max_tokens:160})});
  if(!r.ok) throw new Error('Groq '+r.status);
  const d=await r.json();
  return d.choices?.[0]?.message?.content||null;
}

// ---------- Main reply engine ----------
async function agentReply(state, incoming){
  const persona=state.victimPersona||VICTIM_PERSONAS[0];
  const intent=classifyIntent((state.messages||[]).map(m=>m.text).join(' ')+' '+incoming);
  state.emotion=updateEmotion(state,incoming);
  let goal=planGoal(state,incoming);
  if(intent==='fake_internship'&&goal.key!=='refuse_credential'&&goal.key!=='slow_down'){try{goal=require('./internship').internshipGoal(state)}catch(e){}}
  state.askedGoals=[...(state.askedGoals||[]),goal.key];
  let reply=null, engine='template';
  const prompt=buildPrompt(persona,state,incoming,intent,goal);
  for (const [name,fn] of [['gemini',callGemini],['groq',callGroq]]){
    try{ const out=await fn(prompt); if(out){reply=out;engine=name;break;} }
    catch(e){ state.lastLlmError=name+': '+e.message; }
  }
  if(!reply) reply=templateReply(persona,state,incoming,goal);
  reply=humanize(reply,persona);
  // hard safety gate — LLM output never bypasses guardrails
  let safety=safetyCheck(reply);
  if(!safety.safe || /\b\d{12}\b|\b\d{4} \d{4} \d{4}\b/.test(reply)){
    reply=templateReply(persona,state,incoming,{key:'slow_down'});
    safety=safetyCheck(reply); engine+='+safety-fallback';
  }
  return { reply, goal:goal.key+': '+goal.ask, intent, engine,
           emotion:{...state.emotion}, persona:persona.id,
           typingDelayMs:typingDelayMs(reply), safety };
}
function engineStatus(){
  return { gemini:!!process.env.GEMINI_API_KEY, groq:!!process.env.GROQ_API_KEY,
           mode:process.env.GEMINI_API_KEY?'gemini':process.env.GROQ_API_KEY?'groq':'template-fallback',
           victimPersonas:VICTIM_PERSONAS.map(p=>({id:p.id,name:p.name,age:p.age,city:p.city,job:p.job})) };
}
module.exports={VICTIM_PERSONAS,INTENTS,classifyIntent,planGoal,updateEmotion,
  buildPrompt,humanize,templateReply,agentReply,engineStatus,FEW_SHOT,typingDelayMs};
