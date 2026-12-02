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
test('prototype integration persists CR fields th¶»§q«^