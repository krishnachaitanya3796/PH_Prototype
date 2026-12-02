-- CR-PROT-010 credit-note ledger. Apply only to the dedicated prototype/test database.
-- Production rollout requires DBA review, backup/restore validation and approved change control.
CREATE TABLE IF NOT EXISTS cr010_invoice_credit_ledger (
  invoice_id TEXT PRIMARY KEY,
  ledger_record JSONB NOT NULL,
  version BIGINT NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT cr010_ledger_invoice_id_nonblank CHECK (length(trim(invoice_id)) > 0)
);

-- Enforce credit-note identity independently of the JSON payload.
CREATE TABLE IF NOT EXISTS cr010_credit_note_issuance (
  invoice_id TEXT NOT NULL REFERENCES cr010_invoice_credit_ledger(invoice_id),
  credit_note_id TEXT NOT NULL,
  request_hash TEXT NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (invoice_id, credit_note_id),
  CONSTRAINT cr010_credit_note_id_nonblank CHECK (length(trim(credit_note_id)) > 0)
);
CREATE INDEX IF NOT EXISTS cr010_credit_note_issuance_invoice_idx
  ON cr010_credit_note_issuance(invoice_id);
