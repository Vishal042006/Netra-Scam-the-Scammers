const { intelCoverage, detectTactics } = require('./intel');
// Fake internship / paid internship / job scam specialization.
// Extracts company impersonation, HR identity, fee structure + standard ids,
// and builds a police intelligence report from a case.
const COMPANIES=['TCS','Infosys','Wipro','HCL','Tech Mahindra','Cognizant','Accenture','Amazon','Google','Microsoft','Zoho','Freshworks','Flipkart','Swiggy','Zomato','Paytm','PhonePe','Razorpay','Target','Visa','Adobe','Oracle','IBM','Capgemini','LTIMindtree','Mphasis','Hexaware','Virtusa','Persistent','Coforge','SBI','HDFC','ICICI','Axis Bank'];
function extractInternship(text,msgId){
  const out=[];const add=(type,value,cls='claim')=>{if(value&&!out.some(x=>x.type===type&&x.value.toLowerCase()===String(value).toLowerCase()))out.push({type,value:String(value),classification:cls,sourceMessageId:msgId,evidence:text.slice(0,240)})};
  for(const co of COMPANIES){ const re=new RegExp('(?<![@\\w])'+co.replace(/ /g,'\\s')+'(?![\\w])','i'); if(re.test(text)) add('impersonated_company',co); }
  const hr=text.match(/(?:HR(?:\s+executive|\s+manager)?|recruiter|talent acquisition)[:\s]+([A-Z][a-z]+(?:\s[A-Z][a-z]+)?)/);
  if(hr)add('hr_identity_claim',hr[1]);
  const feeRe=/(training fee|registration fee|security deposit|laptop deposit|offer letter fee|joining fee|caution deposit|kit fee|id card fee|verification fee|processing fee|refundable deposit)[^\d₹Rs]{0,30}(?:Rs\.?|₹)?\s*([\d,]{3,7})/gi;
  let m; while((m=feeRe.exec(text))) add('fee_demand',`${m[1].toLowerCase()}: ₹${m[2]}`,'observed');
  const stipend=text.match(/(?:stipend|salary)[^\d₹Rs]{0,25}(?:Rs\.?|₹)?\s*([\d,]{4,7})\s*(?:per month|\/month|monthly)?/i);
  if(stipend)add('promised_stipend','₹'+stipend[1]);
  if(/offer letter/i.test(text))add('offer_letter_claim',/fake|sample/i.test(text)?'offer letter mentioned (verify authenticity)':'offer letter promised/sent','claim');
  if(/internship/i.test(text))add('scam_vector','internship');
  if(/paid internship|pay.*internship|internship.*fee/i.test(text))add('scam_vector','paid-internship fee trap');
  if(/telegram/i.test(text))add('channel','Telegram');
  if(/whatsapp/i.test(text))add('channel','WhatsApp');
  if(/linkedin/i.test(text))add('channel','LinkedIn');
  if(/internshala/i.test(text))add('channel','Internshala (impersonation check)');
  const role=text.match(/(?:role|position|intern(?:ship)? (?:as|for))[:\s]+([A-Za-z][A-Za-z /&-]{2,40})/i);
  if(role)add('promised_role',role[1].trim());
  const dur=text.match(/(\d+)\s*(?:month|months)\s*(?:internship|training|duration)?/i);
  if(dur&&/intern|training/i.test(text))add('promised_duration',dur[1]+' months');
  return out;
}
const INTERN_GOALS=[
  {key:'company_verify',ask:'exact company name, official website and HR email domain to verify'},
  {key:'offer_letter',ask:'offer letter on company letterhead with employee ID, in writing'},
  {key:'fee_breakdown',ask:'full fee breakup in writing — training/laptop/deposit, refund terms'},
  {key:'hr_identity',ask:'HR full name, designation, official number'},
  {key:'payment_account',ask:'payment account name — company account or personal UPI (red flag)'},
];
function internshipGoal(state){
  const known=new Set((state.extracted||[]).map(x=>x.type));
  const asked=state.askedGoals||[];
  const map={company_verify:'impersonated_company',offer_letter:'offer_letter_claim',fee_breakdown:'fee_demand',hr_identity:'hr_identity_claim',payment_account:'upi'};
  for(const g of INTERN_GOALS){ if(known.has(map[g.key])&&g.key!=='fee_breakdown')continue; if(asked[asked.length-1]===g.key)continue; return g; }
  return INTERN_GOALS[2];
}
function policeReport(c,correlations){
  const by=t=>c.extracted.filter(e=>e.type===t).map(e=>e.value);
  const money=[...by('upi').map(v=>({kind:'UPI',value:v})),...by('bank_account_claim').map(v=>({kind:'bank_account_claim',value:v})),
    ...by('ifsc_claim').map(v=>({kind:'IFSC_claim',value:v})),...by('crypto_wallet').map(v=>({kind:'crypto',value:v}))];
  const roles=[...by('alias').map(v=>({role:'front/persona',identity:v})),
    ...by('hr_identity_claim').map(v=>({role:'HR impersonator',identity:v})),
    ...by('handle').map(v=>({role:'channel handle',identity:v}))];
  const script=(c.messages||[]).filter(m=>m.from==='scammer_sim').map(m=>m.text);
  const coverage=intelCoverage(c.extracted||[]);
  const tactics=detectTactics(script.join('\n'));
  const timeline=(c.messages||[]).map(m=>({t:m.t||null,from:m.from,text:String(m.text||'').slice(0,300),
    goal:m.goal||null,intent:m.intent||null}));
  const evidenceTable=(c.extracted||[]).map(e=>({type:e.type,value:e.value,
    classification:e.classification||'observed',sourceMessageId:e.sourceMessageId||null,
    quote:String(e.evidence||'').slice(0,200)}));
  return {
    title:'Netra Police Intelligence Report',
    caseId:c.id, classification:c.classification, intent:c.intent||null,
    impersonatedCompanies:by('impersonated_company'),
    gangNetwork:{roles,channels:[...new Set([...by('channel'),c.platform])],
      contacts:[...by('phone'),...by('handle'),...by('email')],websites:by('url'),
      locations:by('claimed_location')},
    moneyAccounts:money,
    feeStructure:by('fee_demand'), promisedStipend:by('promised_stipend'),
    promisedRole:by('promised_role'), promisedDuration:by('promised_duration'),
    victimTargeting:{vector:by('scam_vector'),personaPlayed:c.victimPersona?`${c.victimPersona.name}, ${c.victimPersona.age}, ${c.victimPersona.city}, ${c.victimPersona.job}`:null,
      likelyTargets:'students/freshers seeking internships, especially paid-internship seekers'},
    scriptEvidence:script,
    intelCoverage:{score:coverage.score,captured:coverage.captured,
      missing:coverage.missing.map(m=>({key:m.key,label:m.label,nextAsk:m.ask}))},
    tacticsUsed:tactics, timeline, evidenceTable,
    amountsMentioned:by('amount_demand'), deadlinesClaimed:by('deadline_claim'),
    accountHolderClaims:by('account_holder_claim'), companyClaims:by('company_claim'),
    networkContacts:by('network_contact'),
    linkedClusters:correlations||[],
    extracted:c.extracted,
    recommendation:'Verify impersonated company via official domain; freeze-list money accounts for bank/UPI dispute; takedown websites/handles after officer verification. Leads only — not proof of identity.',
    exportedAt:new Date().toISOString(),
    note:'Test/simulated demo only. No real suspect contacted. Officer verification mandatory before enforcement.'};
}
module.exports={extractInternship,internshipGoal,policeReport,COMPANIES};
