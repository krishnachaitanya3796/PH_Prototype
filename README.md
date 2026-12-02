# Covorro Philippines E-Invoicing Prototype

## Production release â€” CR-PROT-001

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
- Correct page title: `Covorro | Philip¶»§q«^