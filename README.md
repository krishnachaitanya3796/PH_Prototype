# Covorro Philippines E-Invoicing Prototype

## Recovered and repaired source baseline

This repository contains the repaired frontend source snapshot deployed under Vercel deployment `dpl_6HXC189PVVehnHUknYifFkpL3fdy`.

### Rebuild source

Run:

```bash
python3 rebuild_source.py
```

This reconstructs `index.html` from the checked-in gzip bundle and verifies its SHA-256:

`117b3d9c09c86d14b3ad38e1c263660632781c33c0b313e93c2d8d3705c7e237`

The gzip bundle is split across `source/fixed-app.bin.b64.part1` through `part4`.

## Production deployment

- Project: `covorro-einvoice-prototype`
- Production URL: https://covorro-einvoice-prototype.vercel.app/
- Current deployment: `dpl_6HXC189PVVehnHUknYifFkpL3fdy`
- Previous deployment: `dpl_BboV6o1y6FFR4v62vDJ6x2n6rXZW`
- Recovered source deployment: `dpl_Eu19ZVrcCNaKLmZLXZ6aGm45myW1`

## CR-PROT-001 — Restore production prototype

- Recreated Vercel's root loader and compressed app asset.
- Corrected an embedded script block in the invoice document template that caused a JavaScript syntax error during page load.
- Removed the accidentally embedded duplicate Options/Bulk Action patch from the invoice print template; the application-level action patch remains separate.
- Verified homepage and app asset return HTTP 200.
- Browser smoke test passed: application title and invoice table render; all five inline scripts parse; no browser page or console errors.

## Developer handoff notes

This is a recovered frontend prototype source snapshot. It does not include secrets, credentials, backend services, a production database, or live BIR/customer-email integrations. Actions that are labelled simulated in the application must not be represented as live integrations without separate implementation and approval.

Use a feature branch for every new change request. Preserve the CR and deployment history; do not overwrite prior release records.
