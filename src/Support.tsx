import React, { useState } from "react";
import {
  ArrowRight,
  CalendarClock,
  Clipboard,
  Download,
  Headphones,
  TriangleAlert,
} from "lucide-react";
import { type Result, type Case, usd, today, money } from "./engine.ts";
import { type Mode, ifPaid, modeFor, bridge, words } from "./check.ts";
import { download, pdfBytes, reminder } from "./outputs.ts";

type Translate = (a: string, b: string) => string;
export function Next({
  r,
  c,
  es,
  go,
}: {
  r: Result;
  c: Case;
  es: boolean;
  go: (i: number) => void;
}) {
  const t: Translate = (a, b) => (es ? b : a);
  const mode = modeFor(r);
  const steps = r.collections
    ? [
        t("Check the notice first", "Revisa el aviso primero"),
        t(
          "Keep a copy, confirm who sent it and check response dates. A billing inquiry does not stop collection activity.",
          "Guarda una copia, confirma el remitente y los plazos. Una consulta no detiene el cobro.",
        ),
        3,
      ]
    : mode === "denied"
      ? [
          t("Get the reason in writing", "Pide el motivo por escrito"),
          t(
            "Contact the plan today for the decision, correction channel and appeal deadline.",
            "Consulta hoy al seguro sobre la decisión, corrección y plazo de apelación.",
          ),
          3,
        ]
      : mode === "cash"
        ? [
            t("Check the written estimate", "Compara el presupuesto"),
            t(
              "Match the initial bill and the estimate from the same provider. Verify dates and eligibility with CMS.",
              "Compara la factura inicial con el presupuesto del mismo proveedor. Verifica fechas y requisitos con CMS.",
            ),
            3,
          ]
        : mode === "pending"
          ? [
              t(
                "Ask which payer is still processing",
                "Pregunta qué seguro sigue en trámite",
              ),
              t(
                "Request the final share from every plan. Check the statement deadline separately.",
                "Pide la parte final de cada plan. Verifica la fecha límite por separado.",
              ),
              3,
            ]
          : mode === "missing" && r.asked !== null
            ? [
                t("Get the insurer’s decision", "Pide la decisión del seguro"),
                t(
                  "An explanation of benefits shows the amount assigned to you. Check it against your receipts.",
                  "La explicación de beneficios indica tu parte. Compárala con tus recibos.",
                ),
                3,
              ]
            : r.issues.includes("duplicate")
              ? [
                  t(
                    "Check for one payment listed twice",
                    "Revisa si un pago aparece dos veces",
                  ),
                  t(
                    "Match each bank receipt to one provider posting before confirming two distinct payments.",
                    "Vincula cada recibo a un solo pago registrado antes de confirmar dos pagos.",
                  ),
                  1,
                ]
              : r.issues.length === 1 && r.issues[0] === "incomplete"
                ? [
                    t("One last check", "Una última verificación"),
                    t(
                      "Read the confirmation below. Include any deposit paid at check-in.",
                      "Lee la confirmación. Incluye el depósito pagado al llegar.",
                    ),
                    null,
                  ]
                : r.due === null
                  ? [
                      t("A record needs attention", "Revisa los registros"),
                      t(
                        "Resolve the items below before relying on a total.",
                        "Aclara los puntos pendientes antes de confiar en el total.",
                      ),
                      1,
                    ]
                  : r.credit
                    ? [
                        t(
                          "Trace a possible ",
                          "Verifica un posible crédito de ",
                        ) +
                          usd(r.credit) +
                          t(" credit", ""),
                        t(
                          "Request a dated ledger, then verify the method and date of any refund. A promise is still open.",
                          "Pide el registro con fecha y confirma el método y la fecha de reembolso. Una promesa sigue pendiente.",
                        ),
                        3,
                      ]
                    : r.gap === null
                      ? [
                          t(
                            "Request the current statement",
                            "Solicita la factura actual",
                          ),
                          t(
                            "The insurer’s share alone cannot confirm the provider balance.",
                            "La decisión del seguro no confirma el saldo del proveedor.",
                          ),
                          3,
                        ]
                      : r.gap > 0
                        ? [
                            t("Question ", "Consulta ") +
                              usd(r.gap) +
                              t(" with billing", " con facturación"),
                            t(
                              "Ask for a current ledger showing the insurance decision and each payment. A posting delay may explain the gap.",
                              "Pide el registro actual del seguro y de cada pago. Puede haber una demora.",
                            ),
                            3,
                          ]
                        : r.gap < 0
                          ? [
                              t(
                                "The statement asks for less",
                                "La factura pide menos",
                              ),
                              t(
                                "Check for unrecorded credits or adjustments. Do not assume the higher amount is due.",
                                "Verifica los créditos o ajustes. No supongas que debes el importe mayor.",
                              ),
                              3,
                            ]
                          : [
                              t(
                                "The amounts line up",
                                "Los importes coinciden",
                              ),
                              t(
                                "Check the listed services, dates and billing entities too. A matched total does not validate each charge.",
                                "Revisa también los servicios, fechas y proveedores. El total no valida cada cargo.",
                              ),
                              1,
                            ];
  const deadline =
    c.due && Math.round((Date.parse(c.due) - Date.parse(today())) / 86400000);
  return (
    <section className="nextstep">
      <div className="kicker">{t("Next move", "Siguiente paso")}</div>
      <h3>{steps[0]}</h3>
      <p>{steps[1]}</p>
      {typeof deadline === "number" && (
        <p className="urgent">
          <TriangleAlert /> {c.due} ·{" "}
          {deadline < 0
            ? t(
                "Printed date passed. Verify your options promptly.",
                "Fecha vencida. Verifica tus opciones pronto.",
              )
            : deadline === 0
              ? t(
                  "Printed deadline today. Contact the sender now.",
                  "El plazo vence hoy. Contacta al remitente.",
                )
              : deadline +
                t(
                  " days to the printed deadline",
                  " días hasta la fecha indicada",
                )}
        </p>
      )}
      {typeof steps[2] === "number" && (
        <button className="link" onClick={() => go(steps[2] as number)}>
          {steps[2] === 3
            ? t("Get my call script", "Ver mi guion")
            : t("Inspect records", "Revisar registros")}
          <ArrowRight />
        </button>
      )}
    </section>
  );
}

export function traceText(c: Case, r: Result, es: boolean) {
  const t: Translate = (a, b) => (es ? b : a),
    bin = bridge(c, r);
  if (!bin) return [];
  const labels = [
    t(
      "Difference already present on statement date",
      "Diferencia en la fecha de la factura",
    ),
    t("Later change in patient share", "Cambio posterior de tu parte"),
    t("Later payments less reversals", "Pagos posteriores menos anulaciones"),
    t("Later separate credits", "Créditos posteriores"),
    t("Later refunds", "Reembolsos posteriores"),
    t("Credit kept separate from amount due", "Crédito separado del saldo"),
  ];
  return Object.values(bin.values)
    .map((v, i) => ({ name: labels[i], amount: v }))
    .filter((o) => o.amount !== 0);
}
export function Trace({ c, r, es }: { c: Case; r: Result; es: boolean }) {
  const t: Translate = (a, b) => (es ? b : a);
  const value = bridge(c, r),
    steps = traceText(c, r, es);
  const [v, V] = useState(""),
    paid = v.trim() === "" ? r.asked : money(v),
    what = paid !== null ? ifPaid(r, paid) : null;
  if (r.due === null) return null;
  return (
    <>
      {value && steps.length > 0 && (
        <section className="trace">
          <h3>
            {t("Where the difference came from", "Origen de la diferencia")}
          </h3>
          <p>
            {t("Using only entries dated through ", "Con los registros hasta ")}
            {value.day}
            {t(", the estimated balance was ", ", el saldo estimado era ")}
            <b>{usd(value.priorDue)}</b>.
          </p>
          {steps.map(({ name, amount }) => (
            <div key={name} className="track">
              <span>{name}</span>
              <b>
                {amount > 0 ? "+" : ""}
                {usd(amount)}
              </b>
            </div>
          ))}
          <div className="track final">
            <span>
              {t(
                "Statement minus current estimate",
                "Factura menos estimación actual",
              )}
            </span>
            <b>{usd(r.gap)}</b>
          </div>
          <p className="hint">
            {t(
              "These are changes in the numbers. Only a dated provider ledger can confirm what actually posted.",
              "Estos son cambios numéricos. Verifica lo registrado con el proveedor.",
            )}
          </p>
        </section>
      )}
      <details className="scenario">
        <summary>
          {t("What if I make another payment?", "¿Qué pasa si hago otro pago?")}
        </summary>
        <p>
          {t(
            "Try any amount. This will not post a payment or change your records.",
            "Prueba un importe sin realizar un pago ni cambiar tus registros.",
          )}
        </p>
        <label>
          {t("Hypothetical payment in USD", "Pago hipotético en USD")}
          <input
            inputMode="decimal"
            placeholder={r.asked === null ? "" : (r.asked / 100).toFixed(2)}
            value={v}
            onChange={(e) => V(e.target.value)}
          />
        </label>
        {what ? (
          <p role="status">
            {t("After paying ", "Después de pagar ")}
            {usd(paid)} · {t("estimated due ", "saldo estimado ")}
            <b>{usd(what.due)}</b> · {t("possible credit ", "posible crédito ")}
            <b>{usd(what.credit)}</b>
          </p>
        ) : (
          <p>
            {t("Enter an amount like 25.00.", "Escribe un importe como 25.00.")}
          </p>
        )}
      </details>
    </>
  );
}

const situations = [
  [
    "posting",
    "“We don’t see that payment.”",
    "“No vemos ese pago.”",
    "Could you check unapplied payments and other account numbers for this visit? I can provide a redacted receipt through a secure channel.",
    "¿Pueden verificar los pagos sin asignar y otras cuentas de esta visita? Puedo enviar un recibo censurado por un canal seguro.",
  ],
  [
    "balance",
    "“The amount is correct.”",
    "“El importe es correcto.”",
    "Could you read out the service dates, insurance adjustments and patient payments line by line? Please identify what changed since the latest EOB.",
    "¿Pueden revisar las fechas, ajustes y pagos uno por uno e indicar qué cambió desde la última EOB?",
  ],
  [
    "payer",
    "“Talk to the other office.”",
    "“Hable con la otra oficina.”",
    "Which exact claim, reason and processing date should I give them? Can we arrange a three-way call and agree who will follow up?",
    "¿Qué reclamación, motivo y fecha de trámite debo darles? ¿Podemos hacer una llamada a tres y acordar quién hará el seguimiento?",
  ],
  [
    "wait",
    "“Give it more time.”",
    "“Espere un poco.”",
    "When should I check back? Can you confirm in writing whether the due date or collection status will change while this is reviewed?",
    "¿Cuándo vuelvo a consultar? ¿Pueden confirmar por escrito si cambiarán el vencimiento o el estado de cobro durante la revisión?",
  ],
  [
    "refund",
    "“Your refund was approved.”",
    "“Aprobamos su reembolso.”",
    "Was the refund actually sent? Please confirm the amount, issue date, method and tracking reference.",
    "¿Ya se envió el reembolso? Confirmen el importe, la fecha de emisión, el método y la referencia.",
  ],
  [
    "reject",
    "“We can’t cover it.”",
    "“No podemos cubrirlo.”",
    "Please send the decision and exact plan provision in writing. Is this a corrected-claim issue or an appeal? What deadline and expedited review options apply?",
    "Por favor envíen la decisión y cláusula por escrito. ¿Se requiere corrección o apelación? ¿Qué plazo y opciones de revisión urgente aplican?",
  ],
  [
    "aid",
    "“You have to pay in full.”",
    "“Debe pagar el total.”",
    "Before I agree to terms, can I apply for financial assistance? Please send the eligibility policy, covered providers, deadlines and any payment-plan costs.",
    "Antes de decidir, ¿puedo solicitar ayuda económica? Envíen los requisitos, proveedores incluidos, plazos y costes del plan de pago.",
  ],
  [
    "collect",
    "“It went to collections.”",
    "“Pasó a cobros.”",
    "Who currently holds the account? May I have the itemization, dates, written notices and dispute instructions?",
    "¿Quién tiene la cuenta? Solicito el desglose, las fechas, los avisos escritos y las instrucciones de disputa.",
  ],
];
const outcomes = [
  ["pending", "Waiting for information", "Esperando datos"],
  ["sent", "Documents sent", "Documentos enviados"],
  ["reviewing", "Under review", "En revisión"],
  ["refund", "Refund promised", "Reembolso prometido"],
  ["fixed", "Correction promised", "Corrección prometida"],
  ["denied", "Denied", "Denegado"],
  ["aid", "Aid requested", "Ayuda solicitada"],
];
export const labelFor = (v: string | undefined, es: boolean) =>
  outcomes.find((x) => x[0] === v)?.[es ? 2 : 1];
type CoachProps = {
  script: string;
  mode: Mode;
  es: boolean;
  credit: boolean;
  demo?: boolean;
  caseData?: Case;
  change?: (c: Case) => void;
  collections?: boolean;
};
export function Coach({
  script,
  mode,
  es,
  credit,
  demo,
  caseData: c,
  change,
  collections,
}: CoachProps) {
  const t: Translate = (a, b) => (es ? b : a);
  const isPlan = ["denied", "pending", "missing"].includes(mode);
  const [pick, P] = useState(
    collections
      ? "collect"
      : credit
        ? "refund"
        : mode === "denied"
          ? "reject"
          : isPlan
            ? "wait"
            : mode === "cash"
              ? "aid"
              : "posting",
  );
  const [outcome, U] = useState<NonNullable<Case["outcome"]>>(
      c?.outcome ?? "pending",
    ),
    [day, D] = useState(c?.follow ?? ""),
    [ref, F] = useState(""),
    [done, R] = useState(""),
    [copied, Y] = useState("");
  const target = collections
    ? t("Sender of the notice", "Remitente del aviso")
    : isPlan
      ? t("Insurance plan", "Seguro")
      : t("Provider billing office", "Facturación del proveedor");
  const a = situations.find((x) => x[0] === pick)!,
    reply = a[es ? 4 : 3];
  const first = collections
    ? t(
        "Please identify the current creditor, itemize the balance, and send written validation and dispute instructions.",
        "Identifiquen al acreedor, detallen el saldo y envíen la validación escrita y las instrucciones de disputa.",
      )
    : script;
  const last = t(
    "Before we end, can I have a reference, the next step and a date for written confirmation?",
    "Antes de terminar, ¿me da una referencia, el siguiente paso y una fecha de confirmación escrita?",
  );
  const caution = t(
    "Keep the original deadlines unless you have written confirmation of a change.",
    "Respeta los plazos originales hasta recibir confirmación escrita de un cambio.",
  );
  const text = [
    demo ? t("FICTIONAL EXAMPLE", "EJEMPLO FICTICIO") : "",
    target,
    first,
    a[es ? 2 : 1],
    reply,
    last,
    caution,
  ]
    .filter(Boolean)
    .join("\n\n");
  function log() {
    if (!c || !change) return;
    const line = [
      today(),
      target,
      a[es ? 2 : 1],
      labelFor(outcome, es),
      ref.trim(),
      day && t("Follow up ", "Seguimiento ") + day,
    ]
      .filter(Boolean)
      .join(" · ");
    const full = [c.log, line].filter(Boolean).join("\n");
    if (full.length > 2500) {
      R(
        t(
          "Notes are full. Export or shorten your call log first.",
          "Notas completas. Guarda o acorta el registro.",
        ),
      );
      return;
    }
    change({ ...c, log: full, outcome, follow: day, closed: false });
    F("");
    R(
      t(
        "Call added to Follow-up notes. Back up this case before leaving.",
        "Llamada añadida a las notas. Guarda una copia antes de salir.",
      ),
    );
  }
  return (
    <section className="coach">
      <div className="kicker">
        <Headphones />
        {demo
          ? t("Practice call", "Ensayo de llamada")
          : t("Call guide", "Guía de llamada")}
      </div>
      <h3>{target}</h3>
      <p className="hint">
        {t(
          "Use the verified number on your statement or card. Nothing is sent or recorded.",
          "Usa el teléfono verificado en la factura o tarjeta. Nada se envía ni se graba.",
        )}
      </p>
      <div className="callline">{first}</div>
      <label>
        {t("What did they say?", "¿Qué te dijeron?")}
        <select
          value={pick}
          onChange={(e) => {
            P(e.target.value);
            Y("");
            R("");
          }}
        >
          {situations.map((s) => (
            <option value={s[0]} key={s[0]}>
              {s[es ? 2 : 1]}
            </option>
          ))}
        </select>
      </label>
      <div className="counter" aria-live="polite">
        <b>{t("Ask next", "Pregunta ahora")}</b>
        <p>{reply}</p>
      </div>
      <p className="closing">{last}</p>
      <p className="hint">{caution}</p>
      <div className="row">
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              Y(
                t(
                  "Copied. Keep clipboard contents private.",
                  "Copiado. Protege el portapapeles.",
                ),
              );
            } catch {
              Y(
                t(
                  "Select the text above to copy it.",
                  "Selecciona el texto para copiarlo.",
                ),
              );
            }
          }}
        >
          <Clipboard />
          {t("Copy script", "Copiar guion")}
        </button>
        <button
          onClick={async () =>
            download(
              "call-guide.pdf",
              await pdfBytes(t("Call guide", "Guía de llamada"), text),
              "application/pdf",
            )
          }
        >
          <Download />
          {t("Call PDF", "Guion PDF")}
        </button>
      </div>
      {copied && <p role="status">{copied}</p>}
      {c && change && !demo && (
        <details>
          <summary>
            {t(
              "Log the answer & set a follow-up",
              "Registrar respuesta y programar seguimiento",
            )}
          </summary>
          <label>
            {t("Call outcome", "Resultado")}
            <select
              value={outcome}
              onChange={(e) => {
                U(e.target.value as NonNullable<Case["outcome"]>);
                R("");
              }}
            >
              {outcomes.map((o) => (
                <option key={o[0]} value={o[0]}>
                  {o[es ? 2 : 1]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t(
              "Reference alias or next step",
              "Referencia breve o próximo paso",
            )}
            <input
              maxLength={120}
              value={ref}
              onChange={(e) => {
                F(e.target.value);
                R("");
              }}
            />
          </label>
          <label>
            {t("Follow-up date", "Fecha de seguimiento")}
            <input
              type="date"
              value={day}
              onChange={(e) => {
                D(e.target.value);
                R("");
              }}
            />
          </label>
          {day && c.due && day >= c.due && (
            <p className="notice">
              {t(
                "This reaches or passes the printed deadline. Verify the deadline today.",
                "Esa fecha alcanza o supera el plazo. Verifica el vencimiento hoy.",
              )}
            </p>
          )}
          <div className="row">
            <button onClick={log}>{t("Save call", "Guardar llamada")}</button>
            {day && (
              <button
                onClick={() =>
                  download("follow-up.ics", reminder(day), "text/calendar")
                }
              >
                <CalendarClock />
                {t("Calendar file", "Archivo de calendario")}
              </button>
            )}
          </div>
          {done && <p role="status">{done}</p>}
          <p className="hint">
            {t(
              "A promise does not change your balance. Add the new statement or settled refund under Records.",
              "Una promesa no cambia el saldo. Añade la factura nueva o el reembolso recibido en Registros.",
            )}
          </p>
        </details>
      )}
    </section>
  );
}
export function CaseCoach({
  c,
  r,
  change,
  es,
  demo,
}: {
  c: Case;
  r: Result;
  change: (c: Case) => void;
  es: boolean;
  demo?: boolean;
}) {
  const m = modeFor(r);
  return (
    <Coach
      script={words(r, m, es)}
      mode={m}
      credit={!!r.credit}
      es={es}
      collections={r.collections}
      caseData={c}
      change={change}
      demo={demo}
    />
  );
}
