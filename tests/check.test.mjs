import { test } from "node:test";
import assert from "node:assert/strict";
import { quick, ifPaid, asCase, words, bridge, modeFor } from "../src/check.ts";
import { reconcile, schema, sample } from "../src/engine.ts";
import { extract, candidates } from "../src/parse.ts";
const date = "2026-11-11";
const dates = ["2026-09-10", "2026-09-08", "2026-09-04"];
const values = ["300", "200", "100"];
const q = quick(values, "final", true);
test("the quick check and the full ledger return the same cents", () => {
  for (const [a, s, p] of [
    values,
    ["0", "0", "0"],
    ["252.21", "1,450.78", "1,500"],
    ["1.30", "1.31", "0"],
    ["$99.01", "$3.73", "2.01"],
  ]) {
    const check = quick([a, s, p], "final", true);
    const c = asCase(check, dates, date);
    const full = reconcile(c, date);
    for (const k of Object.keys(check)) assert.equal(full[k], check[k], k);
    assert.equal(c.events.length, check.net ? 3 : 2);
  }
});
test("confirmation and valid fields required, including explicit zero", () => {
  for (const fields of [
    [],
    ["300", "200"],
    ["", "200", "100"],
    ["300", "-200", "100"],
    ["300", "200", "infinity"],
    ["300", "200", "1.005"],
  ])
    assert.equal(quick(fields, "final", true).gap, null);
  assert.equal(quick(values, "final", false).due, null);
  assert.throws(() => asCase(q, ["2026-02-30", ...dates], date));
  assert.throws(() => asCase(q, dates.slice(0, 2), date));
  assert.throws(() => asCase(q, dates, "2026-09-08"));
});
for (const m of ["missing", "pending", "denied", "cash"])
  test("no payment claim from incomplete evidence • " + m, () => {
    const r = quick(values, m, true);
    assert.equal(r.due, null);
    assert.equal(r.share, null);
    assert.equal(r.net, null);
    assert.equal(ifPaid(r, 1), null);
    assert.throws(() => asCase(r, dates, date));
    assert.equal(modeFor({ issues: [m] }), m);
    for (const es of [true, false]) assert.doesNotMatch(words(r, m, es), /\$/);
  });
test("separate additional hypothetical credit from existing credit", () => {
  assert.deepEqual(ifPaid(q, 30000), {
    due: 0,
    credit: 20000,
    addedCredit: 20000,
  });
  assert.deepEqual(ifPaid(q, 1001), { due: 8999, credit: 0, addedCredit: 0 });
  const credit = quick(["0", "200", "250"], "final", true);
  assert.deepEqual(ifPaid(credit, 123), {
    due: 0,
    credit: 5123,
    addedCredit: 123,
  });
  assert.equal(ifPaid(q, -1), null);
  assert.equal(ifPaid(q, 2.5), null);
  assert.match(words(credit, "final", false), /possible \$50\.00 credit/);
  assert.equal(credit.credit, 5000);
});
test("existing difference and later correction are distinct", () => {
  const c = sample(0, 4);
  const b = bridge(c, reconcile(c, date), date);
  assert.equal(b.priorDue, 20000);
  assert.deepEqual(b.values, {
    initial: 10000,
    decision: 10000,
    payments: 0,
    credits: 0,
    refunds: 0,
    separate: 0,
  });
  const late = asCase(q, ["2026-09-01", ...dates.slice(1)], date);
  assert.equal(bridge(late, reconcile(late, date), date), null);
  assert.equal(
    bridge(c, reconcile({ ...c, complete: false }, date), date),
    null,
  );
});
test("every reconstructable snapshot reconciles exactly, including overpayments", () => {
  for (let n = 2; n <= 8; n++) {
    const c = sample(0, n),
      r = reconcile(c, date),
      b = bridge(c, r, date);
    assert.equal(
      Object.values(b.values).reduce((a, x) => a + x, 0),
      r.gap,
    );
    if (n === 7) assert.equal(b.values.separate, -5000);
    if (n === 8) assert.equal(b.values.refunds, -5000);
  }
});
test("follow-up backup remains compatible and a promise leaves the balance alone", () => {
  const c = sample(0, 4),
    read = (c) => schema.parse({ version: 1, cases: [c] }).cases[0];
  const logged = read({ ...c, follow: "2027-01-01", outcome: "refund" });
  assert.deepEqual(reconcile(read(c), date), reconcile(logged, date));
  assert.throws(() => read({ ...logged, follow: "2027-02-30" }));
  assert.throws(() => read({ ...logged, outcome: "charged" }));
});
test("multiple source amounts never silently select a winner", () => {
  const text = "Balance due: $200\nPayment received: $100\nAmount due: -$30";
  assert.equal(extract([{ text, ocr: true }], "xx")[0].amount, null);
  assert.deepEqual(
    candidates(text).map((x) => [x.line, x.amount]),
    [
      [1, 20000],
      [2, 10000],
      [3, null],
    ],
  );
  assert.equal(candidates("REVISED\nYour share: $100")[0].kind, "correction");
});
