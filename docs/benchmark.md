# Synthetic benchmark for v1.0.0

Local release run on December 24, 2026. These tests measure specified examples. They do not estimate real-world accuracy, claim validity or likely savings.

| Check | Result |
|---|---|
| Exact statement matches | 20 of 20, zero false differences |
| Deliberately higher statements | 20 of 20 differences found with exact cents |
| Missing or conflicting evidence | 20 of 20 balances withheld |
| Answerable cases | 40 of 40 exact due, credit and difference, 40 with active source IDs |
| Incorrect definitive balances across the 60 core cases | 0 |
| Additional tests | Five including timeline, multiple accounts, date and amount boundaries, fee math and ambiguous inputs |
| Command and bundled skill parity | Seven structured fixtures checked against the same engine |
| End-to-end suite | 19 passed. Six flows each in Chromium, Firefox and WebKit plus one Chromium corpus. Two redundant corpus invocations skipped by design. |
| Text extraction | 12 of 12 generated PDF amounts before review |
| OCR | 12 of 12 clean rendered PNG amounts before review, zero amount corrections. All 24 values confirmed manually by test automation. |
| Time | About 28 seconds for the 24-file import and form loop in Chromium. Full browser run about 40 seconds on this host. |

The 40 answerable cases pair 20 account histories with either matching or deliberately increased statements. The 20 other cases target specific failure conditions. No independent clinical validation or real-world holdout dataset. The reader set uses one simple English layout with predictable labels, one target per page. It does not establish performance on phone photos, skewed scans, handwriting, non-English documents, diagnosis or coding.

Run the commands in README.md to reproduce the tests. The browser run checks 320, 390 and 1280 CSS pixels, Spanish switching, source confirmation, local import, wrong-password restore, PDF and CSV creation, and accessibility scans on two views. It monitors requests while handling a synthetic marker and blocks HTTP(S). Chromium and Firefox also use the browser offline switch. Playwright's WebKit offline switch interrupted local file reads, so WebKit uses blocked HTTP(S) instead. No outgoing HTTP(S) calls were observed during the tested private flow after warm-up. Automated accessibility checks do not replace screen-reader or physical device testing.
