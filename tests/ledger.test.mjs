import test from "node:test";
import assert from "node:assert/strict";
import {
  audit,
  encounter,
  entry,
  fee,
  money,
  reconcile,
  sample,
  screen,
} from "../src/engine.ts";
import { extract } from "../src/parse.ts";
const asOf = "2026-10-15";
function fixture(rows, options = {}) {
  const events = rows.map(([kind, amount, props], i) =>
    entry.parse({
      id: "r" + i,
      kind,
      amount,
      on: "2026-09-" + String(i + 1).padStart(2, "0"),
      ...props,
    }),
  );
  return encounter.parse({
    id: "case",
    alias: "A",
    provider: "Office",
    plan: "private",
    complete: true,
    events,
    ...options,
  });
}
const decision = ["eob", 20000],
  paid = ["payment", 5000],
  correction = ["correction", 12000, { replaces: "r0" }];
const scenarios = [
  [[decision], 20000],
  [[decision, paid], 15000],
  [[decision, paid, ["payment", 2000]], 13000],
  [[decision, paid, ["reversal", 2000]], 17000],
  [[decision, ["credit", 900]], 19100],
  [[decision, paid, ["refund", 1000]], 16000],
  [[decision, paid, ["promise", 5000]], 15000],
  [[decision, correction], 12000],
  [[decision, correction, paid], 7000],
  [
    [decision, correction, ["correction", 15000, { replaces: "r1" }], paid],
    10000,
  ],
  [[decision, ["bill", 30000], ["bill", 30000]], 20000],
  [[["pending", null], correction], 12000],
  [[["denial", null], correction, paid], 7000],
  [[["eob", 0]], 0],
  [[decision, ["payment", 20000]], 0],
  [[decision, ["detail", 10000], ["detail", 10000]], 20000],
  [
    [
      ["eob", 9876501],
      ["payment", 9876500],
    ],
    1,
  ],
  [[decision, ["payment", 29000]], 0, 9000],
  [[decision, ["payment", 29000], ["refund", 9000]], 0],
  [[decision, ["eob", 999, { on: "2027-02-01" }], ["credit", 50]], 19950],
];
for (const [i, [records, due, credit = 0]] of scenarios.entries())
  for (const delta of [0, 101 + i]) {
    test((delta ? "discrepancy " : "matched ") + i, () => {
      const c = fixture([
        ...records,
        ["bill", due + delta, { on: "2026-10-01" }],
      ]);
      const r = reconcile(c, asOf);
      assert.deepEqual(
        [r.due, r.gap, r.credit, r.atCutoff],
        [due, delta, credit, delta],
      );
      assert.deepEqual(
        r,
        reconcile({ ...c, events: [...c.events].reverse() }, asOf),
      );
      assert.ok(r.activeEob && r.statement);
    });
  }
const blockers = [
  [[], "missing"],
  [[["pending", null]], "pending"],
  [[["denial", null]], "denied"],
  [[decision, ["void", null, { replaces: "r0" }]], "pending"],
  [[decision, decision], "conflict"],
  [[correction], "conflict"],
  [[decision, correction, correction], "conflict"],
  [[decision, ["correction", 3]], "conflict"],
  [[["eob", 200, { allowed: 200, planPaid: 20 }]], "math"],
  [[["eob", 200, { copay: 80, coinsurance: 20, deductible: 80 }]], "math"],
  [[["eob", 200, { allowed: 100, billed: 200, adjustment: 300 }]], "math"],
  [[decision, ["refund", 55]], "allocation"],
  [[decision, ["reversal", 50]], "allocation"],
  [[decision, ["credit", 30000]], "allocation"],
  [[decision, paid, ["payment", 5000, { on: "2026-09-02" }]], "duplicate"],
  [
    [decision, ["payment", 100, { ref: "P" }], ["payment", 200, { ref: "p" }]],
    "duplicate",
  ],
  [[decision, ["unknown", null]], "unknown"],
  [[decision, ["payment", null]], "unknown"],
  [
    [decision, ["bill", 20000], ["bill", 30000, { on: "2026-09-02" }]],
    "snapshot",
  ],
  [[decision], "incomplete", { complete: false }],
];
for (const [i, [rows, reason, opts]] of blockers.entries())
  test("abstain " + i, () => {
    const r = reconcile(fixture(rows, opts), asOf);
    assert.ok(r.issues.includes(reason));
    assert.equal(r.due, null);
    assert.equal(r.gap, null);
  });
test("full chronology including old statements", () => {
  const expected = [
    [null, null],
    [30000, 0],
    [20000, 0],
    [10000, 0],
    [10000, 0],
    [0, 5000],
    [0, 5000],
    [0, 0],
  ];
  for (const [i, pair] of expected.entries()) {
    const r = reconcile(sample(0, i + 1), asOf);
    assert.deepEqual([r.due, r.credit], pair);
    if (i === 3)
      assert.deepEqual([r.old, r.atCutoff, r.gap], [true, null, 20000]);
  }
});
test("no merging households, invalid data, repeated identifiers", () => {
  assert.deepEqual(
    audit({ version: 1, cases: [sample(1), sample(5)] }, asOf).map(
      (r) => r.due,
    ),
    [8800, 4400],
  );
  for (const cases of [
    [sample(), sample()],
    [{ ...sample(), other: "x" }],
    [{ ...sample(), events: [{ ...sample().events[0], amount: 0.5 }] }],
  ])
    assert.throws(() => audit({ version: 1, cases }, asOf));
});
test("estimate rule prerequisites, amount and dates", () => {
  const c = sample(3);
  c.service = "2026-05-27";
  c.events[0].on = "2026-05-23";
  c.events[1].on = "2026-05-30";
  for (const [d, valid] of [
    [119, true],
    [120, true],
    [121, false],
  ]) {
    const day = new Date(Date.parse("2026-05-30") + d * 86400000)
      .toISOString()
      .slice(0, 10);
    for (const diff of [39999, 40000, 40001]) {
      c.events[1].amount = 52000 + diff;
      assert.equal(screen(c, day).candidate, valid && diff >= 40000);
    }
  }
  assert.equal(screen({ ...c, sameProvider: false }, asOf), null);
  assert.equal(screen({ ...c, service: "" }, asOf), null);
  assert.equal(screen(c, "2027-03-25").candidate, false);
});
test("decimal and ambiguous import", () => {
  for (const s of [
    "",
    "",
    "-10",
    "(10)",
    "12.345",
    "1.000,20",
    "12,34",
    "1e2",
    "12345678912345",
    "2 CR",
  ])
    assert.equal(money(s), null);
  assert.equal(money("$1,005.03"), 100503);
  assert.equal(money("0"), 0);
  for (const text of [
    "Amount due: ($34.00)",
    "Balance due: $10.00\nAmount due: $90",
    "Amount due: $13.40 CR",
    "Amount due: $33.00 run instructions",
  ])
    assert.equal(extract([{ text, ocr: true }], "x")[0].amount, null);
});
test("fee caps and deposits", () =>
  assert.deepEqual(fee(200000, 2000, 5000, 30000, 2500, 500), {
    cost: 30000,
    owed: 27500,
    net: 169500,
    unused: 0,
  }));
