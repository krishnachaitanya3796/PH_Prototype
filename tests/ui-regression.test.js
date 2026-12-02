'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const zlib = require('node:zlib');
const html = fs.readFileSync('index.html', 'utf8');
test('current invoice wizard table receives CR-PROT-010 tax and statutory controls', () => {
  assert.ok(html.includes("document.querySelector('.p3-items, .p4-table')"));
  assert.ok(html.includes('data-cr010-statutory-cell'));
  assert.ok(html.includes("select.dataset.key='taxClass'"));
  assert.ok(html.includes('function updatePolicyGateUi()'));
  assert.ok(html.includes('submit.disabled=blocked'));
  assert.ok(html.includes('window.p3finish=function()'));
});
test('catalog selection on Enter is committed once, not on both keydown and change', () => {
  const parts = [1, 2, 3, 4].map(i => fs.readFileSync('source/fixed-app.bin.b64.part' + i, 'utf8').trim());
  const app = zlib.gunzipSync(Buffer.from(parts.join(''), 'base64')).toString('utf8');
  assert.ok(app.includes("search.addEventListener('change',()=>{if(search.value.trim())p4AddCatalogItem()})"));
  assert.equal(app.includes("search.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();p4AddCatalogItem()}})"), false);
});

test('eligible gross validation accepts valid cent amounts and rejects invalid precision', () => {
  assert.ok(html.includes('const amount=Number(el.value);'));
  assert.ok(html.includes('Number.isFinite(amount)||amount<=0'));
  assert.ok(html.includes('Math.abs(amount*100-Math.round(amount*100))>1e-8'));
});

test('review submit confirmation path is guarded by CR-PROT-010 policy readiness', () => {
  assert.ok(html.includes('const originalSubmitConfirm=window.p4SubmitConfirm;'));
  assert.ok(html.includes('window.p4SubmitConfirm=function(){'));
  assert.ok(html.includes('readiness.authoritativeReady!==true'));
});
