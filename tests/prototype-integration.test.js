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
for (const field of ['eligibleGross','beneficiaryName','beneficiaryIdType','beneficiaryIdNumber','itemCategory','Add beneficiary','Remove allocation']) assert.ok(runtime.includes(field), 'missing ¶»§q«^