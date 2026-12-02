const assert=require('node:assert/strict');
const Engine=require('../src/calculation-engine');
const {createCreditNoteLedger}=require('../src/credit-note-ledger');
class MemoryTransactionalStore{
  constructor(){this.records=new Map();this.queues=new Map();}
  async transaction(key,fn){const previous=this.queues.get(key)||Promise.resolve();let release;const gate=new Promise(r=>release=r);this.queues.set(key,previous.then(()=>gate));await previous;let working=this.records.has(key)?structuredClone(this.records.get(key)):null;const tx={get:async()=>working&&structuredClone(working),put:async value=>{working=structuredClone(value);}};try{const result=await fn(tx);if(working)this.records.set(key,working);else this.records.delete(key);return result;}finally{release();if(this.queues.get(key)===gate)this.queues.delete(key);}}
}
(async()=>{
 const store=new MemoryTransactionalStore(),ledger=createCreditNoteLedger({store,engine:Engine});
 const snapshot={invoiceId:'INV-LEDGER-1',currency:'PHP',grossAmountDue:'224.00',policyVersion:'P1',schemaVersion:'CR-PROT-010.3',policySnapshot:{...Engine.DEFAULT_POLICIES,statutory:{...Engine.DEFAULT_POLICIES.statutory},withholding:{...Engine.DEFAULT_POLICIES.withholding},policyControls:{...Engine.DEFAULT_POLICIES.policyControls}},lines:[{lineId:'L1',lineDue:'112.00',description:'Item 1',taxClass:'VATABLE',sellerType:'VAT_REGISTERED'},{lineId:'L2',lineDue:'112.00',description:'Item 2',taxClass:'VATABLE',sellerType:'VAT_REGISTERED'}]};
 await ledger.registerOriginalInvoice('INV-LEDGER-1',snapshot);
 const input=amount=>({lines:[{originalLineId:'L1',quantity:1,unitPriceInc:amount,taxClass:'VATABLE'}]});
 const [a,b]=await Promise.allSettled([ledger.issueCreditNote({invoiceId:'INV-LEDGER-1',creditNoteId:'CN-1',requestedAmount:'60.00',recalculationInput:input('60.00')}),ledger.issueCreditNote({invoiceId:'INV-LEDGER-1',creditNoteId:'CN-2',requestedAmount:'60.00',recalculationInput:input('60.00')})]);
 assert.equal([a,b].filter(x=>x.status==='fulfilled').length,1,'only one competing credit should commit');
 assert.equal([a,b].filter(x=>x.status==='rejected').length,1,'second competing credit must be rejected against remaining invoice/line balance');
 const state=await ledger.getInvoiceLedger('INV-LEDGER-1');assert.equal(state.creditedAmount,'60.00');assert.equal(state.creditedLines.L1,'60.00');assert.equal(state.creditNotes.length,1);
 const issued=state.creditNotes[0];const replay=await ledger.issueCreditNote({invoiceId:'INV-LEDGER-1',creditNoteId:issued.creditNoteId,requestedAmount:issued.requestedAmount,recalculationInput:issued.recalculationInput});assert.equal(replay.idempotentReplay,true);assert.equal((await ledger.getInvoiceLedger('INV-LEDGER-1')).creditNotes.length,1);
 await assert.rejects(()=>ledger.issueCreditNote({invoiceId:'INV-LEDGER-1',creditNoteId:'CN-3',requestedAmount:'53.00',recalculationInput:input('53.00')}),/remaining original line balance/);
 await assert.rejects(()=>ledger.issueCreditNote({invoiceId:'INV-LEDGER-1',creditNoteId:issued.creditNoteId,requestedAmount:'50.00',recalculationInput:input('50.00')}),/different request/);
 await assert.rejects(()=>ledger.registerOriginalInvoice('INV-LEDGER-1',snapshot),/already registered/);
 await assert.rejects(()=>ledger.issueCreditNote({invoiceId:'INV-LEDGER-1',creditNoteId:'CN-4',requestedAmount:'10.00',recalculationInput:{lines:[{originalLineId:'L2',quantity:1,unitPriceInc:'10.00',taxClass:'ZERO_RATED'}]}}),/tax classification must match/);
 console.log('PASS: transactional ledger serializes competing credit notes, prevents duplicate issuance, enforces cumulative line/invoice limits and supports idempotent replay');
})().catch(e=>{console.error(e);process.exitCode=1;});
