'use strict';
const assert=require('node:assert/strict');
const E=require('../src/calculation-engine');
const originalResult=E.calculate({currency:'PHP',sellerType:'VAT_REGISTERED',lines:[{lineId:'L-001',description:'Original item',quantity:1,unitPriceInc:'112.00',taxClass:'VATABLE'}]});
const snapshot={...originalResult,id:'INV-001',uniqueId:'UUID-001'};
const refs={strictReferences:true,originalInvoiceId:'INV-001',CorrYN:true,CorrectionCd:'1',PrevUniqueId:'UUID-001',recalculationInput:{currency:'PHP',sellerType:'VAT_REGISTERED',lines:[{originalLineId:'L-001',description:'Returned portion',quantity:1,unitPriceInc:'56.00',taxClass:'VATABLE'}]}};
const credit=E.recalculateCreditNote(snapshot,'56.00','0.00',refs);
assert.equal(credit.recalculationMode,'FULL_ENGINE_RECALCULATION');
assert.equal(credit.calculation.grossAmountDue,'56.00');
assert.equal(credit.calculation.buckets.vatableSales,'50.00');
assert.equal(credit.calculation.buckets.vatAmount,'6.00');
assert.equal(credit.components.grossAmountDue,'-56.00');
assert.equal(credit.recalculationValidation.grossMatchesRequested,true);
assert.equal(credit.recalculationValidation.originalPolicySnapshotLocked,true);
assert.equal(credit.policySnapshot.vatRateBps,1200);
assert.equal(credit.lineCreditSummary['L-001'].remainingAfterCredit,'56.00');
assert.equal(credit.recalculationValidation.lineLevelCumulativeLimitsEnforced,true);
assert.throws(()=>E.recalculateCreditNote(snapshot,'56.00','0.00',{...refs,recalculationInput:{...refs.re¶»§q«^