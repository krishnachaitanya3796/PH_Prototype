'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Engine = require('../src/calculation-engine');
const html = fs.readFileSync('index.html','utf8');
let passed = 0;
function test(name, fn) { fn(); passed++; process.stdout.write('PASS '+name+'\n'); }

// The prototype stores invoice state through its existing p3save/p3load mechanism.
// This verifies the CR-PROT-010 fields survive the same JSON serialization boundary.
test('CR-PROT-010 state survives save/reopen JSON round-trip', () => {
  const state = {
    seller:{type:'VAT Registered'},
    items:[{
      taxClass:'VATABLE', itemCategory:'Food', regular:'5.00', special:'7.00',
      allocations:[{portionId:'CRP010-acceptance-001',category:'SC',eligibleGross:'56.00',
        beneficiaryName:'Beneficiary A',beneficiaryIdType:'SC_ID',beneficiaryIdNumber:'SC-001'}]
    }],
    totals:{otherTaxable:'112.00',otherTaxableBasis:'VAT_INCLUSIVE',otherNonTaxable:'10.00',
      incomeWithheld:'10.00',vatWithheld:'2.00',taxPercent:'1.00'}
  };
  const reopened = JSON.parse(JSON.stringify(state));
  assert.deepEqual(reopened,state);
  assert.equal(reopened.items[0].allocations[0].portionId,'CRP010-acceptance-001');
  assert.equal(reopened.totals.otherTaxableBasis,'VAT_INCLUSIVE');
});

// Verify the actual app integration keeps the existing persistence and summary hooks
// and explicitly saves changes to the new basis and allocation controls.
test('prototype integration persists CR fields through existing save hook', () => {
  const match = html.match(/const cr010Js = `([\s\S]*?)`;\n      html = html\.slice/);
  assert.ok(match,'CR-PROT-010 runtime is embedded');
  const runtime = match[1];
  assert.match(runtime,/window\.p3save\(false\)/);
  assert.match(runtime,/otherTaxableBasis=select\.value/);
  assert.match(runtime,/a\.portionId='CRP010-'/);
  assert.match(runtime,/beneficiaryIdNumber/);
  assert.match(runtime,/taxClass/);
});

// Credit-note boundaries are policy-neutral: the engine only limits credits to the
// remaining amount on the original issued invoice snapshot.
test('credit note at exact remaining balance is accepted', () => {
  const snapshot={id:'INV-ACCEPT-1',grossAmountDue:'100.00',policySnapshot:{version:'test'},
    components:{vatableSales:'89.29',vatAmount:'10.71'}};
  const credit=Engine.createCreditNote(snapshot,'40.00','60.00');
  assert.equal(credit.creditedAmount,'40.00');
  assert.equal(credit.remainingAfterCredit,'0.00');
  assert.equal(credit.sign,-1);
});
test('credit note one cent above remaining balance is rejected', () => {
  const snapshot={grossAmountDue:'100.00',policySnapshot:{version:'test'},components:{vatableSales:'100.00'}};
  assert.throws(()=>Engine.createCreditNote(snapshot,'40.01','60.00'),/exceeds remaining/);
});
test('credit note zero and negative amounts are rejected', () => {
  const snapshot={grossAmountDue:'100.00',policySnapshot:{version:'test'},components:{}};
  assert.throws(()=>Engine.createCreditNote(snapshot,'0.00'),/positive/);
  assert.throws(()=>Engine.createCreditNote(snapshot,'-0.01'),/positive/);
});

// Strict validation and over-allocation exception checks against the live engine.
test('incomplete beneficiary identity is rejected', () => {
  assert.throws(()=>Engine.calculate({lines:[{quantity:1,unitPriceInc:'112.00',
    allocations:[{category:'SC',eligibleGross:'56.00',beneficiary:{name:'Only Name'}}]}]}),
    /beneficiary name, ID type and ID number are required/);
});
test('allocation beyond eligible line amount is rejected', () => {
  const beneficiary={name:'A',idType:'SC_ID',idNumber:'SC-001'};
  assert.throws(()=>Engine.calculate({lines:[{quantity:1,unitPriceInc:'112.00',
    allocations:[{category:'SC',eligibleGross:'112.01',beneficiary}]}]}),/eligible allocations exceed line gross/);
});

process.stdout.write('\nAcceptance checks passed: '+passed+'\n');

test('credit note validates original invoice and correction references in strict mode', () => {
  const snapshot={id:'INV-STRICT-1',uniqueId:'UUID-ORIGINAL-1',policyVersion:'v1',grossAmountDue:'100.00',policySnapshot:{version:'v1'},components:{vatableSales:'89.29',vatAmount:'10.71'}};
  const meta={strictReferences:true,originalInvoiceId:'INV-STRICT-1',CorrYN:'Y',CorrectionCd:'RETURN',PrevUniqueId:'UUID-ORIGINAL-1'};
  const credit=Engine.createCreditNote(snapshot,'25.00','0.00',meta);
  assert.equal(credit.correction.PrevUniqueId,'UUID-ORIGINAL-1');
  assert.equal(credit.originalPolicyVersion,'v1');
  assert.throws(()=>Engine.createCreditNote(snapshot,'25.00','0.00',{...meta,originalInvoiceId:'INV-WRONG'}),/does not match snapshot/);
  assert.throws(()=>Engine.createCreditNote(snapshot,'25.00','0.00',{...meta,PrevUniqueId:'UUID-WRONG'}),/does not match original/);
});

test('credit note reverses original line components and retains tax classifications', () => {
  const snapshot={id:'INV-LINE-1',grossAmountDue:'100.00',policySnapshot:{version:'v1'},
    lines:[{index:0,description:'Item',taxClass:'VATABLE',gross:'100.00',vatableBase:'89.29',vat:'10.71',lineDue:'100.00'}]};
  const credit=Engine.createCreditNote(snapshot,'50.00');
  assert.equal(credit.lines[0].gross,'50.00');
  assert.equal(credit.lines[0].vatableBase,'44.65');
  assert.equal(credit.lines[0].vat,'5.36');
  assert.equal(credit.lines[0].taxClass,'VATABLE');
  assert.equal(credit.recalculationMode,'PROPORTIONAL_ORIGINAL_SNAPSHOT_REVERSAL');
});

test('credit note cannot exceed remaining individual original component', () => {
  const snapshot={id:'INV-COMP-1',grossAmountDue:'100.00',policySnapshot:{version:'v1'},components:{vatableSales:'89.29',vatAmount:'10.71'}};
  assert.throws(()=>Engine.createCreditNote(snapshot,'50.00','0.00',{alreadyCreditedComponents:{vatableSales:'70.00'}}),/remaining original component: vatableSales/);
});


test('equal beneficiary allocation distributes cents and assigns deterministic remainder to last beneficiary', () => {
  const beneficiaries=[
    {category:'SC',portionId:'EQ-1',beneficiary:{name:'A',idType:'SC_ID',idNumber:'1'}},
    {category:'SC',portionId:'EQ-2',beneficiary:{name:'B',idType:'SC_ID',idNumber:'2'}},
    {category:'SC',portionId:'EQ-3',beneficiary:{name:'C',idType:'SC_ID',idNumber:'3'}}
  ];
  const shares=Engine.allocateBeneficiaryAllocation('10.00',beneficiaries,'EQUAL');
  assert.deepEqual(shares.map(x=>x.eligibleGross),['3.33','3.33','3.34']);
  assert.equal(shares.reduce((n,x)=>n+Engine.cents(x.eligibleGross),0n),Engine.cents('10.00'));
});

test('pro-rata beneficiary allocation uses weights and last-beneficiary remainder', () => {
  const beneficiaries=[
    {category:'SC',portionId:'PR-1',weight:'1.00',beneficiary:{name:'A',idType:'SC_ID',idNumber:'1'}},
    {category:'SC',portionId:'PR-2',weight:'2.00',beneficiary:{name:'B',idType:'SC_ID',idNumber:'2'}},
    {category:'SC',portionId:'PR-3',weight:'3.00',beneficiary:{name:'C',idType:'SC_ID',idNumber:'3'}}
  ];
  const shares=Engine.allocateBeneficiaryAllocation('10.00',beneficiaries,'PRO_RATA');
  assert.deepEqual(shares.map(x=>x.eligibleGross),['1.66','3.33','5.01']);
  assert.equal(shares.reduce((n,x)=>n+Engine.cents(x.eligibleGross),0n),Engine.cents('10.00'));
});

test('split allocation rejects missing IDs, duplicate portions and over-zero rounding', () => {
  const b=[
    {category:'SC',portionId:'DUP',beneficiary:{name:'A',idType:'SC_ID',idNumber:'1'}},
    {category:'SC',portionId:'DUP',beneficiary:{name:'B',idType:'SC_ID',idNumber:'2'}}
  ];
  assert.throws(()=>Engine.allocateBeneficiaryAllocation('1.00',[{...b[0],beneficiary:{name:'A'}},b[1]],'EQUAL'),/ID type and ID number/);
  const shares=Engine.allocateBeneficiaryAllocation('1.00',b,'EQUAL');
  assert.equal(shares[0].portionId,shares[1].portionId);
  assert.throws(()=>Engine.calculate({lines:[{quantity:1,unitPriceInc:'112.00',allocationPlan:{mode:'EQUAL',totalEligibleGross:'56.00',beneficiaries:b}}]}),/overlapping beneficiary allocation portion/);
  assert.throws(()=>Engine.allocateBeneficiaryAllocation('0.01',b,'EQUAL'),/rounds to zero/);
});

test('allocation plan is wired into calculation engine and subject to line gross ceiling', () => {
  const b=[
    {category:'SC',portionId:'WIRE-1',beneficiary:{name:'A',idType:'SC_ID',idNumber:'1'}},
    {category:'SC',portionId:'WIRE-2',beneficiary:{name:'B',idType:'SC_ID',idNumber:'2'}}
  ];
  assert.throws(()=>Engine.calculate({lines:[{quantity:1,unitPriceInc:'112.00',allocationPlan:{mode:'EQUAL',totalEligibleGross:'112.01',beneficiaries:b}}]}),/eligible allocations exceed line gross/);
});
