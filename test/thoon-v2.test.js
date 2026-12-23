const test=require('node:test'),assert=require('node:assert');
const {classifyIntent,planGoal,agentReply,VICTIM_PERSONAS,buildPrompt,humanize}=require('../src/thoon/agent');
const {safetyCheck}=require('../src/thoon/core');
test('intent covers any scam situation',()=>{
  const cases=[['instant loan approved processing fee','loan'],['won lottery prize KBC','lottery_prize'],
  ['electricity bill disconnect tonight','electricity'],['army officer selling bike OLX scan QR code to receive','olx_army'],
  ['courier parcel held customs FedEx','courier'],['I love you marry me gift customs','romance'],
  ['crypto USDT wallet connect airdrop','crypto'],['something totally new xyz','unknown']];
  for(const [t,exp] of cases) assert.equal(classifyIntent(t),exp,t);
});
test('planner refuses credential first, never repeats goal',()=>{
  assert.equal(planGoal({extracted:[],turn:0,askedGoals:[]},'share OTP').key,'refuse_credential');
  const g=planGoal({extracted:[{type:'alias'}],turn:1,askedGoals:['identity']},'hello sir');
  assert.notEqual(g.key,'identity');
});
test('agent reply human-like and safe without API key',async()=>{
  const state={extracted:[],messages:[],turn:0,victimPersona:VICTIM_PERSONAS[0],askedGoals:[]};
  const r=await agentReply(state,'Guaranteed profit invest now share OTP');
  assert.equal(r.safety.safe,true); assert.ok(r.reply.length>20);
  assert.equal(r.engine.includes('template'),true);
  assert.ok(r.typingDelayMs>500);
});
test('prompt contains persona, safety, few-shot, goal',()=>{
  const p=buildPrompt(VICTIM_PERSONAS[3],{messages:[],extracted:[],emotion:{trust:.3,fear:.5,interest:.4,confusion:.4}},
    'share OTP','kyc_bank',{key:'refuse_credential',ask:'refuse politely'});
  assert.match(p,/Lakshmi/); assert.match(p,/NEVER/); assert.match(p,/EXAMPLES/); assert.match(p,/refuse politely/);
});
test('humanize strips prefix and caps length',()=>{
  assert.ok(humanize('You: '+'a'.repeat(500),VICTIM_PERSONAS[0]).length<=320);
});
const {extractInternship,policeReport}=require('../src/thoon/internship');
test('fake internship extraction + police report',()=>{
  const e=extractInternship('TCS internship HR executive Sneha training fee 3500 laptop deposit 5000 offer letter stipend Rs 25000','m1');
  assert.ok(e.some(x=>x.type==='impersonated_company'&&x.value==='TCS'));
  assert.ok(e.some(x=>x.type==='fee_demand'));
  assert.equal(classifyIntent('paid internship training fee offer letter'),'fake_internship');
  const r=policeReport({id:'c1',classification:'x',extracted:e,messages:[{from:'scammer_sim',text:'hi'}],platform:'Telegram'},[]);
  assert.ok(r.gangNetwork); assert.ok(r.feeStructure.length>=1); assert.match(r.recommendation,/freeze/);
});
