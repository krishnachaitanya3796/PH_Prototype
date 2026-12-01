# Covorro Philippines E-Invoicing Prototype — recovered source baseline

This repository now contains a recoverable copy of the production prototype bundle from Vercel deployment `dpl_Eu19ZVrcCNaKLmZLXZ6aGm45myW1`.

## Rebuild the application source

The production bundle was stored as gzip and split into three Base64 text parts because the original deployment asset was compressed. Run:

```bash
python3 rebuild_source.py
```

This creates `index.html` in the repository root. Expected source SHA-256:

`a33a4372a2c65bdcd6af86c47121e9cdd18484ed220822710b416f9ac3756566`

Expected compressed bundle SHA-256:

`b172402db9240ee0a6b1a738d321e334758fd710b1b667a4427fcd0aaee1e012`

## Deployment reference

- Vercel project: `covorro-einvoice-prototype`
- Production URL: https://covorro-einvoice-prototype.vercel.app/
- Recovered deployment: `dpl_Eu19ZVrcCNaKLmZLXZ6aGm45myW1`
- Vercel package paths: `src/index.html` (loader) and `src/app.bin` (gzip application bundle)

## Important implementation boundary

This is a recovered, deployable prototype source baseline, not a production integration package. The UI and client-side workflows include prototype/simulated actions. BIR submission, customer email delivery, and other external actions must not be represented as live integrations unless separately implemented and connected.

## Working with a developer

1. Clone this repository.
2. Run `python3 rebuild_source.py`.
3. Open `index.html` to inspect the single-file app source.
4. Review and modularize it into maintainable components, add environment/configuration documentation, and implement real APIs only against approved BIR specifications and credentials.
5. Keep changes in feature branches and commit each approved change request separately.

The recovered file is a source snapshot. It does not include secrets, credentials, backend services, a database, or proof of live third-party integrations.
