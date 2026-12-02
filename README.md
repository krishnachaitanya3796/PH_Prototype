# Covorro Philippines E-Invoicing Prototype

## Production release — CR-PROT-001

- Production URL: https://covorro-einvoice-prototype.vercel.app/
- Vercel project: `covorro-einvoice-prototype`
- Project ID: `prj_aB84V75b4TWUUpehu9cyGO2qkqFZ`
- Verified production deployment: `dpl_3br6S17qezVirLaCBZK8jgpZQAfo`
- Git commit: `0a2fd1f335035498727eddb3c379c6a990b3da79`
- Environment: Production
- Deployment state: READY
- Live HTTP response: 200

## Root cause and fix

The repository contained the recovered compressed application bundle split into four Base64 parts under `source/`, but it did not contain a root-level `index.html`. Vercel therefore created READY deployments that had no root document and returned `404 NOT_FOUND`.

The previous manual deployment also put its loader and compressed bundle under `src/`, while the loader requested `/app.bin` from the root. That path mismatch meant the bundle could not be fetched.

CR-PROT-001 fixes the actual root cause by adding a root-level `index.html` bootstrap loader. It fetches the four bundle parts from their existing `/source/` paths, reconstructs the gzip stream in the browser, decompresses it, validates the expected application title, and loads the recovered application. The source bundle assets were verified to return HTTP 200 before using them.

## Verification evidence

Live production URL was tested using a real browser session:

- HTTPS navigation succeeded and returned HTTP 200.
- Correct page title: `Covorro | Philippines E-Invoicing Prototype`.
- All four bundle-part requests completed; no failed network requests.
- Application dashboard rendered.
- Navigated to E-Invoice Dashboard and confirmed invoice table and seeded invoice records.
- Opened Create Invoice and confirmed the Invoice & Party workflow rendered.
- No browser page errors or console errors during the smoke test.

This is a recovered frontend prototype. BIR submission and customer email delivery must be treated as simulated unless separately integrated and approved.

## Rebuild source

Run:

```bash
python3 rebuild_source.py
```

This reconstructs `index.html` from the checked-in compressed source parts and verifies the source SHA-256:

`117b3d9c09c86d14b3ad38e1c263660632781c33c0b313e93c2d8d3705c7e237`

## Release discipline

Keep this repository as the source of truth. Use a separate approved CR for every subsequent change, preserve previous release references, and verify the live production URL before reporting any deployment as complete.

### CR-PROT-010 credit-note ledger persistence

The optional PostgreSQL adapter is in `src/postgres-credit-note-store.js`; its schema is in `db/migrations/001_credit_note_ledger.sql`. It expects a `pg`-compatible Pool supplied by a server-side application. The prototype does not bundle `pg`, hold database credentials, or connect to any database. Apply the migration only to an isolated test database after DBA review. Production use requires separate approval.
