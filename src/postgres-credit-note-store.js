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
          await client.query(`INSERT INTO cr010_invoice_credit_ledger(invoice_id,ledger_record,version)
            VALUES($1,$2::jsonb,1)
            ON CONFLICT(invoice_id) DO UPDATE SET ledger_record=EXCLUDED.ledger_record,
              version=cr010_invoice_credit_ledger.version+1,updated_at=NOW()`,[id,JSON.stringify(current)]);
          // Insert immutable issuance identities in the same transaction. Duplicate keys abort commit.
          for(const note of (current.creditNotes||[])){
            const hash=requireHash(note.requestedAmount,note.recalculationInput);
            const inserted=await client.query(`INSERT INTO cr010_credit_note_issuance(invoice_id,credit_note_id,request_hash)
              VALUES($1,$2,$3) ON CONFLICT(invoice_id,credit_note_id) DO NOTHING RETURNING request_hash`,[id,note.creditNoteId,hash]);
            if(!inserted.rows.length){
              const existing=await client.query('SELECT request_hash FROM cr010_credit_note_issuance WHERE invoice_id=$1 AND credit_note_id=$2 FOR UPDATE',[id,note.creditNoteId]);
              if(existing.rows[0]?.request_hash!==hash)throw new Error(`Credit-note issuance identity conflict for ${note.creditNoteId}`);
            }
          }
        }
        await client.query('COMMIT');begun=false;return result;
      }catch(error){if(begun)try{await client.query('ROLLBACK');}catch{};if(error&&error.code==='40001')throw new Error('Credit-note ledger transaction serialization conflict; retry the complete request');throw error;}
      finally{client.release();}
    }});
  }
  function requireHash(amount,input){
    // SHA-256 fingerprint for audit/idempotency diagnostics; stored request remains replay authority.
    const crypto=require('node:crypto');
    const stable=value=>Array.isArray(value)?value.map(stable):value&&typeof value==='object'?Object.keys(value).sort().reduce((o,k)=>(o[k]=stable(value[k]),o),{}):value;
    let encoded;try{encoded=JSON.stringify(stable({amount:String(amount),input}));}catch{throw new Error('Credit-note request cannot be fingerprinted');}
    return crypto.createHash('sha256').update(encoded).digest('hex');
  }
  return Object.freeze({createPostgresCreditNoteStore});
});
