const test=require('node:test'),assert=require('node:assert');
const {extract,safetyCheck,classify,honeypotReply,correlate,hashEvidence}=require('../src/thoon/core');
test('extracts upi phone url handle',()=>{const e=extract('Pay wealth@okaxis call 9876543210 site scam.xyz @gang_test','m1');assert.ok(e.some(x=>x.type==='upi'));assert.ok(e.some(x=>x.type==='phone'));assert.ok(e.some(x=>x.type==='url'))});
test('safety blocks otp and payment claims',()=>{assert.equal(safetyCheck('my OTP is 123456').safe,false);assert.equal(safetyCheck('payment done').safe,false);assert.equal(safetyCheck('konjam time kudunga').safe,true)});
test('classifies digital arrest',()=>assert.match(classify('CBI digital arrest aadhaar'),/Digital arrest/));
test('honeypot refuses otp request',()=>{const r=honeypotReply({extracted:[],turn:0},'share OTP');assert.match(r.reply,/bayama/);assert.equal(r.safety.safe,true)});
test('correlation exact match lead only',()=>{const c=correlate([{id:'a',extracted:[{type:'phone',value:'9876543210'}]},{id:'b',extracted:[{type:'phone',value:'9876543210'}]}]);assert.equal(c.length,1);assert.match(c[0].note,/not proof/)});
test('evidence hash stable',()=>assert.equal(hashEvidence({a:1}),hashEvidence({a:1})));
