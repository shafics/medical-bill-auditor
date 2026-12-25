# Medical Bill Auditor v1.0.0

[Open the app](https://depthfirst.dev/skills/medical-bills) · [Try a fictional case](https://depthfirst.dev/skills/medical-bills#example)

This release reconciles reviewed medical bills, EOB corrections, payments and refunds on your device. It includes English and Spanish controls, local PDF and image reading, an editable request, exports, an encrypted backup and a Node 24 command-line skill.

- **medical-bill-auditor.zip** contains the installable skill and bundled local command.
- **medical-bill-auditor-offline.zip** contains the static web app. Extract and run `node scripts/serve.mjs`, then open http://127.0.0.1:4307/skills/medical-bills.
- **examples.zip** contains synthetic practice files.
- **benchmark.md** and **SHA256SUMS.txt** document the checks and release assets.

Verify each extracted field. Complex plans, multiple payer allocations and unclear claims need human review. No patient records were used for testing.
