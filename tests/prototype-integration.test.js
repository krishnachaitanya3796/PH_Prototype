'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Engine = require('../src/calculation-engine');
const html = fs.readFileSync('index.html', 'utf8');
const match = html.match(/const cr010Js = `([\s\S]*?)`;\n      html = html\.slice/);
assert.ok(match, 'bootstrap must inject the CR-PROT-010 integration runtime');
assert.match(html, /src="\/src\/calculation-engine\.js"/, 'bootstrap must load the calculation engine');
const runtime = match[1];
assert.match(runtime, /Policy gate:/, 'shadow UI must display policy readiness and unresolved blockers');
assert.match(runtime, /authoritative use blocked/, 'shadow UI must clearly state authoritative use is blocked');
assert.match(runtime, /select\.dataset\.key='taxClass'/, 'line-item tax classification selector must be wired to the existing item change handler');
assert.match(runtime, /key==='category'.*item\.allocations\[index\]\[key\]/, 'statutory category selector must update its allocation, not the invoice line');
assert.match(runtime, /a\.portionId='CRP010-'/, 'each statutory allocation must retain a stable audit portion identifier');
for (const taxClass of ['VATABLE','ZERO_RATED','VAT_EXEMPT']) assert.ok(runtime.includes(taxClass), 'missing tax class '+taxClass);
for (const field of ['eligibleGross','beneficiaryName','beneficiaryIdType','beneficiaryIdNumber','itemCategory','Add beneficiary','Remove allocation']) assert.ok(runtime.includes(field), 'missing statutory allocation UI field '+field);
let renderCalls = 0, syncCalls = 0;
const phase3State = {
  seller: { type: 'VAT Registered' },
  items: [
    { name: 'VAT item', qty: 1, price: '112.00', regular: '0.00', itemCategory: '', allocations: [] },
    { name: 'Zero item', qty: 1, price: '50.00', regular: '0.00', taxClass: 'ZERO_RATED' },
    { name: 'Exempt item', qty: 1, price: '25.00', regular: '0.00', taxClass: 'VAT_EXEMPT' }
  ],
  totals: { vatable: 112, zeroRated: 50, vatExempt: 25 }
};
const context = {
  phase3State,
  CovorroCalculationEngine: Engine,
  p3render() { renderCalls++; },
  p3sync() { syncCalls++; },
  document: {
    querySelector() { return null; },
    getElementById(id) { return id === 'invoiceStepContent' ? { dataset: { step: '4' } } : null; }
  },
  console
};
context.window = context;
vm.createContext(context);
vm.runInContext(runtime, context);
assert.equal(typeof context.p3render, 'function');
context.p3render();
assert.equal(renderCalls, 1, 'existing invoice renderer must still run');
assert.ok(syncCalls >= 1, 'existing summary synchronisation must still run');
assert.equal(context.__cr010ShadowError, null);
assert.equal(context.__cr010ShadowResult.buckets.vatableSales, '100.00');
assert.equal(context.__cr010ShadowResult.buckets.vatAmount, '12.00');
assert.equal(context.__cr010ShadowResult.buckets.zeroRatedSales, '50.00');
assert.equal(context.__cr010ShadowResult.buckets.vatExemptSales, '25.00');
assert.deepEqual(phase3State.totals, { vatable: 112, zeroRated: 50, vatExempt: 25 }, 'shadow calculation must not mutate legacy invoice totals');
phase3State.items[0].itemCategory = 'Food';
phase3State.items[0].allocations = [{ category: 'SC', eligibleGross: '56.00', beneficiaryName: 'SC Beneficiary A', beneficiaryIdType: 'SC_ID', beneficiaryIdNumber: 'SC-001' }, { category: 'SC', eligibleGross: '56.00', beneficiaryName: 'SC Beneficiary B', beneficiaryIdType: 'SC_ID', beneficiaryIdNumber: 'SC-002' }];
context.p3sync();
assert.equal(context.__cr010ShadowError, null);
assert.equal(context.__cr010ShadowResult.buckets.vatableSales, '0.00');
assert.equal(context.__cr010ShadowResult.policyReadiness.executionMode, 'SHADOW_ONLY');
assert.equal(context.__cr010ShadowResult.policyReadiness.authoritativeReady, false);
assert.equal(context.__cr010ShadowResult.buckets.vatExemptSales, '125.00');
assert.equal(context.__cr010ShadowResult.buckets.vatExemptedTotal, '12.00');
assert.equal(context.__cr010ShadowResult.statutoryDiscounts.SC, '20.00');
assert.equal(context.__cr010ShadowResult.lines[0].allocations.length, 2, 'multiple beneficiaries on one invoice line must remain separately auditable');
phase3State.items[2].itemCategory = 'Food';
phase3State.items[2].allocations = [{ category: 'PWD', eligibleGross: '25.00', beneficiaryName: 'PWD Beneficiary', beneficiaryIdType: 'PWD_ID', beneficiaryIdNumber: 'PWD-001' }];
context.p3sync();
assert.match(context.__cr010ShadowError, /SC and PWD discounts cannot both be applied/);
assert.equal(context.__cr010ShadowResult, null);
phase3State.items[2].allocations = [];
phase3State.items[0].allocations = [{ category: 'SC', eligibleGross: '112.00', beneficiaryName: '', beneficiaryIdType: 'SC_ID', beneficiaryIdNumber: 'SC-001' }];
context.p3sync();
assert.match(context.__cr010ShadowError, /beneficiary name, ID type and ID number are required/);
phase3State.seller.type = 'Registered Business Enterprise';
context.p3sync();
assert.match(context.__cr010ShadowError, /requires a confirmed configuration/);
assert.equal(context.__cr010ShadowResult, null);
console.log('PASS bootstrap loads the calculation engine before CR-PROT-010 runtime');
console.log('PASS existing invoice renderer and summary hooks are preserved');
console.log('PASS VATable, zero-rated and VAT-exempt line classifications reach the engine');
console.log('PASS shadow calculation does not change legacy invoice totals');
console.log('PASS SC allocations remove attributable VAT and apply the statutory discount');
console.log('PASS multiple SC beneficiaries can be allocated separately on one line');
console.log('PASS strict SC/PWD mutual exclusion is enforced by the UI shadow');
console.log('PASS beneficiary identity fields are mandatory');
console.log('PASS unconfirmed RBE seller treatment is surfaced rather than guessed');
assert.ok(runtime.includes('specialDiscount:x.special||0'), 'existing ItemSpecialDiscountAmount field must reach the shadow calculation engine');
console.log('PASS existing item special discount reaches the shadow calculation engine');
assert.ok(runtime.includes("otherTaxable:totals.otherTaxable||0"), 'other taxable revenue must be passed from the existing invoice state');
assert.ok(runtime.includes("otherTaxableBasis:totals.otherTaxableBasis||''"), 'other taxable revenue VAT basis must be explicit');
assert.ok(runtime.includes("nonTaxableCharges:totals.otherNonTaxable||0"), 'non-taxable charges must be passed from the existing invoice state');
assert.ok(runtime.includes("['EWT','incomeWithheld']") && runtime.includes("['VAT','vatWithheld']") && runtime.includes("['PERCENTAGE','taxPercent']"), 'all existing withholding amounts must map distinctly');
assert.ok(runtime.includes('cr010-other-taxable-basis'), 'VAT basis selector must be rendered for other taxable revenue');
console.log('PASS additional revenue, charges and withholding fields are wired with explicit tax basis');
