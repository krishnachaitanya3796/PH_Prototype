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
    async function issueCreditNote({invoiceId,creditNoteId,requestedAmount,recalculationInput,referenceOptions={}}){
      const id=String(invoiceId||'').trim(),cn=String(creditNoteId||'').trim();if(!id||!cn)throw new Error('invoiceId and creditNoteId are required');
      return store.transaction(id,async tx=>{
        const record=await tx.get();if(!record)throw new Error('Original invoice is not registered in the credit-note ledger');
        if(record.idempotency[cn]){const prior=record.idempotency[cn];if(prior.requestedAmount!==String(requestedAmount)||JSON.stringify(prior.recalculationInput)!==JSON.stringify(recalculationInput))throw new Error('creditNoteId was already used with a different request');return {...prior.result,idempotentReplay:true};}
        if(!recalculationInput||!Array.isArray(recalculationInput.lines))throw new Error('recalculationInput.lines is required');
        const originalById=new Map(record.snapshot.lines.map(line=>[String(line.lineId),line]));
        for(let i=0;i<recalculationInput.lines.length;i++){
          const creditLine=recalculationInput.lines[i],source=originalById.get(String(creditLine.originalLineId||''));
          if(!source)throw new Error(`Credit note line ${i+1}: originalLineId does not exist on original invoice`);
          if(source.taxClass&&creditLine.taxClass!==source.taxClass)throw new Error(`Credit note line ${i+1}: tax classification must match original invoice line`);
          if(source.sellerType&&creditLine.sellerType&&creditLine.sellerType!==source.sellerType)throw new Error(`Credit note line ${i+1}: seller treatment cannot differ from original invoice line`);
        }
        const credit=engine.recalculateCreditNote(record.snapshot,requestedAmount,record.creditedAmount,{...referenceOptions,alreadyCreditedLines:record.creditedLines,recalculationInput});
        const updated={...record,creditedAmount:engine.money(engine.cents(record.creditedAmount)+engine.cents(requestedAmount)),creditedLines:{...record.creditedLines},creditNotes:[...record.creditNotes]};
        for(const [lineId,summary] of Object.entries(credit.lineCreditSummary))updated.creditedLines[lineId]=summary.previouslyCredited==='0.00'?summary.currentCredit:engine.money(engine.cents(summary.previouslyCredited)+engine.cents(summary.currentCredit));
        const ledgerEntry={creditNoteId:cn,requestedAmount:String(requestedAmount),recalculationInput:structuredClone(recalculationInput),result:structuredClone(credit),issuedAt:new Date().toISOString()};
        updated.creditNotes.push(ledgerEntry);updated.idempotency={...record.idempotency,[cn]:ledgerEntry};await tx.put(updated);
        return {...credit,ledger:{invoiceId:id,creditNoteId:cn,creditedAmount:updated.creditedAmount,creditedLines:structuredClone(updated.creditedLines),issuedAt:ledgerEntry.issuedAt}};
      });
    }
    async function getInvoiceLedger(invoiceId){const id=String(invoiceId||'').trim();if(!id)throw new Error('invoiceId is required');return store.transaction(id,async tx=>{const record=await tx.get();return record?structuredClone(record):null;});}
    return Object.freeze({registerOriginalInvoice,issueCreditNote,getInvoiceLedger});
  }
  return Object.freeze({createCreditNoteLedger});
});
