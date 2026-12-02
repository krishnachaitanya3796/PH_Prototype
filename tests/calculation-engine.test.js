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
 assert.equal(r.buckets.vatableSales,'4205.36');assert.equal(r.buckets.vatAmount,'504.64');assert.equal(r.buckets.zeroRatedSales,'5000.00');assert.equal(r.buckets.vatExemptSales,'2000.00');assert.equal(r.statutoryDiscounts.SC,'200.00');assert.equal(r.grossAmountDue,'11510.00');
});
run('Example C: government EWT and VAT withholding',()=>{
 const r=E.calculate({isGovCustomer:true,lines:[{quantity:1,unitPriceInc:'56000',taxClass:'VATABLE'}],withholding:{EWT:{},VAT:{}}},{policies:{withholding:{EWT:{enabled:true,rateBps:200,base:'VAT_EXCLUSIVE_PAYMENT'},VAT:{enabled:true,rateBps:500,base:'VATABLE_SALES'}}}});
 assert.equal(r.grossAmountDue,'56000.00');assert.equal(r.withholding.find(x=>x.type==='EWT').amount,'1000.00');assert.equal(r.withholding.find(x=>x.type==='VAT').amount,'2500.00');assert.equal(r.totalAmountDue,'52500.00');
});
run('SC eligible VAT-exempt portion removes only its attributable VAT',()=>{
 const r=E.calculate({lines:[{quantity:1,unitPriceInc:'1120',allocations:[{category:'SC',eligibleGross:'1120',beneficiary}]}]},{policies:enabledPolicies});
 assert.equal(r.buckets.vatableSales,'0.00');assert.equal(r.buckets.vatAmount,'0.00');assert.equal(r.buckets.vatExemptSales,'1000.00');assert.equal(r.vatExemptedTotal,'120.00');assert.equal(r.statutoryDiscounts.SC,'200.00');assert.equal(r.grossAmountDue,'800.00');
});
run('strict SC/PWD mutual exclusion',()=>assert.throws(()=>E.calculate({lines:[{quantity:1,unitPriceInc:'1120',allocations:[{category:'SC',eligibleGross:'560',beneficiary},{category:'PWD',eligibleGross:'560',beneficiary}]}]},{policies:enabledPolicies}),/SC and PWD/));
run('unverified statutory policies remain disabled by default',()=>assert.throws(()=>E.calculate({lines:[{quantity:1,unitPriceInc:'1120',allocations:[{category:'NAAC',eligibleGross:'1120',beneficiary}]}]}),/disabled/));
run('non-VAT seller reports percentage-tax sales without VAT extraction',()=>{const r=E.calculate({sellerType:'NON_VAT',lines:[{quantity:1,unitPriceInc:'1120',taxClass:'VATABLE'}]});assert.equal(r.buckets.vatableSales,'0.00');assert.equal(r.buckets.vatAmount,'0.00');assert.equal(r.buckets.percentageTaxSales,'1120.00');assert.equal(r.grossAmountDue,'1120.00')});
run('negative price rejected',()=>assert.throws(()=>E.calculate({lines:[{quantity:1,unitPriceInc:'-1'}]}),/negative/));
run('zero quantity rejected',()=>assert.throws(()=>E.calculate({lines:[{quantity:0,unitPriceInc:'100'}]}),/quantity/));
run('regular discount cannot exceed non-eligible gross',()=>assert.throws(()=>E.calculate({lines:[{quantity:1,unitPriceInc:'100',regularDiscount:'101'}]}),/regular discount/));
run('eligible allocation cannot exceed line gross',()=>assert.throws(()=>E.calculate({lines:[{quantity:1,unitPriceInc:'100',allocations:[{category:'SC',eligibleGross:'101',beneficiary}]}]},{policies:enabledPolicies}),/exceed line gross/));
run('missing beneficiary ID is rejected',()=>assert.throws(()=>E.calculate({lines:[{quantity:1,unitPriceInc:'1120',allocations:[{category:'SC',eligibleGross:'1120',beneficiary:{name:'No ID'}}]}]},{policies:enabledPolicies}),/ID type/));
run('FX conversion converts total due component once',()=>{const r=E.calculate({currency:'USD',fxRate:'56.25',lines:[{quantity:1,unitPriceInc:'1120'}]});assert.equal(r.totalAmountDue,'1120.00');assert.equal(r.php.totalAmountDue,'63000.00')});
run('credit note cannot exceed remaining original gross balance',()=>{const original={id:'INV-1',grossAmountDue:'100.00',policySnapshot:{version:'v1'},buckets:{vatableSales:'89.29',vatAmount:'10.71'}};assert.equal(E.createCreditNote(original,'40.00','20.00').remainingAfterCredit,'40.00');assert.throws(()=>E.createCreditNote(original,'81.00','20.00'),/remaining original/)});
run('multiple beneficiaries can receive separate non-overlapping allocations',()=>{const r=E.calculate({lines:[{quantity:2,unitPriceInc:'1120',allocations:[{category:'SC',eligibleGross:'560',portionId:'portion-a',beneficiary},{category:'SC',eligibleGross:'560',portionId:'portion-b',beneficiary:{...beneficiary,idNumber:'SC-002'}}]}]},{policies:enabledPolicies});assert.equal(r.statutoryDiscounts.SC,'200.00');assert.equal(r.allocations.length,2)});
run('overlapping beneficiary portion identifiers are rejected',()=>assert.throws(()=>E.calculate({lines:[{quantity:2,unitPriceInc:'1120',allocations:[{category:'SC',eligibleGross:'560',portionId:'same',beneficiary},{category:'SC',eligibleGross:'560',portionId:'same',beneficiary:{...beneficiary,idNumber:'SC-002'}}]}]},{policies:enabledPolicies}),/overlapping/));

run('EWT base is reduced by statutory discount exactly once',()=>{
 const r=E.calculate({lines:[{quantity:1,unitPriceInc:'1120',allocations:[{category:'SC',eligibleGross:'1120',beneficiary}]}],withholding:{EWT:{}}},{policies:{...enabledPolicies,withholding:{EWT:{enabled:true,rateBps:200,base:'VAT_EXCLUSIVE_PAYMENT'}}}});
 assert.equal(r.withholding.find(x=>x.type==='EWT').base,'800.00');
 assert.equal(r.withholding.find(x=>x.type==='EWT').amount,'16.00');
 assert.equal(r.grossAmountDue,'800.00');assert.equal(r.totalAmountDue,'784.00');
});
run('allocation portion identifiers are unique across the whole invoice',()=>{
 assert.throws(()=>E.calculate({lines:[
  {quantity:1,unitPriceInc:'1120',allocations:[{category:'SC',eligibleGross:'100',portionId:'same',beneficiary}]},
  {quantity:1,unitPriceInc:'1120',allocations:[{category:'SC',eligibleGross:'100',portionId:'same',beneficiary}]}
 ]},{policies:enabledPolicies}),/Invoice: overlapping beneficiary allocation portion same/);
});
run('non-taxable charges increase amount due but never sales buckets',()=>{
 const r=E.calculate({lines:[{quantity:1,unitPriceInc:'1120'}],nonTaxableCharges:'50.00'});
 assert.equal(r.buckets.totalSalesInc,'1120.00');assert.equal(r.buckets.vatableSales,'1000.00');
 assert.equal(r.grossAmountDue,'1170.00');
});
run('mixed tax classes reconcile line-level VAT-inclusive amounts',()=>{
 const r=E.calculate({lines:[
  {quantity:1,unitPriceInc:'1120',taxClass:'VATABLE'},
  {quantity:1,unitPriceInc:'500',taxClass:'ZERO_RATED'},
  {quantity:1,unitPriceInc:'250',taxClass:'VAT_EXEMPT'}
 ]});
 assert.equal(r.buckets.vatableSales,'1000.00');assert.equal(r.buckets.vatAmount,'120.00');
 assert.equal(r.buckets.zeroRatedSales,'500.00');assert.equal(r.buckets.vatExemptSales,'250.00');
 assert.equal(r.grossAmountDue,'1870.00');
});

console.log('CR-PROT-010 engine tests completed.');

// CR-PROT-010 Phase 3C: regular and special discounts are separate and cannot overlap statutory allocations.
{ const r=E.calculate({lines:[{quantity:1,unitPriceInc:112,regularDiscount:5,specialDiscount:7}]}); assert.equal(r.lines[0].regularDiscount,'5.00'); assert.equal(r.lines[0].specialDiscount,'7.00'); assert.equal(r.specialDiscountTotal,'7.00'); assert.equal(r.lines[0].gross,'112.00'); }
{ assert.throws(()=>E.calculate({lines:[{quantity:1,unitPriceInc:112,regularDiscount:60,specialDiscount:60}]}),/special discount.*cannot overlap/i); }
{ const r=E.calculate({lines:[{quantity:1,unitPriceInc:112,regularDiscount:5,specialDiscount:7}]}); assert.equal(r.buckets.totalSalesInc,'100.00'); }
// CR-PROT-010 Phase 3D: other taxable revenue must declare whether entered VAT-inclusive or VAT-exclusive.
{ const r=E.calculate({sellerType:'VAT_REGISTERED',lines:[{quantity:1,unitPriceInc:112}],otherTaxable:112,otherTaxableBasis:'VAT_INCLUSIVE'}); assert.equal(r.otherTaxableGross,'112.00'); assert.equal(r.otherTaxableBase,'100.00'); assert.equal(r.otherTaxableVat,'12.00'); assert.equal(r.grossAmountDue,'224.00'); }
{ const r=E.calculate({sellerType:'VAT_REGISTERED',lines:[{quantity:1,unitPriceInc:112}],otherTaxable:100,otherTaxableBasis:'VAT_EXCLUSIVE'}); assert.equal(r.otherTaxableGross,'112.00'); assert.equal(r.otherTaxableBase,'100.00'); assert.equal(r.otherTaxableVat,'12.00'); assert.equal(r.grossAmountDue,'224.00'); }
{ assert.throws(()=>E.calculate({sellerType:'VAT_REGISTERED',lines:[{quantity:1,unitPriceInc:112}],otherTaxable:100}),/explicit VAT-inclusive or VAT-exclusive basis/); }
{ const r=E.calculate({sellerType:'VAT_REGISTERED',lines:[{quantity:1,unitPriceInc:112}],nonTaxableCharges:25}); assert.equal(r.nonTaxableCharges,'25.00'); assert.equal(r.grossAmountDue,'137.00'); assert.equal(r.buckets.vatableSales,'100.00'); }
{ assert.throws(()=>E.calculate({sellerType:'VAT_REGISTERED',lines:[{quantity:1,unitPriceInc:112}],withholding:{EWT:{amount:10}}}),/EWT withholding policy is disabled/); }
{ const r=E.calculate({sellerType:'VAT_REGISTERED',lines:[{quantity:1,unitPriceInc:112}],withholding:{EWT:{amount:10},VAT:{amount:2},PERCENTAGE:{amount:1}},policies:{withholding:{EWT:{enabled:true,manualAmountEnabled:true},VAT:{enabled:true,manualAmountEnabled:true},PERCENTAGE:{enabled:true,manualAmountEnabled:true}}}}); assert.equal(r.withholdingTotal,'13.00'); assert.equal(r.totalAmountDue,'99.00'); }
{ const r=E.calculate({sellerType:'VAT_REGISTERED',lines:[{quantity:1,unitPriceInc:112}],otherTaxable:112,otherTaxableBasis:'VAT_INCLUSIVE',nonTaxableCharges:10,withholding:{EWT:{amount:10},VAT:{amount:2},PERCENTAGE:{amount:1}},policies:{withholding:{EWT:{enabled:true,manualAmountEnabled:true},VAT:{enabled:true,manualAmountEnabled:true},PERCENTAGE:{enabled:true,manualAmountEnabled:true}}}}); assert.equal(r.grossAmountDue,'234.00'); assert.equal(r.withholdingTotal,'13.00'); assert.equal(r.totalAmountDue,'221.00'); assert.equal(r.reconciliation.lineDueTotal,'112.00'); }
{ assert.throws(()=>E.calculate({sellerType:'VAT_REGISTERED',lines:[{quantity:1,unitPriceInc:112}],withholding:{EWT:{amount:-1}},policies:{withholding:{EWT:{enabled:true,manualAmountEnabled:true}}}}),/withholding amount cannot be negative/); }

run('Phase 3E: consolidated invoice reconciles mixed tax, discounts, adjustments, withholding and FX',()=>{
 const policies={
  ...enabledPolicies,
  withholding:{
   EWT:{enabled:true,manualAmountEnabled:true,rateBps:0,base:'VAT_EXCLUSIVE_PAYMENT'},
   VAT:{enabled:true,manualAmountEnabled:true,rateBps:0,base:'VATABLE_SALES'},
   PERCENTAGE:{enabled:true,manualAmountEnabled:true,rateBps:0,base:'PERCENTAGE_TAX_SALES'}
  }
 };
 const r=E.calculate({
  currency:'USD',fxRate:'56.25',isGovCustomer:true,
  lines:[
   {description:'VATable with regular and special discount',quantity:1,unitPriceInc:'224.00',regularDiscount:'5.00',specialDiscount:'7.00',taxClass:'VATABLE'},
   {description:'SC eligible VAT-inclusive sale',quantity:1,unitPriceInc:'112.00',taxClass:'VATABLE',itemCategory:'FOOD',allocations:[{category:'SC',eligibleGross:'112.00',beneficiary}]},
   {description:'Zero-rated sale',quantity:1,unitPriceInc:'50.00',taxClass:'ZERO_RATED'},
   {description:'VAT-exempt sale',quantity:1,unitPriceInc:'30.00',taxClass:'VAT_EXEMPT'}
  ],
  otherTaxable:'112.00',otherTaxableBasis:'VAT_INCLUSIVE',nonTaxableCharges:'10.00',
  withholding:{EWT:{amount:'2.00'},VAT:{amount:'1.00'},PERCENTAGE:{amount:'0.50'}}
 },{policies});
 const asCents=v=>Math.round(Number(v)*100);
 assert.equal(asCents(r.totalAmountDue),asCents(r.grossAmountDue)-asCents(r.withholdingTotal));
 assert.equal(asCents(r.grossAmountDue),asCents(r.netOfVat)-asCents(r.totalStatutoryDiscount)+asCents(r.buckets.vatAmount)+asCents(r.nonTaxableCharges));
 assert.equal(asCents(r.withholdingTotal),350);
 assert.equal(asCents(r.php.totalAmountDue),asCents(r.php.grossAmountDue)-asCents(r.php.withholdingTotal));
 assert.equal(r.lines.length,4);
 assert.equal(r.currency,'USD');
 assert.equal(r.fxRate,'56.25');
 assert.equal(r.lines.reduce((n,line)=>n+asCents(line.regularDiscount),0),500);
 assert.equal(r.lines.reduce((n,line)=>n+asCents(line.specialDiscount),0),700);
 assert.equal(r.statutoryDiscounts.SC,'20.00');
 assert.equal(r.nonTaxableCharges,'10.00');
});

run('Phase 3F: default policy readiness blocks authoritative calculation',()=>{
 const r=E.calculate({lines:[{quantity:1,unitPriceInc:'112.00'}]});
 assert.equal(r.policyReadiness.status,'CONFIGURATION_REQUIRED');
 assert.equal(r.policyReadiness.executionMode,'SHADOW_ONLY');
 assert.equal(r.policyReadiness.authoritativeReady,false);
 assert.ok(r.policyReadiness.blockers.includes('STATUTORY_SC_LEGAL_BASIS_UNVERIFIED'));
 assert.ok(r.policyReadiness.blockers.includes('STATUTORY_SC_ELIGIBLE_CATEGORIES_NOT_CONFIGURED'));
 assert.ok(r.policyReadiness.blockers.includes('SPECIFICATION_EXAMPLE_A_ROUNDING_UNRESOLVED'));
 assert.throws(()=>E.assertAuthoritativeReady(r.policyReadiness),/Authoritative calculation is blocked/);
});
run('Phase 3F: special discount legal treatment remains an explicit blocker',()=>{
 const r=E.calculate({lines:[{quantity:1,unitPriceInc:'112.00',specialDiscount:'5.00'}]});
 assert.ok(r.policyReadiness.blockers.includes('SPECIAL_DISCOUNT_TREATMENT_UNVERIFIED'));
});
run('Phase 3F: RBE treatment cannot be inferred',()=>{
 const readiness=E.assessPolicyReadiness(E.DEFAULT_POLICIES,{isRBE:true,lines:[{quantity:1,unitPriceInc:'112.00'}]});
 assert.ok(readiness.blockers.includes('RBE_SELLER_TREATMENT_UNVERIFIED'));
});
run('Phase 3F: complete configuration advances only to approval review',()=>{
 const policies={statutory:{SC:{legalVerified:true,eligibleItemCategories:['FOOD']},PWD:{legalVerified:true,eligibleItemCategories:['FOOD']}},policyControls:{specialDiscount:{legalVerified:true,treatment:'APPROVED'},rbeSellerTreatment:{legalVerified:true,treatment:'APPROVED'},exampleARounding:{status:'RESOLVED'}}};
 const readiness=E.assessPolicyReadiness(policies,{lines:[{quantity:1,unitPriceInc:'112.00'}]});
 assert.equal(readiness.status,'READY_FOR_APPROVAL');
 assert.equal(readiness.authoritativeReady,false);
 assert.equal(readiness.executionMode,'SHADOW_ONLY');
 assert.throws(()=>E.assertAuthoritativeReady(readiness),/Separate explicit approval is required/);
 assert.equal(E.assertAuthoritativeReady(readiness,{approved:true,reference:'CR-PROT-010-APPROVAL-TEST'}),true);
});
run('Phase 3F: configured statutory eligibility category is enforced',()=>{
 assert.throws(()=>E.calculate({lines:[{quantity:1,unitPriceInc:'112.00',itemCategory:'FOOD',allocations:[{category:'SC',eligibleGross:'112.00',beneficiary}]}]},{policies:{statutory:{SC:{legalVerified:true,eligibleItemCategories:['MEDICAL']}}}}),/not eligible for SC/);
});
run('CR-PROT-010: executable reconciliation assertions are attached to each result',()=>{
 const r=E.calculate({lines:[{quantity:1,unitPriceInc:'112.00',taxClass:'VATABLE'}]});
 assert.ok(r.assertions.passed>=8);
 assert.ok(Object.values(r.assertions.checks).every(Boolean));
});
run('CR-PROT-010: aggregated document component above ₱999,999,999,999.99 is rejected',()=>{
 assert.throws(()=>E.calculate({lines:[
  {quantity:1,unitPriceInc:'600000000000.00'},
  {quantity:1,unitPriceInc:'600000000000.00'}
 ]}),/Monetary component exceeds configured maximum|Document component exceeds/);
});
run('CR-PROT-010: PHP conversion covers lines, discounts, buckets, adjustments and totals',()=>{
 const r=E.calculate({currency:'USD',fxRate:'56.25',lines:[{quantity:1,unitPriceInc:'112.00',regularDiscount:'5.00',taxClass:'VATABLE'}],otherTaxableRevenueInc:'112.00',nonTaxableCharges:'10.00'});
 assert.equal(r.lines[0].gross,'112.00');
 assert.equal(r.php.lines[0].gross,'6300.00');
 assert.equal(r.php.lines[0].regularDiscount,'281.25');
 assert.equal(r.php.lines[0].vat,'644.62');
 assert.equal(r.php.buckets.vatableSales,'10999.13');
 assert.equal(r.php.buckets.vatAmount,'1319.62');
 assert.equal(r.php.otherTaxableGross,'6300.00');
 assert.equal(r.php.otherTaxableBase,'5625.00');
 assert.equal(r.php.otherTaxableVat,'675.00');
 assert.equal(r.php.nonTaxableCharges,'562.50');
 assert.equal(r.php.grossAmountDue,'12881.25');
  assert.equal(r.php.reconciliation.withholdingReconciles,true);
 assert.equal(r.php.reconciliation.componentRoundingDifference,'0.00');
});

// CR-PROT-010 A1-A13 assertion coverage: executable VAT and line/bucket invariants.
{
  const result=E.calculate({lines:[
    {lineId:'A2-VAT',quantity:1,unitPriceInc:'112.00',taxClass:'VATABLE'},
    {lineId:'A6-ZR',quantity:1,unitPriceInc:'50.00',taxClass:'ZERO_RATED'},
    {lineId:'A6-EX',quantity:1,unitPriceInc:'25.00',taxClass:'VAT_EXEMPT'}
  ]});
  assert.equal(result.assertions.checks.A2_vat_rate_within_one_cent,true);
  assert.equal(result.assertions.checks.A6_line_to_invoice_tax_buckets,true);
  assert.equal(result.assertions.checks.A7_inclusive_sales_gross_identity,true);
  assert.equal(result.assertions.passed,12);
}
