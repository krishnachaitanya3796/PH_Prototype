# CR-PROT-010 implementation notes

## Phase 1 â€” inspection findings

- The recovered prototype is a single-page frontend application. Its current calculation entry point is `window.covorroBirCalculate(input)` and `window.p3calc()` mutates the invoice totals from that result.
- The legacy calculator uses JavaScript `Number` arithmetic, derives VAT from a whole-invoice tax class, changes the invoice tax class when an SC/PWD discount exists, and does not allocate the eligible purchase portion separately.
- The invoice state stores item `qty`, `price`, `regular`, and `special`; seller type; invoice-level VAT type; invoice totals; currency/rate; SC/PWD discount amounts; beneficiary counts; and one generic beneficiary record.
- The current discount form does not capture eligible purchase amounts by beneficiary, line-level item eligibility, or multiple beneficiary-to-line allocations. A discount amount and a headcount are not sufficient to derive a statutory discount safely.
- The current totals screen exposes editable VAT and sales bucket fields as well as withholding amount fields. These must become calculated outputs or configured inputs, not independent competing calculations.
- Existing credit memo selection copies original invoice data into a new document. It does not yet reverse frozen calculation components or validate cumulative credited components against the original snapshot.
- The current currency fields store a currency, rate, and currency amount. The conversion con¶»§q«^