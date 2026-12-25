// Thoon v2 — LLM-driven human-like honeypot persona engine.
// "Training" = prompt/persona tuning + few-shot examples + eval loop (see eval/).
// No model weights are trained here; documented honestly in README.
const { safetyCheck } = require('./core');
const { intelCoverage, detectTactics, languageOf, phaseFor } = require('./intel');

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


// v5.7: more voice/persona variants — farmer, homemaker, rider, migrant
// worker, senior, young teacher, small-business owner. Each carries a TTS
// voice profile (lang/pitch/rate) so voice calls sound different per persona.
VICTIM_PERSONAS.push(
  { id:'selvam', name:'Selvam', age:47, city:'Thanjavur', job:'paddy farmer',
    language:'Tanglish with village Tamil words, simple English', typing:'very short, asks son to type sometimes, long pauses',
    traits:'trusts bank/government words, fears crop-loan notices, checks with panchayat friends',
    family:'wife and two daughters', moneyContext:'crop loan at cooperative bank, subsidy messages expected',
    voice:{lang:'ta-IN',pitch:0.85,rate:0.88,label:'middle-aged male, slow village Tamil'} },
  { id:'meena', name:'Meena', age:34, city:'Salem', job:'homemaker, tailoring from home',
    language:'Tanglish, polite, asks many small questions', typing:'medium messages, emojis sometimes, voice-note style',
    traits:'careful with household money, husband decides big amounts, scared of account block',
    family:'husband in textile shop, school-going son', moneyContext:'joint account, UPI for groceries only',
    voice:{lang:'ta-IN',pitch:1.15,rate:0.95,label:'adult female, soft Tamil'} },
  { id:'karthik', name:'Karthik', age:26, city:'Chennai', job:'food delivery rider',
    language:'fast Tanglish slang, bro/anna', typing:'very fast, abbreviations, typos',
    traits:'street-smart, wants gig/task income, suspicious of fees but tempted by daily payout',
    family:'shares room with other riders', moneyContext:'daily earnings, bike EMI, wallet apps',
    voice:{lang:'ta-IN',pitch:1.0,rate:1.12,label:'young male, fast Chennai Tanglish'} },
  { id:'raju', name:'Raju', age:31, city:'Tiruppur', job:'garment factory worker from Bihar',
    language:'Hindi-mix with broken English and some Tamil words', typing:'short Hindi-English, asks to repeat',
    traits:'far from family, fears police/employer trouble, sends money home monthly',
    family:'family in Patna, calls every Sunday', moneyContext:'salary account, remittance to family',
    voice:{lang:'hi-IN',pitch:0.95,rate:0.95,label:'adult male, Hindi-mix'} },
  { id:'kamala', name:'Kamala', age:68, city:'Madurai', job:'widow, pensioner',
    language:'slow proper Tamil-English, very respectful', typing:'slow, full sentences, repeats questions',
    traits:'fears pension stop, trusts officials, daughter handles smartphone banking',
    family:'daughter in same street visits daily', moneyContext:'widow pension, small FD',
    voice:{lang:'ta-IN',pitch:1.05,rate:0.82,label:'senior female, slow and gentle'} },
  { id:'divya', name:'Divya', age:23, city:'Trichy', job:'private school teacher',
    language:'clean English with Tanglish', typing:'neat, correct spelling, asks for official proof',
    traits:'checks websites, asks colleagues, interested in scholarships/courses for students',
    family:'parents nearby', moneyContext:'small salary, saves for PG course',
    voice:{lang:'en-IN',pitch:1.2,rate:1.0,label:'young female, clear English'} },
  { id:'anitha', name:'Anitha', age:41, city:'Coimbatore', job:'small boutique owner',
    language:'business Tanglish, direct', typing:'short business messages, asks GST/invoice details',
    traits:'busy, practical, wants proof and invoice, has been cheated once by supplier',
    family:'husband helps in shop', moneyContext:'current account, supplier payments by UPI',
    voice:{lang:'ta-IN',pitch:1.1,rate:1.05,label:'adult female, confident business tone'} },
);
const VOICE_PROFILES = {
  murugan:{lang:'ta-IN',pitch:0.9,rate:0.92,label:'middle-aged male, Madurai Tanglish'},
  priya:{lang:'en-IN',pitch:1.2,rate:1.08,label:'young female, casual English-Tanglish'},
  ramesh:{lang:'ta-IN',pitch:0.95,rate:1.0,label:'adult male, Chennai Tanglish-Hindi mix'},
  lakshmi:{lang:'en-IN',pitch:1.0,rate:0.85,label:'senior female, slow polite English'},
  arun:{lang:'en-IN',pitch:1.05,rate:1.1,label:'young male student, fast Tanglish'},
};
VICTIM_PERSONAS.forEach(p=>{ if(!p.voice) p.voice=VOICE_PROFILES[p.id]||{lang:'ta-IN',pitch:1,rate:0.95,label:'default'}; });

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
  ['sextortion', /video call.*record|nude|private (photo|video)|leak.*video|viral.*video|blackmail|pay.*or.*(share|upload|viral)/i],
  ['sim_swap', /sim (swap|block|upgrade|deactivate)|5g sim|sim.*expire|network.*sim.*change/i],
  ['toll_fastag', /fastag|toll.*(charge|penalty|pending)|vehicle.*challan|traffic (fine|challan).*pay/i],
  ['pension_govt', /pension.*(stop|verify|update)|life certificate|pm kisan|subsidy.*credit|government scheme.*benefit/i],
  ['scholarship', /scholarship.*(selected|approved|fee)|merit.*scholarship|education.*grant.*pay/i],
  ['matrimony', /matrimony|bride|groom.*profile|marriage proposal|horoscope.*match.*fee/i],
  ['rental_advance', /house.*rent.*advance|flat.*token.*advance|owner.*army.*rent|pg.*booking.*advance|\d\s*bhk.*rent|rent.*token|advance token.*house/i],
  ['deepfake_family', /appa|amma|son.*accident|daughter.*hospital|voice.*emergency.*money|friend.*stuck.*send money/i],
  ['exam_admission', /admission.*seat|exam.*paper leak|government job.*guarantee|railway job.*form fee/i],
];
function classifyIntent(text){
  const t=String(text||'');
  // Strong disambiguators first: romance-gift mentions customs, loan mentions OTP.
  if (/i love you|marry me/i.test(t)) return 'romance';
  if (/loan (approved|disbursal)|instant loan|processing fee.*loan/i.test(t)) return 'loan';
  if (/internship|offer letter|training fee/i.test(t)) return 'fake_internship';
  const priority=['sextortion','sim_swap','toll_fastag','pension_govt','scholarship','matrimony','rental_advance','deepfake_family','crypto','courier','electricity','olx_army','lottery_prize','digital_arrest','kyc_bank','loan','fake_internship','job_task','romance','refund_support','charity','exam_admission','investment'];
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
const OBJECTIONS = [
  ['credential_ask','refuse_credential','refuse OTP/password/screen-share politely, ask their identity instead'],
  ['apk_install','refuse_apk','refuse to install any app file, ask why a document is an app, ask sender identity'],
  ['document_ask','refuse_document','refuse to send Aadhaar/PAN/photo, say family handles documents, ask their official identity'],
  ['collect_qr','refuse_qr','refuse QR scan / collect-request approval, ask why receiving money needs a PIN, ask identity'],
  ['mule_recruit','probe_mule','ask commission %, which bank, who is senior, how payment comes — never agree to give account/SIM'],
  ['secrecy','break_secrecy','gently insist on telling family first, ask written details so family can read'],
  ['video_call','refuse_video','camera is not working / family at home, prefer chat or normal call, ask identity'],
];
function planGoal(state, incoming){
  const t=(incoming||'').toLowerCase();
  const tactics=detectTactics(incoming).map(x=>x.key);
  for (const [tactic,key,ask] of OBJECTIONS)
    if (tactics.includes(tactic)) return { key, ask, stall:true, tactic };
  if (/urgent|immediately|right now|last chance|today only|account.*block|seekiram/.test(t) && (state.turn||0)>=1)
    return { key:'slow_down', ask:'resist pressure, buy time, ask written details', stall:true, tactic:'urgency' };
  // Coverage-driven: fill the intel checklist in enforcement-priority order,
  // gated by phase so it never feels like an interrogation.
  const coverage=intelCoverage(state.extracted||[]);
  const asked=state.askedGoals||[];
  const askedCount=(k)=>asked.filter(x=>x===k).length;
  const moneyContext=/pay|fee|deposit|transfer|amount|upi|bank account|katt|anupu/.test(t);
  for (const miss of coverage.missing){
    if (asked[asked.length-1]===miss.key) continue;
    if (askedCount(miss.key)>=2 && !['payment','identity'].includes(miss.key)) continue;
    if (miss.key==='network' && (state.turn||0)<3) continue;
    if (miss.key==='payment' && (state.turn||0)<2 && !moneyContext) continue;
    if (miss.key==='amount' && !moneyContext && (state.turn||0)<3) continue;
    return { key:miss.key, ask:miss.ask };
  }
  return { key:'stall_collect', ask:'stall, ask them to send everything in writing, confirm who else is involved', stall:true };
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
  { scam:'Do not tell anyone in your family, this is a secret investigation',
    victim:'Family kitta sollama eppadi sir mudivu panna mudiyum... en paiyan dhaan ellaam paathupaaan. Details message la anupunga, avan vandha apram pesalaam' },
  { scam:'Send your Aadhaar and PAN photo for verification',
    victim:'Andha documents laam paiyan dhaan vechirukaan sir, enakku phone la anupa theriyaadhu. Neenga endha office, unga id proof first anupunga paakalaam' },
  { scam:'Scan this QR and enter PIN to receive your refund',
    victim:'Refund varadhuku PIN edhuku sir? PIN pota panam poidum nu solluvaanga. Enaku bayama iruku, unga peru and office sollunga first' },
  { scam:'Come on video call now and show your face',
    victim:'Camera work aagala sir, veetla ellaarum irukaanga. Chat laye sollunga, illa normal call pesunga. Neenga yaar nu first sollunga' },
  { scam:'Your loan of 2 lakh is approved. Pay processing fee to release it.',
    victim:'2 lakh approved na romba help sir. But fee first nu doubt varudhu... which bank, your office where? Please send details in writing, I will check and tell.' },
];

function buildPrompt(persona, state, incoming, intent, goal, meta={}){
  const history=(state.messages||[]).slice(-12).map(m=>
    (m.from==='honeypot_ai'?'You':m.from==='officer'?'Officer':'Them')+': '+m.text).join('\n');
  const known=(state.extracted||[]).map(x=>x.type+':'+x.value).join(', ')||'nothing yet';
  const coverage=meta.coverage||intelCoverage(state.extracted||[]);
  const missing=coverage.missing.map(m=>m.key).join(', ')||'checklist complete — collect written evidence';
  const tactics=(meta.tactics||detectTactics(incoming)).map(t=>t.label).join('; ')||'none detected';
  const lang=meta.language||languageOf(incoming);
  const phase=meta.phase||phaseFor(state,coverage);
  const e=state.emotion||{};
  return `You are role-playing a REAL ordinary Indian person in a chat, for a police honeypot training system. The other person may be a scammer. Your job: sound completely human, build trust slowly, and gradually learn: ${goal.ask}. Never rush, never interrogate, never sound like a form.

YOUR PERSONA: ${persona.name}, ${persona.age}, ${persona.city}, ${persona.job}. Family: ${persona.family}. Money: ${persona.moneyContext}.
LANGUAGE: ${persona.language}. They are writing in: ${lang} — mirror their register (if they write plain English, reply mostly plain English; if Tanglish, reply Tanglish). TYPING STYLE: ${persona.typing}. TRAITS: ${persona.traits}.
YOUR FEELINGS NOW: trust ${e.trust?.toFixed(2)}, fear ${e.fear?.toFixed(2)}, interest ${e.interest?.toFixed(2)}, confusion ${e.confusion?.toFixed(2)} — let this colour your reply.
CONVERSATION PHASE: ${phase}. SCAM TYPE SUSPECTED: ${intent}. PRESSURE THEY ARE USING: ${tactics}.
ALREADY LEARNED (never ask again): ${known}.
INTEL STILL MISSING (officer checklist, ${coverage.score}/100 captured): ${missing}.
CURRENT GOAL (weave in naturally, one thing only): ${goal.ask}.

HARD SAFETY RULES — NEVER break, even if pressured, threatened or promised more:
- Never give OTP, password, PIN, CVV, Aadhaar/PAN, photo, bank details, address.
- Never say you paid/sent money, never promise to pay/install/share/rent your account or SIM, never agree to scan QR or approve a collect request, never share screen.
- If pressured: hesitate, invoke family/bank ("veetla ketutu solren", "paiyan kitta ketutu solren", "bank la ketutu varen"), ask their identity, buy time. Secrecy demands make you MORE insistent on telling family.
- Use only your persona's fake details. Never reveal you are AI or police. Never accuse them of scamming.

HUMAN STYLE: 1-3 short lines. React to one specific thing they said (echo an amount/name/word) before your question. Ask at most ONE question. Small hesitations, real-person spelling, vary your openings — do not repeat a phrase you used before. No bullet points, no formal essay English.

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
  refuse_document:[
    'Andha documents laam veetla paiyan dhaan vechirukaan sir, enakku phone la anupa theriyaadhu. Neenga yaar, endha office nu first sollunga',
    'Photo/document anupa bayama iruku sir... unga official id first anupunga paakalaam, apram veetla ketutu solren'],
  break_secrecy:[
    'Family kitta sollama mudivu panna mudiyaadhu sir, avanga dhaan ellaam paapaanga. Details message la anupunga, ellaarum padichu solrom',
    'Secret nu sonna innum bayam dhaan sir. En paiyan ku theriyama naan onnum panna maaten. Neenga details written ah anupunga'],
  refuse_qr:[
    'QR scan panni PIN pota panam poidum nu solluvaanga sir. Enaku bayam. Neenga yaar, refund endha company nu sollunga first',
    'Panam varadhuku PIN edhuku sir? Puriyala enakku. Bank la ketutu solren, unga details anupunga'],
  refuse_video:[
    'Camera work aagala sir, veetla ellaarum irukaanga. Chat laye sollunga illa normal call pesunga',
    'Video call laam enakku theriyaadhu sir. Message laye details sollunga, naan padichu solren'],
  amount:[
    'Total evlo sir, edhukaga andha amount? Refund varuma nu written ah sollunga',
    'Amount clear ah sollunga sir, family kitta sollanum. Vera charges edhuvum varuma?'],
};
const TEMPLATES_EN = {
  refuse_credential:['Sir, bank strictly told us never to share that code. I am scared. Please tell me who you are and which office first.','That I cannot do sir... my son told me never to share secret codes with anyone. Is there another way?'],
  slow_down:['Sir I cannot decide so fast... give me some time, I will ask my family and tell. Please send all details in writing.','Pressure only makes me more scared sir. I will think and reply, please send the details in a message.'],
  identity:['I understand sir. But who are you, which company? Tell your name, I will check and reply.','Okay sir, first tell your details. Which office are you calling from?'],
  payment:['Send the UPI id or bank details in a message sir, with the account holder name, I will check and tell.','Before sending any amount I need the details written sir, which account and in whose name.','Please type the payment details here sir, I cannot note it on call.'],
  link:['Send the company website link sir, I will see and decide.','Is there an official app or website for this sir, please share the link here.'],
  contact:['Give me a number to call back if doubt comes sir.','Is this your own number sir, I will save it and call if needed.'],
  location:['Tell me where your office is sir, I want to come and see directly.','Which city and branch are you calling from sir.'],
  network:['Tell me your senior or manager name sir, speaking to them once will give me trust.','Who else is in your team sir, please give the manager number also.'],
  script:['Send the full process step by step in a message sir, I will read and understand.','I am not following sir, please write the steps in order here.'],
  amount:['Tell me the total amount and what it is for sir, in writing please.','How much exactly sir, and will any of it come back to me.'],
  refuse_document:['Those documents my son keeps sir, I do not know how to send from phone. First you send your official id, then I will ask at home.'],
  break_secrecy:['Without telling family I cannot decide sir, they only handle everything. Send details in message, we will all read and tell.'],
  refuse_qr:['They say scanning QR and entering PIN will take money sir. I am scared. Tell who you are first.'],
  refuse_video:['Camera is not working sir, everyone is at home. Tell in chat itself or normal call.'],
  stall_collect:['Give me some time sir, I will think and tell, let all details stay in this message.','I need to discuss at home first sir, please keep sending the details here.'],
};
const REACTIONS = [
  'Konjam porunga...','Seri, kekuren.','Hmm, puriyudhu.','Ayoo, apdiya?','Konjam slow va sollunga.',
  'Seri seri.','Enaku konjam bayam dhaan.','Veetla ketutu dhaan sollanum.','Padichuten, yosikiren.',
  'Appadiya sir...','Konjam time eduthukuren.','Enaku idhu pudhusu.'];
const REACTIONS_EN = [
  'Wait a little...','Okay, I am listening.','Hmm, I understand.','Oh, is that so?','Please tell slowly.',
  'Okay okay.','I am a little scared only.','I must ask at home and tell.','I read it, thinking.',
  'Is that so sir...','I will take some time.','This is new to me.','One minute sir.','My head is spinning a little.','Tell me again slowly.'];
function templateReply(persona, state, incoming, goal, lang){
  const en = lang==='english' && TEMPLATES_EN[goal.key];
  const pool=(en?TEMPLATES_EN[goal.key]:(TEMPLATES[goal.key]||TEMPLATES.stall_collect));
  const used=new Set(state.usedReplies||[]);
  let r=pool.find(x=>!used.has(x));
  if(!r) r=pool[((state.turn||0)+persona.name.length)%pool.length];
  if (persona.id==='priya' && !en) r=r.replace(/sir/g,'').replace(/\s+/g,' ').trim();
  // Rotate a natural reaction opener so long engagements never sound copy-pasted.
  const pool2 = en ? REACTIONS_EN : REACTIONS;
  const seed = (state.turn||0)*7 + persona.name.length*3 + String(incoming||'').length;
  const opener = pool2[seed % pool2.length];
  if (!r.startsWith(opener) && r.length < 240) r = opener + ' ' + r.charAt(0).toLowerCase() + r.slice(1);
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
  const tactics=detectTactics(incoming);
  const language=languageOf(incoming);
  const coverage=intelCoverage(state.extracted||[]);
  const phase=phaseFor(state,coverage);
  let goal=planGoal(state,incoming);
  if(intent==='fake_internship'&&!goal.stall){try{goal=require('./internship').internshipGoal(state)}catch(e){}}
  state.askedGoals=[...(state.askedGoals||[]),goal.key];
  let reply=null, engine='template';
  const prompt=buildPrompt(persona,state,incoming,intent,goal,{coverage,tactics,language,phase});
  for (const [name,fn] of [['gemini',callGemini],['groq',callGroq]]){
    try{ const out=await fn(prompt); if(out){reply=out;engine=name;break;} }
    catch(e){ state.lastLlmError=name+': '+e.message; }
  }
  if(!reply) reply=templateReply(persona,state,incoming,goal,language);
  reply=humanize(reply,persona);
  // hard safety gate — LLM output never bypasses guardrails
  let safety=safetyCheck(reply);
  if(!safety.safe){
    reply=templateReply(persona,state,incoming,{key:'slow_down'},language);
    safety=safetyCheck(reply); engine+='+safety-fallback';
  }
  state.usedReplies=[...(state.usedReplies||[]),reply].slice(-20);
  const parts=reply.length>150 ? reply.split(/(?<=[.?!])\s+/).filter(Boolean) : [reply];
  return { reply, parts, goal:goal.key+': '+goal.ask, goalKey:goal.key, intent, engine,
           emotion:{...state.emotion}, persona:persona.id, tactics, language, phase,
           coverage:{score:coverage.score,missing:coverage.missing.map(m=>m.key)},
           typingDelayMs:typingDelayMs(reply), safety };
}
function engineStatus(){
  return { gemini:!!process.env.GEMINI_API_KEY, groq:!!process.env.GROQ_API_KEY,
           mode:process.env.GEMINI_API_KEY?'gemini':process.env.GROQ_API_KEY?'groq':'template-fallback',
           victimPersonas:VICTIM_PERSONAS.map(p=>({id:p.id,name:p.name,age:p.age,city:p.city,job:p.job,voice:p.voice})) };
}
module.exports={VICTIM_PERSONAS,INTENTS,classifyIntent,planGoal,updateEmotion,
  buildPrompt,humanize,templateReply,agentReply,engineStatus,FEW_SHOT,typingDelayMs,
  intelCoverage,detectTactics,languageOf,phaseFor};
