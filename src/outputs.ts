import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import {
  type Case,
  type Result,
  type FileData,
  usd,
  schema,
  explain,
} from "./engine.ts";
import sources from "../rules/sources.json";
export function routes(c: Case) {
  const ids = ["eob", "bill", "errors", "aid", "advocate", "prices"];
  if (c.plan === "cash") ids.push("estimate");
  if (c.plan === "original") ids.push("original");
  if (c.plan === "private") ids.push("appeal");
  if (c.plan === "employer") ids.push("employer");
  if (c.plan === "medicaid" && c.policy.toUpperCase() === "FL")
    ids.push("medicaid", "hearing");
  if (c.plan === "private" && c.policy.toUpperCase() === "FL") ids.push("fl");
  if (c.setting === "ground") ids.push("ground");
  else if (
    ["air", "emergency", "hospital"].includes(c.setting) ||
    c.network === "out"
  )
    ids.push("surprise");
  if (c.events.some((e) => e.kind === "collection"))
    ids.push("collection", "dispute");
  return sources.filter((s) => ids.includes(s.id));
}
export const topics = [
  ["Reconcile balance", "Aclarar el saldo"],
  ["Itemized bill", "Factura detallada"],
  ["Payment posting", "Registro de pagos"],
  ["Repeated charge", "Cargo repetido"],
  ["Appeal a denial", "Apelar denegación"],
  ["Assistance", "Ayuda financiera"],
  ["Negotiate terms", "Negociar condiciones"],
  ["Refund follow-up", "Seguimiento de reembolso"],
  ["Verify a collection", "Verificar un cobro"],
  ["Plan review", "Revisión del plan"],
  ["Follow up", "Seguimiento"],
];
export function recommended(r: Result) {
  return r.collections
    ? 8
    : r.issues.includes("denied")
      ? 4
      : r.credit
        ? 7
        : r.issues.includes("missing") || r.issues.includes("pending")
          ? 9
          : r.issues.length
            ? 1
            : 0;
}
export function draft(r: Result, i: number, es: boolean) {
  const s = es ? 1 : 0;
  const dest = [4, 9].includes(i)
    ? ["Plan administrator", "Administrador del plan"]
    : i === 8
      ? ["Collection agency", "Agencia de cobro"]
      : ["Provider billing office", "Facturación del proveedor"];
  const amount =
    r.due !== null && r.share !== null && r.asked !== null
      ? [
          `The statement requests ${usd(r.asked)}. The active EOB assigns me ${usd(r.share)}. My records show ${usd(r.net)} net paid and ${usd(r.credits)} in separate credits, leaving an estimated ${usd(r.due)} due.`,
          `La factura solicita ${usd(r.asked)}. La EOB vigente me asigna ${usd(r.share)}. Mis pagos netos son ${usd(r.net)} y los créditos separados suman ${usd(r.credits)}. Estimo que quedan ${usd(r.due)}.`,
        ][s]
      : "";
  const ask = [
    [
      "Please reconcile the latest insurer decision and receipts and send a dated ledger with the current balance.",
      "Por favor, concilien la decisión más reciente y los recibos. Solicito el registro actualizado.",
    ],
    [
      "Please send all itemized services, dates, units, adjustments and the payment ledger.",
      "Solicito los servicios desglosados, fechas, unidades, ajustes y registro de pagos.",
    ],
    [
      "Please confirm where each payment was posted and correct any missing payment.",
      "Confirmen dónde se aplicó cada pago y corrijan cualquier omisión.",
    ],
    [
      "Could you verify whether the repeated lines represent distinct services and explain the units and times?",
      "¿Corresponden los cargos repetidos a servicios distintos? Confirmen unidades y horas.",
    ],
    [
      "I request review of [decision and date] because [documented reason]. Please send the supporting plan language and confirm the appeal channel and deadline.",
      "Solicito revisar [decisión y fecha] por [motivo documentado]. Confirmen la cláusula, el canal y el plazo de apelación.",
    ],
    [
      "Please provide the assistance policy, covered providers, application and deadlines.",
      "Solicito la política de asistencia, proveedores cubiertos, solicitud y plazos.",
    ],
    [
      "Could you offer a discount or interest-free plan? Please confirm the total and all fees in writing.",
      "¿Ofrecen descuento o plazos sin interés? Confirmen el total y los cargos por escrito.",
    ],
    [
      `Please check for ${r.credit ? "a possible " + usd(r.credit) : "any"} credit and confirm refund status, amount and date.`,
      `Por favor verifiquen si existe un crédito ${r.credit ? "de " + usd(r.credit) : ""} y confirmen importe y fecha del reembolso.`,
    ],
    [
      "Please identify the original creditor and provide an itemized validation of the amount claimed and the dispute instructions.",
      "Solicito el acreedor original, validación detallada del importe e instrucciones de disputa.",
    ],
    [
      "Please send the latest EOB, claim status, patient share and reasons for any adjustments.",
      "Solicito la EOB vigente, el estado, mi responsabilidad y el motivo de cada ajuste.",
    ],
    [
      "Following up on [reference and date]. Please confirm the next step, owner and expected response date.",
      "Seguimiento de [referencia y fecha]. Confirmen el próximo paso, responsable y fecha de respuesta.",
    ],
  ][i][s];
  return [
    dest[s] + " • " + topics[i][s],
    es
      ? "Referencia [completar de forma privada]"
      : "Reference [complete privately]",
    ...([0, 2, 7].includes(i) ? [amount] : []),
    ask,
    es
      ? "Gracias. Agradezco su respuesta por escrito."
      : "Thank you. Please respond in writing.",
  ]
    .filter(Boolean)
    .join("\n\n");
}
export function summary(r: Result, es: boolean) {
  const l = (a: string, b: string) => (es ? b : a);
  return [
    [l("Statement", "Factura"), r.asked],
    [l("Patient share", "Parte del paciente"), r.share],
    [l("Net paid", "Pagado neto"), r.net],
    [l("Credits", "Créditos"), r.credits],
    [l("Estimated due", "Saldo estimado"), r.due],
    [l("Possible credit", "Posible crédito"), r.credit],
    [l("Statement less estimated due", "Factura menos saldo estimado"), r.gap],
  ]
    .map(([a, b]) => a + "    " + usd(b as number | null))
    .concat(
      r.old
        ? [
            l(
              "Statement predates newer records.",
              "La factura es anterior a otros datos.",
            ),
          ]
        : [],
      r.issues.map((k) => explain(k, es)),
      [
        l(
          "For review only. Confirm with the provider.",
          "Solo para revisión. Confirma con el proveedor.",
        ),
      ],
    )
    .join("\n");
}
export function csv(c: Case) {
  return [
    ["record", "date", "type", "amount_cents", "page", "supersedes"],
    ...c.events.map((e, i) => [
      i + 1,
      e.on,
      e.kind,
      e.amount ?? "",
      e.page,
      e.replaces ? c.events.findIndex((t) => t.id === e.replaces) + 1 : "",
    ]),
  ]
    .map((row) =>
      row
        .map(
          (x) =>
            '"' +
            String(x)
              .replace(/^[=+\-@\t\r]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
}
export async function pdfBytes(title: string, body: string) {
  const doc = await PDFDocument.create(),
    font = await doc.embedFont(StandardFonts.Helvetica);
  const clean = (s: string) => s.replace(/[^\x20-\x7E\u00a0-\u00ff•—–’]/g, "?");
  let page = doc.addPage([612, 792]),
    y = 746;
  const draw = (line: string, size = 12) => {
    if (y < 52) {
      page = doc.addPage([612, 792]);
      y = 746;
    }
    page.drawText(line, { x: 44, y, font, size, color: rgb(0.05, 0.21, 0.25) });
    y -= size + 7;
  };
  draw("DEPTHFIRST    /    MEDICAL BILL AUDITOR     •     1.1.0", 10);
  y -= 12;
  draw(clean(title), 21);
  y -= 12;
  for (const part of cleanLines(body)) {
    let row = "";
    for (const char of clean(part)) {
      if (font.widthOfTextAtSize(row + char, 12) > 520) {
        const j = row.lastIndexOf(" ");
        draw(j > 0 ? row.slice(0, j) : row);
        row = j > 0 ? row.slice(j + 1) : "";
      }
      row += char;
    }
    draw(row);
  }
  return (await doc.save()).slice().buffer as ArrayBuffer;
}
function cleanLines(s: string) {
  return s.replaceAll("\r", "").split("\n");
}
export function download(
  name: string,
  payload: string | ArrayBuffer,
  type: string,
) {
  const url = URL.createObjectURL(new Blob([payload], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export function reminder(date: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) throw Error();
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//DepthFirst//Reminder//EN",
    "BEGIN:VEVENT",
    "UID:" + crypto.randomUUID() + "@depthfirst.dev",
    "DTSTAMP:" +
      new Date()
        .toISOString()
        .replace(/[-:]/g, "")
        .replace(/\.\d+Z/, "Z"),
    "DTSTART;VALUE=DATE:" + date.replaceAll("-", ""),
    "SUMMARY:Follow up",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
async function key(pass: string, salt: Uint8Array<ArrayBuffer>) {
  if (pass.length < 12) throw Error();
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000 },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function encrypted(data: FileData, pass: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12));
  const bytes = new TextEncoder().encode(JSON.stringify(schema.parse(data)));
  if (bytes.length > 8000000) throw Error();
  const body = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await key(pass, salt),
    bytes,
  );
  return new Blob(["DF01", salt, iv, body]).arrayBuffer();
}
export async function restore(file: File, pass: string) {
  if (file.size > 8100000) throw Error();
  let bytes = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(bytes.slice(0, 4)) !== "DF01") throw Error();
  const raw = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: bytes.slice(20, 32) },
    await key(pass, bytes.slice(4, 20)),
    bytes.slice(32),
  );
  return schema.parse(JSON.parse(new TextDecoder().decode(raw)));
}
