const assert = require('node:assert/strict');
const E = require('../src/calculation-engine');
const enabledPolicies = {
  statutory:{
    SC:{enabled:true,rateBps:2000,base:'VAT_EXCLUSIVE',vatTreatment:'VAT_EXEMPT_ELIGIBLE',eligibleItemCategories:[],requiresBeneficiary:true},
    PWD:{enabled:true,rateBps:2000,base:'VAT_EXCLUSIVE',vatTreatment:'VAT_EXEMPT_ELIGIBLE',eligibleItemCategories:[],requiresBeneficiary:true}
  }
};
const beneficiary={name:'Test Beneficiary',idType:'SC_ID',idNumber:'SC-001'};
function run(name,fn){try{fn();console.log('PASS',name)}catch(e){console.error('FAIL',name,e.stack||e.message);process.exitCode=1}}
run('Example A: VAT-inclusive regular discount with reconciled half-up rounding',()=>{
 const r=E.calculate({lines:[{quantity:3,unitPriceInc:'99.99',regularDiscount:'10.00'}]});
 assert.equal(r.buckets.vatableSales,'258.90');assert.equal(r.buckets.vatAmount,'31.07');assert.equal(r.grossAmountDue,'289.97');
});
run('Example B: mixed VATable, zero-rated, exempt and SC allocation',()=>{
 const r=E.calculate({lines:[
  {quantity:2,unitPriceInc:'1120',taxClass:'VATABLE'},
  {quantity:1,unitPriceInc:'1500',regularDiscount:'150',taxClass:'VATABLE'},
  {quantity:1,unitPriceInc:'5000',taxClass:'ZERO_RATED'},
  {quantity:4,unitPriceInc:'250',taxClass:'VAT_EXEMPT'},
  {quantity:2,unitPriceInc:'1120',taxClass:'VATABLE',allocations:[{category:'SC',eligibleGross:'1120',beneficiary}]}
 ]},{policies:enabledPolicies});
 assert.equal(r.buckets.vatableSales,'4205.36');a¶»§q«^