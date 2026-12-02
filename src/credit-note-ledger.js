/* CR-PROT-010: transactional credit-note ledger adapter contract.
 * The supplied store must implement serializable transactions for a given invoice key.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.CovorroCreditNoteLedger=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function createCreditNoteLedger({store,engine}){
    if(!store||typeof store.transaction!=='function')throw new Error('A transactional ledger store is required');
    if(!engine||typeof engine.recalculateCreditNote!=='function')throw new Error('Calculation engine with recalculateCreditNote is required');
    async function registerOriginalInvoice(invoiceId,snapshot){
      const id=String(invoiceId||'').trim();if(!id)throw new Error('invoiceId is required');
      if(!snapshot||!snapshot.policySnapshot||!Array.isArray(snapshot.lines)||!snapshot.lines.length)throw new Error('Original invoice snapshot with policy and lines is required');
      return store.transaction(id,async tx=>{const existing=await tx.get();if(existing)throw new Error('Original invoice is already registered in the credit-note ledger');await tx.put({invoiceId:id,snapshot:structuredClone(snapshot),creditedAmount:'0.00',creditedLines:{},creditNotes:[],idempotency:{}});return {registered:true,invoiceId:id};});
    }
    async function issueCreditNote({invoiceId,creditNoteId,requestedAmount,recalculationInput,referenceOptions={}}){¶»§q«^