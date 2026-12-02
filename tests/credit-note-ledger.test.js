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
 await ledger.r¶»§q«^