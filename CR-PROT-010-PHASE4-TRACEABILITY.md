# CR-PROT-010 â€” Phase 4 Specification Traceability and Release Readiness

**Reference:** Covorro BIR E-Invoicing Computation Specification v1, prepared 1 December 2026  
**Branch:** `cr-prot-010-implementation`  
**Mode:** Isolated prototype; calculation engine remains shadow-only  
**Production deployment:** Not performed and not authorized by this assessment.

## 1. Traceability assessment

| Specification requirement | Current implementation evidence | Phase 4 status |
|---|---|---|
| Decimal-safe monetary arithmetic; no binary floating-point money | Integer-cent arithmetic using `BigInt`; decimal strings parsed into cents | Implemented in engine |
| HALF_UP, line-component rounding; VAT derived as amount minus base | Integer-cent `roundDiv`; VAT is calculated as the residual after rounded base | Implemented; Example A conflict remains |
| VAT rate configurable | Policy `vatRateBps`, validated before calculation | Implemented |
| All peso inputs VAT-inclusive | Item prices are treated as VAT-inclusive; additional taxable revenue also has an explicit basis selector in prototype | Partially aligned; additional-revenue VAT-exclusive option is an extension and must be confirmed against final requirements |
| Per-line VATable / zero-rated / exempt class and VAT-registered / non-VAT seller treatment | Line classification and seller treatment feed separate sales buckets | Implemented in shadow mode |
| Statutory discount does not reduce sales buckets; discount deducted once in ¶»§q«^u¥½¸è…±É•…‘åÉ•‘¥Ñ•‘1¥¹•Í€¥Ì…±±•ÈµÍÕÁÁ±¥•ÍÑ…Ñ”ìÑ¡”ÁÉ½Ñ½ÑåÁ”‘½•Ì¹½Ğå•Ğµ…¥¹Ñ…¥¸„‘ÕÉ…‰±”É•‘¥Ğµ¹½Ñ”±•‘•È½ÈÁÉ•Ù•¹Ğ½¹ÕÉÉ•¹ĞÍÕ‰µ¥ÍÍ¥½¹Ì™É½´É…¥¹œ¸AÉ½‘ÕÑ¥½¸ÕÍ”É•ÅÕ¥É•ÌÑÉ…¹Í…Ñ¥½¹…°Á•ÉÍ¥ÍÑ•¹”½±½­¥¹œ…¹…Õ‘¥Ğ½˜…±°¥ÍÍÕ•É•‘¥Ğ¹½Ñ•Ì¸((ŒŒA¡…Í”€Õ ƒŠPÑÉ…¹Í…Ñ¥½¹…°É•‘¥Ğµ¹½Ñ”±•‘•È½¹ÑÉ…Ğ((´‘‘•ÍÉŒ½É•‘¥Ğµ¹½Ñ”µ±•‘•È¹©Í€°„±•‘•ÈÍ•ÉÙ¥”Ñ¡…ĞÉ•¥ÍÑ•ÉÌ…¸¥µµÕÑ…‰±”½É¥¥¹…°µ¥¹Ù½¥”Í¹…ÁÍ¡½Ğ…¹¥ÍÍÕ•ÌÉ•‘¥Ğ¹½Ñ•Ì¥¹Í¥‘”„ÍÑ½É”µÁÉ½Ù¥‘•Í•É¥…±¥é…‰±”ÑÉ…¹Í…Ñ¥½¸­•å•‰ä½É¥¥¹…°¥¹Ù½¥”%¸(´… ÍÕ•ÍÍ™Õ°¥ÍÍÕ”…Ñ½µ¥…±±äÕÁ‘…Ñ•Ì¥¹Ù½¥”ÕµÕ±…Ñ¥Ù”É•‘¥Ñ•…µ½Õ¹Ğ°½É¥¥¹…°µ±¥¹”ÕµÕ±…Ñ¥Ù”É•‘¥Ñ•…µ½Õ¹ÑÌ°¥ÍÍÕ•É•‘¥Ğµ¹½Ñ”É•½É‘Ì…¹…¸¥‘•µÁ½Ñ•¹ä¥¹‘•à¸É•Á•…Ñ•¥‘•¹Ñ¥…°É•‘¥Ñ9½Ñ•%‘€É•ÅÕ•ÍĞÉ•ÑÕÉ¹ÌÑ¡”É•½É‘•É•ÍÕ±ĞìÉ•ÕÍ¥¹œÑ¡…Ğ%İ¥Ñ „‘¥™™•É•¹ĞÉ•ÅÕ•ÍĞ¥ÌÉ•©•Ñ•¸(´½¹ÕÉÉ•¹ĞÉ•ÅÕ•ÍÑÌ™½ÈÑ¡”Í…µ”¥¹Ù½¥”µÕÍĞ‰”Í•É¥…±¥é•‰äÑ¡”ÍÑ½É”…‘…ÁÑ•È¸Q¡”Í•ÉÙ¥”É•…±Õ±…Ñ•Ì……¥¹ÍĞÑ¡”±½­•½É¥¥¹…°Á½±¥äÍ¹…ÁÍ¡½Ğ…¹ÕÉÉ•¹Ğ½µµ¥ÑÑ•É•‘¥ĞÑ½Ñ…±Ì°•¹™½É¥¹œ‰½Ñ ¥¹Ù½¥”µ±•Ù•°…¹±¥¹”µ±•Ù•°•¥±¥¹Ì‰•™½É”Á•ÉÍ¥ÍÑ¥¹œ¸(´É•‘¥Ğµ¹½Ñ”±¥¹”Ñ…à±…ÍÍ¥™¥…Ñ¥½¸¥Ì¡•­•……¥¹ÍĞÑ¡”½É¥¥¹…°Í½ÕÉ”±¥¹”ì…±±•È…¹¹½Ğ¡…¹”Ñ¡”Í½ÕÉ”±¥¹”Ñ…àÑÉ•…Ñµ•¹Ğ¸M•±±•ÈÑÉ•…Ñµ•¹Ğ¥Ì…±Í¼¡•­•İ¡•¸ÍÕÁÁ±¥•‰äÑ¡”½É¥¥¹…°Í¹…ÁÍ¡½Ğ¸(´Q•ÍÑÌÕÍ”„Í•É¥…±¥é•¥¸µµ•µ½ÉäÑÉ…¹Í…Ñ¥½¹…°…‘…ÁÑ•ÈÑ¼•á•É¥Í”½µÁ•Ñ¥¹œÉ•ÅÕ•ÍÑÌ°¥‘•µÁ½Ñ•¹ĞÉ•Á±…ä°‘ÕÁ±¥…Ñ”É•¥ÍÑÉ…Ñ¥½¸°¡…¹•µÉ•ÅÕ•ÍĞÉ•©•Ñ¥½¸…¹Ñ…àµ±…ÍÌ…±Ñ•É…Ñ¥½¸É•©•Ñ¥½¸¸(¶ÚîÆ­y