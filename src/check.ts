import {
  blank,
  entry,
  type Case,
  type Result,
  reconcile,
  usd,
  today,
  money,
  balanceParts,
} from "./engine.ts";

export type Mode = "final" | "missing" | "pending" | "denied" | "cash";
export type Short = {
  asked: number | null;
  share: number | null;
  net: number | null;
  due: number | null;
  credit: number | null;
  gap: number | null;
};
export function quick(fields: string[], mode: Mode, confirmed: boolean): Short {
  const [asked = null, s = null, p = null] = fields.map(money);
  const share = mode === "final" ? s : null;
  const okay = confirmed && asked !== null && share !== null && p !== null;
  const parts = okay ? balanceParts(share!, 0, p!, 0) : null;
  return {
    asked,
    share,
    net: okay ? p : null,
    due: parts?.due ?? null,
    credit: parts?.credit ?? null,
    gap: parts ? asked! - parts.due : null,
  };
}
export function asCase(q: Short, dates: string[], asOf = today()): Case {
  if (q.due === null || q.share === null || q.net === null || q.asked === null)
    throw Error();
  const c = blank();
  const kinds = ["bill", "eob", "payment"] as const;
  const values = [q.asked, q.share, q.net];
  const events = kinds.slice(0, q.net === 0 ? 2 : 3).map((kind, i) => {
    if (!dates[i] || dates[i] > asOf) throw Error();
    return entry.parse({
      kind,
      amount: values[i],
      on: dates[i],
      id: crypto.randomUUID(),
      source: "Quick check • Manual",
    });
  });
  return { ...c, complete: true, events };
}
export function ifPaid(r: Short, extra: number) {
  if (
    r.due === null ||
    r.credit === null ||
    !Number.isSafeInteger(extra) ||
    extra < 0
  )
    return null;
  const after = r.due - r.credit - extra;
  return {
    due: Math.max(0, after),
    credit: Math.max(0, -after),
    addedCredit: Math.max(extra - r.due, 0),
  };
}
export function bridge(c: Case, r: Result, asOf = today()) {
  const bill = c.events.find((e) => e.id === r.statement);
  if (
    !bill ||
    bill.on > asOf ||
    r.gap === null ||
    r.due === null ||
    r.share === null ||
    r.net === null ||
    r.asked === null
  )
    return null;
  const prior = reconcile(c, bill.on);
  if (
    prior.due === null ||
    prior.net === null ||
    prior.share === null ||
    prior.credit === null ||
    r.credit === null
  )
    return null;
  // Reconcile both snapshots as signed amounts, then clip at zero for the displayed due amount.
  const values = {
    initial: r.asked - prior.due,
    decision: prior.share - r.share,
    payments: r.paid - prior.paid,
    credits: r.credits - prior.credits,
    refunds: prior.refunds - r.refunds,
    separate: prior.credit - r.credit,
  };
  const total = Object.values(values).reduce((a, b) => a + b, 0);
  if (total !== r.gap) return null;
  return { day: bill.on, priorDue: prior.due, values };
}
export function words(r: Short, mode: Mode, es: boolean) {
  const t = (a: string, b: string) => (es ? b : a);
  if (mode === "pending")
    return t(
      "My claim is still processing. Which payer is reviewing it, what is missing, and when can I expect the final patient amount?",
      "Mi reclamación sigue en trámite. ¿Qué seguro la revisa, qué falta y cuándo conoceré mi parte final?",
    );
  if (mode === "denied")
    return t(
      "Please explain the denial in writing. What can be corrected, what is the appeal deadline and which documents do you need?",
      "Solicito el motivo de la denegación por escrito. ¿Qué se puede corregir, cuál es el plazo de apelación y qué documentos necesitan?",
    );
  if (mode === "cash")
    return t(
      "May I have an itemized bill, a copy of any written estimate, and your financial assistance policy with its application deadline?",
      "¿Pueden facilitarme una factura desglosada, el presupuesto escrito y la política de ayuda económica con su fecha límite?",
    );
  if (mode === "missing")
    return t(
      "I have a bill but no explanation of benefits. Was the claim received? Please send the latest decision showing my share.",
      "Tengo una factura sin explicación de beneficios. ¿Recibieron la reclamación? Envíenme la decisión más reciente con mi parte.",
    );
  if (r.due === null || r.net === null || r.share === null)
    return t(
      "Could we review an itemized statement, the latest insurance decision and a list of posted payments for this account?",
      "¿Podemos revisar la factura detallada, la última decisión del seguro y los pagos registrados en esta cuenta?",
    );
  const a =
    r.asked === null
      ? ""
      : t("My statement requests ", "Mi factura solicita ") +
        usd(r.asked) +
        ". ";
  const n = usd(r.net),
    s = usd(r.share),
    d = usd(r.due);
  const b = t(
    "The final EOB assigns me " + s + " and I have paid " + n + " net. ",
    "La EOB final me asigna " + s + " y he pagado " + n + " netos. ",
  );
  const x = r as Partial<Result>;
  const credits = x.credits
    ? t(
        "I also show " + usd(x.credits) + " in separate credits. ",
        "También figuran " + usd(x.credits) + " de créditos adicionales. ",
      )
    : "";
  const ask = r.credit
    ? t(
        "I calculate a possible " +
          usd(r.credit) +
          " credit. Can you confirm the ledger and any refund amount, method and date?",
        "Calculo un posible crédito de " +
          usd(r.credit) +
          ". ¿Pueden confirmar el registro y el importe, método y fecha de cualquier reembolso?",
      )
    : t(
        "I calculate " +
          d +
          " remaining. Could you check the payment allocations and send a current itemized balance?",
        "Calculo que quedan " +
          d +
          ". ¿Pueden verificar los pagos y enviarme el saldo actualizado y detallado?",
      );
  return a + b + credits + ask;
}
export function modeFor(r: Result): Mode {
  return r.issues.includes("denied")
    ? "denied"
    : r.issues.includes("pending")
      ? "pending"
      : r.issues.includes("cash")
        ? "cash"
        : r.issues.includes("missing")
          ? "missing"
          : "final";
}
