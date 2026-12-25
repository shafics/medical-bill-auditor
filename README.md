# Medical Bill Auditor

[**Review a bill**](https://depthfirst.dev/skills/medical-bills) · [Try a fictional claim](https://depthfirst.dev/skills/medical-bills#example) · [Download the skill](https://depthfirst.dev/skills/medical-bills/medical-bill-auditor.zip) · [Sample documents](https://depthfirst.dev/skills/medical-bills/examples.zip) · [Releases](https://github.com/shafics/medical-bill-auditor/releases)

**A $300 bill, a $200 patient share and a $100 deposit. What would you ask before paying?**

Try **Check my numbers** with a US statement, the patient responsibility on the final explanation of benefits (EOB) and what you already paid. See the estimate, preview what paying the bill would do and select **What should I say?** to practice eight possible replies. No sign-up or document upload is needed. English and Spanish are included.

If insurance is pending, denied or missing, choose that status for a question to ask. For self-pay, start with the estimate and itemized bill. For multiple payments, extra credits, refunds or a corrected EOB, start a full review. The browser reads PDFs and images locally.

![An interactive example showing $100 estimated due and a $200 difference to check](docs/overview.png)

## What changes a $300 statement?

| Fictional evidence | Estimated due | Possible credit |
|---|---:|---:|
| Original EOB matches the bill | $300 | $0 |
| Add the $100 deposit | $200 | $0 |
| A corrected EOB replaces the original and assigns $200 | $100 | $0 |
| Billing office sends a new $100 statement | $100 | $0 |
| A further $150 payment settles | $0 | $50 |
| A refund is promised | $0 | $50 |
| The $50 refund clears | $0 | $0 |

The first statement predates the correction. Ask for the provider ledger before drawing conclusions. A difference between two documents is not proof of savings. [CMS explains how to read an EOB](https://www.cms.gov/initiatives/your-patient-rights/medical-bill-rights/get-help/guides-resources/read-explanation-benefits).

## Use the app

1. Open the fictional example and move through the evidence. For a real case, use a private device and aliases. Review your own records or those you are authorized to manage.
2. Select **Review my bill**. Enter known case facts and any deadline printed on the notice. Use separate cases for different patients, claims, accounts or billing entities. Resolve split allocations and secondary insurance first.
3. Add a PDF, JPEG, PNG, excerpt or manual record. Verify the amount, type, date, direction and account on each page. When a page has multiple supported amounts, select a source line and confirm it. To keep working on the same page, tick **Add another record from this page**. Dates default to today. Use manual entry for extra rows, missing labels or complex layouts. Only confirmed records are included. Finish reviewing a file before switching tabs.
4. Record a corrected decision with its predecessor. Add payments only once. A receipt and its posting are the same transaction. Additional credits must already be confirmed and outside the final EOB share. A refund counts when settled.
5. Select **Balance** and confirm the complete history only when you know all the relevant amounts, including zero. Select an evidence row to inspect it. Use **Action** to review questions, edit a letter, download a PDF or log the reply and download a reminder. A promised refund leaves the balance unchanged until a settled refund is entered. Nothing is sent on your behalf.
6. Reloading clears changes. Create a private encrypted backup to continue later. Use **Clear** on shared devices and remove downloads separately. Read [privacy guidance](PRIVACY.md).

## Local use and development

The offline web ZIP in the release needs Node 24 and a browser. Extract it, run `node scripts/serve.mjs` in its root and open http://127.0.0.1:4307/skills/medical-bills. Internet access is unnecessary for the local bundle. Public reference links require a connection. Stop the server with Ctrl+C.

For a development checkout use Node 24.12+ and npm.

~~~sh
npm ci
npm run demo
npm run audit:case -- --input fixtures/synthetic/episode-a.json --as-of 2026-10-15 --format json
npm run check
npm run build
npm run verify:release
npx playwright install --with-deps chromium firefox webkit
FULL_MATRIX=1 npm run test:e2e
npm run dev
~~~

On PowerShell set `$env:FULL_MATRIX="1"` before running browser tests. The same local URL applies. On a clean install, the browser dependencies must be available. The build creates the ZIPs, schema, sample documents and web assets. `npm run package:skill` also runs the build.

## Use with an agent

Download and inspect the skill ZIP. Extract the medical-bill-auditor folder to the skills directory your client supports. Remove that folder to uninstall. From the folder run `node scripts/audit.cjs --demo`. For structured inputs use `--input case.json --as-of YYYY-MM-DD`. Node 24 is the only runtime dependency for the packaged command. The command emits JSON in cents without patient aliases, source text or case IDs. Exit 2 indicates input, date or schema problems. Redact even the numbers before sharing if sensitive. Hosted assistants may transmit inputs to another service.

Try these prompts with the included examples.

- Walk through the corrected EOB example and explain why the deposit counts once.
- Compare the balance before and after an approved refund actually settles.
- Give me a provider call script for the fictional $200 statement difference.

## Scope and safeguards

Arithmetic is deterministic for a reviewed history. See [method](docs/method.md), [benchmark](docs/benchmark.md), [case schema](schemas/case.json) and [official sources](rules/sources.json). The app does not decide legal liability, diagnose care, negotiate, file claims or replace an advocate. It does not automatically link unrelated records, pull portal data or license a coding database. Use the simple benefit calculator only when its assumptions hold. For self-pay or complex coordination, seek a written reconciliation. Confirm deadlines independently. Do not delay urgent care.

Please keep patient information out of GitHub. See [security](SECURITY.md) and [contributing](CONTRIBUTING.md). Original code is MIT licensed. The build collects third-party notices in `dist/licenses.txt`.
