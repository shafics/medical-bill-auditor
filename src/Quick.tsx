import React, { useState, useRef } from "react";
import {
  ArrowRight,
  Plus,
  ReceiptText,
  ShieldCheck,
  ArrowUpRight,
  RotateCcw,
  FileUp,
  ChevronDown,
  LockKeyhole,
  PhoneCall,
} from "lucide-react";
import { type Case, money, today, usd } from "./engine.ts";
import { asCase, ifPaid, quick, words, type Mode } from "./check.ts";

import { Coach } from "./Support.tsx";
type Props = {
  es: boolean;
  status: string;
  load: (i?: number, n?: number) => void;
  start: (direct?: boolean) => void;
  accept: (c: Case) => void;
  files: (f: File[]) => void;
};
const modes: Mode[] = ["final", "missing", "pending", "denied", "cash"];
export function Quick({ es, status, load, start, accept, files }: Props) {
  const t = (a: string, b: string) => (es ? b : a);
  const [scene, S] = useState<number | null>(0),
    [fields, F] = useState(["", "", ""]),
    [confirmed, C] = useState(false),
    [mode, M] = useState<Mode>("final"),
    [dates, D] = useState(["", "", ""]),
    [err, X] = useState(false),
    [showDates, H] = useState(false),
    [coach, O] = useState(false);
  const input = useRef<HTMLInputElement>(null),
    panel = useRef<HTMLDivElement>(null),
    call = useRef<HTMLDivElement>(null);
  const sample = scene !== null;
  const m = sample && scene === 2 ? "missing" : sample ? "final" : mode;
  const rows =
    scene === null
      ? fields
      : [
          ["300", "200", "100"],
          ["0", "200", "250"],
          ["485", "", ""],
        ][scene];
  const r = quick(rows, m, sample || confirmed);
  const valid = rows.every((a) => money(a) !== null);
  const final = m === "final",
    negative = (r.gap ?? 0) < 0;
  const captions = es
    ? ["Falta un depósito", "Pago de más", "Sin EOB"]
    : ["Missing deposit", "Overpaid", "No EOB"];
  const problem = es
    ? [
        "EOB final",
        "No tengo la EOB",
        "Seguro pendiente",
        "Reclamación denegada",
        "Pago propio",
      ]
    : [
        "Final EOB",
        "No EOB yet",
        "Insurance pending",
        "Claim denied",
        "Self-pay",
      ];
  const names = es
    ? ["Saldo en la factura", "Tu parte en la EOB", "Lo que ya pagaste"]
    : ["Bill asks for", "Your share on the EOB", "You already paid"];
  const result = final && r.due !== null;
  const n = result ? r.credit || r.due : null;
  const after = ifPaid(r, r.asked ?? 0);
  const script = words(r, m, es);
  function reset() {
    S(null);
    F(["", "", ""]);
    C(false);
    M("final");
    D(["", "", ""]);
    X(false);
    H(false);
    O(false);
  }
  function focus() {
    requestAnimationFrame(() => {
      panel.current?.scrollIntoView({ block: "start" });
      panel.current?.querySelector("input")?.focus({ preventScroll: true });
    });
  }
  function own() {
    reset();
    focus();
  }
  function pick(i: number) {
    S(i);
    C(false);
    M("final");
    F(["", "", ""]);
    D(["", "", ""]);
    O(false);
    H(false);
    X(false);
  }
  const formatted = (v: number | null) =>
    v === null ? "—" : usd(v).replace(/\.00$/, "");
  const short = r.credit
    ? t("Possible credit", "Crédito posible")
    : t("Estimated left to pay", "Saldo estimado");
  const note =
    m !== "final"
      ? m === "missing"
        ? t(
            "Ask your insurer for the EOB before comparing amounts.",
            "Pide la EOB al seguro para comparar importes.",
          )
        : m === "cash"
          ? t(
              "Compare your initial bill with the written estimate.",
              "Compara la factura inicial y el presupuesto escrito.",
            )
          : m === "denied"
            ? t(
                "Check the denial notice and its deadline today.",
                "Revisa hoy el aviso de denegación y su plazo.",
              )
            : t(
                "Get the final decision from each payer.",
                "Pide la decisión final de cada seguro.",
              )
      : r.credit
        ? t(
            "Ask where the excess payment was posted and whether a refund has been issued.",
            "Pregunta cómo aplicaron el exceso y si emitieron un reembolso.",
          )
        : r.gap === 0
          ? t(
              "The totals match. Still check the individual services.",
              "Los totales coinciden. Revisa los servicios individuales.",
            )
          : negative
            ? t(
                "Your bill asks for less. Ask about additional credits before assuming you owe more.",
                "La factura pide menos. Verifica los créditos adicionales.",
              )
            : t(
                "Ask billing to reconcile the difference before paying the statement in full.",
                "Pide que aclaren la diferencia antes de pagar la factura completa.",
              );
  return (
    <>
      <section className={"launch " + (sample ? "" : "checking")}>
        <div className="pitch">
          <div className="kicker">
            <span />{" "}
            {t("Free medical bill check", "Revisión de facturas gratis")}
          </div>
          <h1>
            {t("Before you pay,", "Antes de pagar,")}
            <br />
            <em>{t("check the math.", "haz las cuentas.")}</em>
          </h1>
          <p>
            {t(
              "See what’s left after insurance, catch a missed payment and get the exact words to question a charge.",
              "Calcula cuánto queda después del seguro, detecta pagos omitidos y prepara tu consulta de facturación.",
            )}
          </p>
          <div className="row">
            {sample ? (
              <button className="primary lead" onClick={own}>
                {t("Check my numbers", "Revisar importes")} <ArrowRight />
              </button>
            ) : (
              <button className="primary lead" onClick={focus}>
                {t("Enter amounts", "Ingresar importes aquí")} <ArrowRight />
              </button>
            )}
            <button className="lead" onClick={() => input.current?.click()}>
              <FileUp />
              {t("Read a bill", "Leer una factura")}
            </button>
            <input
              aria-label={t(
                "Choose billing documents",
                "Elegir documentos de facturación",
              )}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              multiple
              hidden
              ref={input}
              onChange={(e) => {
                if (e.target.files?.length) files([...e.target.files]);
                e.target.value = "";
              }}
            />
          </div>
          <div className="micro">
            <LockKeyhole />
            {t(
              "No sign-up. Files stay on this device.",
              "Sin registro. Los archivos quedan en tu dispositivo.",
            )}
          </div>
        </div>
        <div className="showcase" ref={panel}>
          <div className="slip">
            <div className="sliptitle">
              <span>
                <ReceiptText />
                {sample
                  ? t("Try an example", "Ver ejemplo")
                  : t("Your quick check", "Revisión rápida")}
              </span>
              {sample ? (
                <span className="fiction">{t("Fictional", "Ficticio")}</span>
              ) : (
                <button
                  className="plain"
                  onClick={() => {
                    reset();
                    focus();
                  }}
                >
                  <RotateCcw />
                  {t("Clear", "Borrar")}
                </button>
              )}
            </div>
            {sample ? (
              <div className="chips">
                {captions.map((l, i) => (
                  <button
                    key={i}
                    aria-pressed={i === scene}
                    onClick={() => pick(i)}
                  >
                    {l}
                  </button>
                ))}
              </div>
            ) : (
              <label className="mode">
                {t("Insurance status", "Estado del seguro")}
                <select
                  value={mode}
                  onChange={(e) => {
                    M(e.target.value as Mode);
                    C(false);
                    H(false);
                    O(false);
                    X(false);
                  }}
                >
                  {modes.map((v, i) => (
                    <option key={v} value={v}>
                      {problem[i]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {!sample && final && (
              <p className="tiny">
                {t(
                  "Use one provider and claim. Find “patient responsibility” on the latest explanation of benefits (EOB). Enter 0 for no payment.",
                  "Mismo proveedor y reclamo. Busca tu parte en la última explicación de beneficios (EOB). Usa 0 si no pagaste.",
                )}
              </p>
            )}
            {(sample ? names : final ? names : []).map((l, i) =>
              sample ? (
                <div key={i} className="docket">
                  <span>{l}</span>
                  <b>
                    {rows[i]
                      ? formatted(money(rows[i]))
                      : t("Unknown", "Sin datos")}
                  </b>
                </div>
              ) : (
                <label className="docket" key={i}>
                  {l}
                  <span className="cashbox">
                    $
                    <input
                      aria-label={l}
                      inputMode="decimal"
                      placeholder="0.00"
                      maxLength={16}
                      autoComplete="off"
                      value={fields[i]}
                      onChange={(e) => {
                        F(fields.map((v, j) => (j === i ? e.target.value : v)));
                        C(false);
                        X(false);
                        H(false);
                        O(false);
                      }}
                    />
                  </span>
                </label>
              ),
            )}
            {!sample && final && (
              <>
                {fields.some((x) => x !== "" && money(x) === null) && (
                  <p role="alert">
                    {t(
                      "Enter USD like 42.50 or 0.",
                      "Escribe USD como 42.50 o 0.",
                    )}
                  </p>
                )}
                <label className="check verified">
                  <input
                    checked={confirmed}
                    type="checkbox"
                    disabled={!valid}
                    onChange={(e) => {
                      C(e.target.checked);
                      H(false);
                      O(false);
                    }}
                  />
                  {t(
                    "Same claim, all insurers final, payments settled, no separate credits or refunds.",
                    "Mismo reclamo, decisiones finales, pagos confirmados, sin créditos ni reembolsos aparte.",
                  )}
                </label>
              </>
            )}
            {(result || !final) && (
              <div className="slipresult" aria-live="polite">
                <div>
                  <span>
                    {result ? short : t("Balance unknown", "Saldo desconocido")}
                  </span>
                  {result && <strong>{formatted(n)}</strong>}
                </div>
                {result && r.gap !== null && r.gap > 0 && (
                  <span className="delta">
                    {formatted(r.gap)} {t("to check", "por revisar")}
                  </span>
                )}
                <p>{note}</p>
                {result && r.gap !== null && r.gap > 0 && after && (
                  <details>
                    <summary>
                      {t("What if I paid the full ", "¿Y si pago los ") +
                        formatted(r.asked) +
                        "?"}
                    </summary>
                    <p>
                      {t(
                        "With no other changes, that could leave a total credit of ",
                        "Sin otros cambios, podrías tener un crédito de ",
                      )}
                      {usd(after.credit)}.{" "}
                      {t(
                        "Confirm the ledger first. A difference can be a timing issue.",
                        "Verifica el registro. Puede ser un desfase de fechas.",
                      )}
                    </p>
                  </details>
                )}
              </div>
            )}
            {sample ? (
              <button className="link switch" onClick={own}>
                {t("Use my own amounts", "Usar mis importes")} <ArrowRight />
              </button>
            ) : !result && final ? (
              <p className="tiny">
                {t(
                  "Missing a number? Change the insurance status or open a full review below.",
                  "¿Falta un dato? Cambia el estado del seguro o abre una revisión completa.",
                )}
              </p>
            ) : null}
            {(!final || result) && (
              <button
                className="talkbtn"
                onClick={() => {
                  O(!coach);
                  if (!coach)
                    requestAnimationFrame(() =>
                      call.current?.scrollIntoView({ block: "start" }),
                    );
                }}
                aria-expanded={coach}
              >
                <PhoneCall />
                {coach
                  ? t("Close call guide", "Cerrar guía")
                  : t("What should I say?", "¿Qué debo decir?")}
                <ChevronDown />
              </button>
            )}
            {!sample && result && (
              <>
                <button className="link switch" onClick={() => H(!showDates)}>
                  {t(
                    "Continue with these numbers",
                    "Continuar con estos importes",
                  )}
                  <ArrowRight />
                </button>
                {showDates && (
                  <form
                    onSubmit={(ev) => {
                      ev.preventDefault();
                      try {
                        accept(asCase(r, dates));
                      } catch {
                        X(true);
                      }
                    }}
                  >
                    <p className="tiny">
                      {t(
                        "Verify dates. For several payments, use a full review and enter each separately.",
                        "Confirma las fechas. Si hay varios pagos, ingrésalos por separado en la revisión completa.",
                      )}
                    </p>
                    {(es
                      ? [
                          "Fecha de factura",
                          "Fecha de la EOB",
                          "Fecha del pago",
                        ]
                      : ["Statement date", "EOB date", "Payment date"]
                    )
                      .slice(0, r.net === 0 ? 2 : 3)
                      .map((label, i) => (
                        <label key={i}>
                          {label}
                          <input
                            type="date"
                            max={today()}
                            value={dates[i]}
                            required
                            onChange={(ev) =>
                              D(
                                dates.map((v, j) =>
                                  i === j ? ev.target.value : v,
                                ),
                              )
                            }
                          />
                        </label>
                      ))}
                    {err && (
                      <p role="alert">
                        {t("Verify dates.", "Verifica las fechas.")}
                      </p>
                    )}
                    <button className="primary">
                      {t("Open my case", "Abrir mi caso")}
                    </button>
                  </form>
                )}
              </>
            )}
          </div>
        </div>
      </section>
      {coach && (
        <div ref={call} className="stagecoach">
          <Coach
            es={es}
            mode={m}
            script={script}
            demo={sample}
            credit={!!r.credit}
          />
        </div>
      )}
      <section className="door">
        <div>
          <div className="kicker">{t("Full review", "Revisión completa")}</div>
          <h2>{t("More than one statement?", "¿Tienes varias facturas?")}</h2>
          <p>
            {t(
              "Follow corrections, payments and refunds by date. Prepare a letter and keep a private copy.",
              "Sigue correcciones, pagos y reembolsos por fecha. Prepara una carta y guarda una copia privada.",
            )}
          </p>
        </div>
        <div>
          <div className="row">
            <button className="primary" onClick={() => start()}>
              {t("Review my bill", "Revisar factura")}
              <ArrowUpRight />
            </button>
            <button onClick={() => load()}>
              {t("Try a sample", "Ver ejemplo")}
            </button>
          </div>
          <button className="link" onClick={() => start(true)}>
            <Plus />
            {t("Enter amounts manually", "Ingresar importes")}
          </button>
        </div>
      </section>
      <div className="safety">
        <ShieldCheck />
        <span>
          {t(
            "Private by default. Reloading clears your work. Review only records you’re authorized to use.",
            "Privado. Recargar borra tus datos. Revisa solo registros autorizados.",
          )}
        </span>
        <span className="badge">{status}</span>
      </div>
    </>
  );
}
