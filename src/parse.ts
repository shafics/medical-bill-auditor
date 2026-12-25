import { type Kind, money } from "./engine.ts";
const labels: [Kind, RegExp][] = [
  [
    "correction",
    /corrected (?:patient responsibility|patient share)|responsabilidad corregida/i,
  ],
  [
    "eob",
    /patient responsibility|your (?:responsibility|share)|you (?:may )?owe|responsabilidad del paciente|parte del paciente/i,
  ],
  ["estimate", /good faith estimate|presupuesto de buena fe/i],
  ["initial", /initial bill|factura inicial/i],
  ["bill", /amount due|balance due|total due|saldo pendiente|total a pagar/i],
  ["refund", /refund (?:issued|paid|received)|reembolso recibido/i],
  [
    "payment",
    /payment received|deposit paid|amount paid by patient|patient payment|pago recibido/i,
  ],
  ["credit", /provider credit|crédito del proveedor/i],
  ["denial", /claim denied|denial notice|denegación/i],
  ["pending", /claim pending|reclamación pendiente/i],
  ["collection", /debt collection|debt collector|cobro de deuda/i],
];
export type Page = { text: string; ocr: boolean; image?: string };
export function extract(pages: Page[], hash: string) {
  return pages.map(({ text, ocr }, idx) => {
    const lines = text
      .split(/\r?\n/)
      .map((t) => t.trim())
      .filter(Boolean);
    const all = lines.flatMap((l, i) => {
      const hits = labels.filter(([_, rx]) => rx.test(l));
      if (!hits.length) return [];
      const [kind, rx] = hits[0];
      const tail =
        l
          .split(rx)
          .at(-1)
          ?.trim()
          .replace(/^[:=]\s*/, "") || "";
      const amount = hits.length > 1 ? null : money(tail);
      return [{ kind, amount, line: i + 1, source: l.slice(0, 165) }];
    });
    const first = all.length === 1 ? all[0] : null;
    let kind: Kind = first?.kind ?? "unknown";
    if (kind === "eob" && /corrected|reprocessed|revised|corregida/i.test(text))
      kind = "correction";
    return {
      kind,
      amount: first?.amount ?? null,
      source:
        (ocr ? "OCR" : "Text") +
        " • " +
        hash.slice(0, 8) +
        (first ? " • L" + first.line + " " + first.source : ""),
      page: idx + 1,
      ocr,
    };
  });
}
