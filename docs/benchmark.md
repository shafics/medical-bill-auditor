# Synthetic benchmark for v1.1.0

Local release run on December 25, 2026. These tests measure specified examples. They do not estimate real-world accuracy, claim validity or likely savings.

| Check | Result |
|---|---|
| Exact statement matches | 20 of 20, zero false differences |
| Deliberately higher statements | 20 of 20 differences found with exact cents |
| Missing or conflicting evidence | 20 of 20 balances withheld |
| Answerable cases | 40 of 40 exact due, credit and difference, 40 with active source IDs |
| Incorrect definitive balances across the 60 core cases | 0 |
| Additional tests | 16 covering chronology, multiple accounts, dates, fees, ambiguous inputs, three-number parity, open claims, overpayments, signed changes and backups |
| Command and bundled skill parity | Seven structured fixtures checked against the same engine |
| End-to-end suite | Ten flows each in Chromium, Firefox and WebKit plus one Chromium corpus. Two redundant corpus invocations skipped by design. |
| Text extraction | 12 of 12 generated PDF amounts before review |
| OCR | 12 of 12 clean rendered PNG amounts before review, zero amount corrections. The test runner verifies the proposed values and performs the confirmation step. |
| New scenarios | Quick check to dated case and follow-up, multi-amount excerpt, payment preview, missing and pending claims, denials and self-pay |

The 40 answerable cases pair 20 account histories with either matching or deliberately increased statements. The 20 other cases target specific failure conditions. No independent clinical validation or real-world holdout dataset. The reader set uses one simple English layout with predictable labels, one target per page. It does not establish performance on phone photos, skewed scans, handwriting, non-English documents, diagnosis or coding.

Run the commands in README.md to reproduce the tests. The browser run checks 320, 390 and 1280 CSS pixels, Spanish switching, source confirmation, local import, wrong-password restore, PDF and CSV creation, and accessibility scans on two views. It monitors requests while handling a synthetic marker and blocks HTTP(S). Chromium and Firefox also use the browser offline switch. Playwright's WebKit offline switch interrupted local file reads, so WebKit uses blocked HTTP(S) instead. The quick-check tests also block HTTP(S) after warm-up and fail if the tested interactions attempt a request. This excludes navigation to external resources. Automated accessibility checks do not replace screen-reader or physical device testing.
