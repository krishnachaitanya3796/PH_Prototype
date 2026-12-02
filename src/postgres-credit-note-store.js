/* PostgreSQL adapter for CR-PROT-010 ledger. Requires a pg-compatible Pool.
 * Every invoice mutation is serialized with SERIALIZABLE isolation and row locking.
 */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.CovorroPostgresCreditNoteStore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function createPostgresCreditNoteStore(pool){
    if(!pool||typeof pool.connect!=='function')throw new Error('A PostgreSQL Pool with connect() is required');
    return Object.freeze({async transaction(invoiceId,work){
      const id=String(invoiceId||'').trim();if(!id)throw new Error('invoiceId is required');
      const client=await pool.connect();let begun=false;
      try{
        await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE');begun=true;
        const selected=await client.query('SELECT ledger_record, version FROM cr010_invoice_credit_ledger WHERE invoice_id = $1 FOR UPDATE',[id]);
        let current=selected.rows[0]?selected.rows[0].ledger_record:null;
        if(typeof current==='string')current=JSON.parse(current);
        let dirty=false;
        const tx={get:async()=>current===null?null:structuredClone(current),put:async value=>{if(!value||value.invoiceId!==id)throw new Error('Ledger record invoiceId mismatch');current=structuredClone(value);dirty=true;}};
        const result=await work(tx);
        if(dirty){
          await client.query(`INSERT INTO cr010_i¶»§q«^