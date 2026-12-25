import { z } from "zod";
export const kinds = [
  "bill",
  "eob",
  "correction",
  "payment",
  "refund",
  "credit",
  "promise",
  "reversal",
  "pending",
  "denial",
  "void",
  "estimate",
  "initial",
  "detail",
  "collection",
  "unknown",
] as const;
export const plans = [
  "unknown",
  "private",
  "employer",
  "original",
  "advantage",
  "medicaid",
  "cash",
] as const;
const date = z.iso.date(),
  code = z.string().regex(/^[a-zA-Z0-9_-]{1,70}$/),
  short = z.string().trim().max(80);
const cents = z.number().int().min(0).max(99999999999).nullable();
export const entry = z.strictObject({
  id: code,
  kind: z.enum(kinds),
  on: date,
  amount: cents,
  replaces: code.or(z.literal("")).default(""),
  source: z.string().max(250).default("Manual"),
  page: z.number().int().min(1).max(60).default(1),
  duplicateChecked: z.boolean().default(false),
  ref: short.default(""),
  allowed: cents.default(null),
  planPaid: cents.default(null),
  deductible: cents.default(null),
  coinsurance: cents.default(null),
  copay: cents.default(null),
  billed: cents.default(null),
  adjustment: cents.default(null),
});
export const encounter = z.strictObject({
  id: code,
  alias: short,
  provider: short,
  account: short.default(""),
  service: date.or(z.literal("")).default(""),
  complete: z.boolean(),
  plan: z.enum(plans),
  policy: short.default(""),
  state: short.default(""),
  setting: z
    .enum(["unknown", "hospital", "emergency", "air", "ground", "office"])
    .default("unknown"),
  network: z.enum(["unknown", "in", "out"]).default("unknown"),
  due: date.or(z.literal("")).default(""),
  received: date.or(z.literal("")).default(""),
  question: short.default(""),
  sameProvider: z.boolean().default(false),
  events: z.array(entry).max(200),
  log: z.string().max(2500).default(""),
  closed: z.boolean().default(false),
  follow: date.or(z.literal("")).optional(),
  outcome: z
    .enum(["pending", "sent", "reviewing", "refund", "fixed", "denied", "aid"])
    .optional(),
});
export const schema = z
  .strictObject({
    version: z.literal(1),
    cases: z.array(encounter).min(1).max(40),
  })
  .superRefine(({ cases }, ctx) => {
    const ids = new Set<string>();
    for (const c of cases)
      for (const { id } of [c, ...c.events]) {
        if (ids.has(id))
          ctx.addIssue({ code: "custom", message: "Repeated record ID" });
        ids.add(id);
      }
  });
export type Case = z.infer<typeof encounter>;
export type FileData = z.infer<typeof schema>;
export type Item = z.infer<typeof entry>;
export type Kind = Item["kind"];
export type Plan = Case["plan"];
export function money(raw: string): number | null {
  const s = raw.trim().replace(/^\$\s*/, "");
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(s)) return null;
  const [a, b = ""] = s.replaceAll(",", "").split(".");
  const n = Number(a) * 100 + Number(b.padEnd(2, "0"));
  return n <= 99999999999 ? n : null;
}
export const usd = (n: number | null | undefined) =>
  n == null
    ? "—"
    : new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(n / 100);
export const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
export function blank(): Case {
  return encounter.parse({
    id: crypto.randomUUID(),
    alias: "",
    provider: "",
    plan: "unknown",
    complete: false,
    events: [],
  });
}
const issues = {
  missing: [
    "Add a final EOB for this claim. Ask your plan for the patient share.",
    "Añade la explicación de beneficios (EOB) final. Pide a tu plan la parte que te corresponde.",
  ],
  incomplete: [
    "Confirm the account, the final payer and the full payment history, including zero payments.",
    "Confirma la cuenta, el último seguro y todos los pagos, incluso si son cero.",
  ],
  conflict: [
    "The claim history conflicts. Check replacement links, final amounts and dates.",
    "Hay datos incompatibles. Revisa sustituciones, importes y fechas.",
  ],
  duplicate: [
    "Possible repeated transaction. Verify each copy against the provider ledger.",
    "Posible transacción duplicada. Verifica cada copia con el registro del proveedor.",
  ],
  pending: [
    "A claim is pending or void. Get a current decision from all payers.",
    "Reclamación pendiente o anulada. Pide la decisión actual a todos los seguros.",
  ],
  denied: [
    "Check the denial notice and appeal deadline with the plan today. A denial alone cannot establish what you owe.",
    "Revisa hoy la denegación y el plazo de apelación. Una denegación por sí sola no determina tu deuda.",
  ],
  math: [
    "The EOB totals do not reconcile. Confirm the breakdown with your insurer.",
    "Los totales no coinciden. Confirma el desglose con tu seguro.",
  ],
  allocation: [
    "Unverified adjustment or excess refund. Request a posting ledger.",
    "Ajuste sin verificar o reembolso excesivo. Pide el registro de la cuenta.",
  ],
  unknown: [
    "Review the unidentified document or missing value.",
    "Revisa el documento sin identificar o el importe faltante.",
  ],
  cash: [
    "Use the written estimate and itemized initial bill to check self-pay charges. An estimate alone cannot establish your balance.",
    "Compara el presupuesto escrito y la factura inicial. El presupuesto por sí solo no determina el saldo.",
  ],
  snapshot: [
    "Conflicting statements have the same date. Confirm which is current.",
    "Hay facturas diferentes con la misma fecha. Confirma cuál está vigente.",
  ],
};
export type Issue = keyof typeof issues;
export const explain = (key: Issue, es = false) => issues[key][es ? 1 : 0];
export function screen(c: Case, asOf: string) {
  date.parse(asOf);
  const events = c.events.filter((e) => e.on <= asOf);
  const estimates = events.filter((e) => e.kind === "estimate"),
    initials = events.filter((e) => e.kind === "initial");
  if (
    c.plan !== "cash" ||
    !c.sameProvider ||
    !c.service ||
    c.service < "2022-01-01" ||
    estimates.length !== 1 ||
    initials.length !== 1
  )
    return null;
  const a = initials[0],
    b = estimates[0];
  if (
    a.amount === null ||
    b.amount === null ||
    b.on > c.service ||
    a.on < c.service
  )
    return null;
  const days = (Date.parse(asOf) - Date.parse(a.on)) / 86400000;
  const difference = a.amount - b.amount;
  return {
    difference,
    days,
    stale: asOf > "2027-03-24",
    candidate: asOf <= "2027-03-24" && days <= 120 && difference >= 40000,
  };
}
export function balanceParts(
  share: number,
  credits: number,
  paid: number,
  refunds: number,
) {
  const net = paid - refunds,
    signed = share - credits - net;
  return { net, due: Math.max(0, signed), credit: Math.max(0, -signed) };
}
export function reconcile(c: Case, asOf = today()) {
  date.parse(asOf);
  const active = c.events
    .filter((e) => e.on <= asOf)
    .sort((a, b) => a.on.localeCompare(b.on) || a.id.localeCompare(b.id));
  const problems = new Set<Issue>();
  const byId = new Map(active.map((e) => [e.id, e]));
  const retired = new Set<string>();
  const bills = active.filter((e) => e.kind === "bill" || e.kind === "initial");
  const last = bills.at(-1);
  const statements = bills.filter((e) => e.on === last?.on);
  const ambiguous = statements.some((e) => e.amount !== last?.amount);
  if (ambiguous) problems.add("snapshot");
  const asked = ambiguous ? null : (last?.amount ?? null);
  const seen = new Map<string, Item>();
  if (active.some((e) => e.kind === "collection") && !c.complete)
    problems.add("incomplete");
  const claims = ["eob", "correction", "pending", "void", "denial"];
  for (const e of active) {
    if (
      e.kind === "unknown" ||
      (e.amount === null &&
        !["denial", "void", "pending", "collection", "detail"].includes(e.kind))
    )
      problems.add("unknown");
    if (e.kind === "correction" && !e.replaces) problems.add("conflict");
    if (e.replaces) {
      const original = byId.get(e.replaces);
      if (
        !original ||
        !claims.includes(original.kind) ||
        !["correction", "void", "denial", "pending"].includes(e.kind) ||
        original.on > e.on ||
        retired.has(e.replaces)
      )
        problems.add("conflict");
      retired.add(e.replaces);
      let cursor: Item | undefined = e;
      const trail = new Set<string>();
      while (cursor) {
        if (trail.has(cursor.id)) {
          problems.add("conflict");
          break;
        }
        trail.add(cursor.id);
        cursor = byId.get(cursor.replaces);
      }
    }
    if (["payment", "credit", "reversal", "refund"].includes(e.kind)) {
      const key = e.kind + "|" + e.on + "|" + e.amount;
      if (
        seen.has(key) &&
        (!seen.get(key)?.duplicateChecked || !e.duplicateChecked)
      )
        problems.add("duplicate");
      if (e.ref) {
        const ref = e.kind + "#" + e.ref.toLowerCase();
        if (seen.has(ref)) problems.add("duplicate");
        seen.set(ref, e);
      }
      seen.set(key, e);
    }
  }
  const final = active.filter(
    (e) => claims.includes(e.kind) && !retired.has(e.id),
  );
  if (final.some((e) => e.kind === "denial")) problems.add("denied");
  if (final.some((e) => e.kind === "pending" || e.kind === "void"))
    problems.add("pending");
  if (final.length > 1) problems.add("conflict");
  const eob =
    final.length === 1 && ["eob", "correction"].includes(final[0].kind)
      ? final[0]
      : null;
  if (c.plan === "cash") problems.add("cash");
  else if (!final.length) problems.add("missing");
  if (!c.complete) problems.add("incomplete");
  const share = eob?.amount ?? null;
  if (eob && share !== null) {
    const {
      allowed,
      planPaid,
      billed,
      adjustment,
      deductible,
      coinsurance,
      copay,
    } = eob;
    if (
      (allowed !== null && planPaid !== null && allowed !== planPaid + share) ||
      (billed !== null &&
        allowed !== null &&
        adjustment !== null &&
        billed !== allowed + adjustment) ||
      (deductible !== null &&
        coinsurance !== null &&
        copay !== null &&
        share !== deductible + coinsurance + copay)
    )
      problems.add("math");
  }
  const sum = (kind: Kind) =>
    active.reduce((s, e) => (e.kind === kind ? s + (e.amount ?? 0) : s), 0);
  const gross = sum("payment"),
    paid = gross - sum("reversal"),
    refunds = sum("refund"),
    credits = sum("credit");
  if (paid < refunds || (share !== null && share < credits))
    problems.add("allocation");
  const resolved = !problems.size && share !== null;
  const { net, due, credit } = resolved
    ? balanceParts(share!, credits, paid, refunds)
    : { net: null, due: null, credit: null };
  const old =
    !!last &&
    active.some(
      (e) =>
        e.on > last.on &&
        [
          "eob",
          "correction",
          "payment",
          "refund",
          "credit",
          "reversal",
        ].includes(e.kind),
    );
  const gap = asked === null || due === null ? null : asked - due;
  return {
    asked,
    share,
    gross,
    paid,
    refunds,
    credits,
    net,
    due,
    credit,
    gap,
    old,
    atCutoff: old ? null : gap,
    activeEob: eob?.id ?? null,
    statement: last?.id ?? null,
    retired: [...retired].sort(),
    issues: [...problems].sort(),
    estimate: screen(c, asOf),
    collections: active.some((e) => e.kind === "collection"),
    future: c.events.length - active.length,
  };
}
export type Result = ReturnType<typeof reconcile>;
export function audit(input: unknown, asOf = today()) {
  const { cases } = schema.parse(input);
  return cases.map((c) => ({ id: c.id, ...reconcile(c, asOf) }));
}
export function fee(
  savings: number,
  pct: number,
  min: number,
  cap: number,
  deposit: number,
  membership: number,
) {
  const cost = Math.min(
    cap,
    Math.max(min, Math.round((savings * pct) / 10000)),
  );
  return {
    cost,
    owed: Math.max(0, cost - deposit),
    net: savings - cost - membership,
    unused: Math.max(0, deposit - cost),
  };
}
export function sample(i = 0, step = 8): Case {
  const events: Item[] = [];
  function add(
    kind: Kind,
    amount: number | null,
    on: string,
    source: string,
    details: Partial<Item> = {},
  ) {
    events.push(
      entry.parse({
        id: "S" + i + "-" + (events.length + 1),
        on: "2026-" + on,
        kind,
        amount,
        source,
        ...details,
      }),
    );
  }
  if (i === 0) {
    add("bill", 30000, "09-10", "Statement • Balance due $300");
    add("eob", 30000, "09-08", "EOB 1 • Patient responsibility $300", {
      allowed: 120000,
      billed: 240000,
      adjustment: 120000,
      planPaid: 90000,
      deductible: 20000,
      coinsurance: 10000,
      copay: 0,
    });
    add("payment", 10000, "09-04", "Receipt 1 • Deposit paid $100");
    add("correction", 20000, "09-12", "EOB 2 • Patient responsibility $200", {
      replaces: "S0-2",
      billed: 240000,
      allowed: 120000,
      adjustment: 120000,
      planPaid: 100000,
      deductible: 20000,
      coinsurance: 0,
      copay: 0,
    });
    add("bill", 10000, "09-15", "New statement • Balance due $100");
    add("payment", 15000, "09-18", "Receipt 2 • Paid $150");
    add("promise", 5000, "09-19", "Refund approval • $50");
    add("refund", 5000, "09-24", "Refund receipt • Returned $50");
  } else if (i === 1 || i === 5) {
    const v = i === 1 ? 8800 : 4400;
    add("bill", v, "09-12", "Statement");
    add("eob", v, "09-09", "Final EOB");
    if (i === 1) {
      add("detail", 4400, "09-04", "Therapy • 9 AM");
      add("detail", 4400, "09-04", "Therapy • 3 PM");
    }
  } else if (i === 2) {
    add("bill", 88000, "09-10", "Statement");
    add("denial", null, "09-09", "Denial letter");
    add("unknown", null, "09-11", "Unreadable page");
  } else if (i === 3) {
    add("estimate", 52000, "09-02", "Good faith estimate");
    add("initial", 98000, "09-10", "Initial bill");
  } else {
    add("bill", 6500, "09-10", "Statement");
    add("pending", null, "09-11", "Secondary plan");
  }
  return encounter.parse({
    id: "case" + i,
    alias: i === 4 ? "B" : "A",
    provider: [
      "Cedar Clinic",
      "Day Clinic",
      "Unknown",
      "River Center",
      "Little Oak",
      "Professional group",
    ][i],
    service: "2026-09-04",
    complete: ![2, 4].includes(i),
    plan: i === 3 ? "cash" : "private",
    sameProvider: i === 3,
    due: i === 4 ? "2026-10-17" : "",
    events: events.slice(0, step),
  });
}
