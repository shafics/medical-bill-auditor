import { Context } from "./Context.tsx";
import React, { useState } from "react";
import {
  type Case,
  type Result,
  plans,
  usd,
  fee,
  money,
  explain,
  today,
} from "./engine.ts";
import {
  csv,
  topics,
  draft,
  summary,
  download,
  pdfBytes,
  routes,
  reminder,
  recommended,
} from "./outputs.ts";
import { name } from "./Records.tsx";
import { ArrowRight, FileDown, ArrowUpRight } from "lucide-react";
export type Props = {
  c: Case;
  r: Result;
  es: boolean;
  change: (c: Case) => void;
  go: (i: number, id?: string) => void;
};
export function Info({ c, es, change, go }: Props) {
  const t = (a: string, b: string) => (es ? b : a);
  const input = (
    key:
      | "alias"
      | "provider"
      | "service"
      | "policy"
      | "due"
      | "state"
      | "account"
      | "received"
      | "question",
    label: string,
    date = false,
  ) => (
    <label>
      {label}
      <input
        maxLength={80}
        type={date ? "date" : "text"}
        value={c[key]}
        onChange={(e) =>
          change({ ...c, [key]: e.target.value, complete: false })
        }
      />
    </label>
  );
  return (
    <>
      <h2>{t("About this claim", "Datos del caso")}</h2>
      <p>
        {t(
          "Use short aliases. Only review your records or those you have permission to manage. Leave unknown facts blank.",
          "Usa alias. Revisa solo documentos propios o autorizados. Deja en blanco los datos desconocidos.",
        )}
      </p>
      <div className="fields">
        {input("alias", t("Patient alias", "Alias del paciente"))}
        {input("provider", t("Provider alias", "Alias del proveedor"))}
        {input(
          "account",
          t("Account or claim alias", "Alias de cuenta o reclamo"),
        )}
        {input("service", t("Service date", "Fecha del servicio"), true)}
        <label>
          {t("Coverage", "Cobertura")}
          <select
            value={c.plan}
            onChange={(e) =>
              change({
                ...c,
                plan: e.target.value as Case["plan"],
                complete: false,
                sameProvider: false,
              })
            }
          >
            {plans.map((p, i) => (
              <option key={p} value={p}>
                {
                  (es
                    ? [
                        "Desconocida",
                        "Seguro privado estatal",
                        "Empleador autofinanciado",
                        "Medicare original",
                        "Medicare Advantage",
                        "Medicaid",
                        "Sin seguro o pago propio",
                      ]
                    : [
                        "Unknown",
                        "State-regulated private plan",
                        "Self-funded employer plan",
                        "Original Medicare",
                        "Medicare Advantage",
                        "Medicaid",
                        "Uninsured or self-pay",
                      ])[i]
                }
              </option>
            ))}
          </select>
        </label>
        {input(
          "policy",
          t("Policy state, e.g. FL", "Estado de póliza, ej. FL"),
        )}
        {input("state", t("Service state", "Estado del servicio"))}
        <label>
          {t("Care setting", "Entorno de atención")}
          <select
            value={c.setting}
            onChange={(e) =>
              change({ ...c, setting: e.target.value as Case["setting"] })
            }
          >
            {[
              "unknown",
              "hospital",
              "emergency",
              "air",
              "ground",
              "office",
            ].map((v, i) => (
              <option key={v} value={v}>
                {
                  (es
                    ? [
                        "Desconocido",
                        "Hospital",
                        "Emergencia",
                        "Ambulancia aérea",
                        "Ambulancia terrestre",
                        "Consulta",
                      ]
                    : [
                        "Unknown",
                        "Hospital",
                        "Emergency",
                        "Air ambulance",
                        "Ground ambulance",
                        "Office",
                      ])[i]
                }
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Provider network", "Red del proveedor")}
          <select
            value={c.network}
            onChange={(e) =>
              change({ ...c, network: e.target.value as Case["network"] })
            }
          >
            {["unknown", "in", "out"].map((v, i) => (
              <option key={v} value={v}>
                {
                  (es
                    ? ["Desconocida", "Dentro", "Fuera"]
                    : ["Unknown", "In network", "Out of network"])[i]
                }
              </option>
            ))}
          </select>
        </label>
        {input(
          "question",
          t("Concern or missing fact", "Duda o dato faltante"),
        )}
        {input("received", t("Notice received", "Aviso recibido"), true)}
        {input(
          "due",
          t("Deadline printed on notice", "Fecha límite impresa"),
          true,
        )}
      </div>
      {c.plan === "cash" && (
        <label className="check">
          <input
            type="checkbox"
            checked={c.sameProvider}
            onChange={(e) => change({ ...c, sameProvider: e.target.checked })}
          />
          {t(
            "Same provider and scheduled services, written good faith estimate before care, no insurance used.",
            "Mismo proveedor y servicios programados, presupuesto por escrito antes del servicio, sin seguro utilizado.",
          )}
        </label>
      )}
      <button className="primary" onClick={() => go(1)}>
        {t("Review records", "Revisar registros")} <ArrowRight />
      </button>
    </>
  );
}
export function Results({ r, c, es, change, go }: Props) {
  const t = (a: string, b: string) => (es ? b : a);
  const jump = (id: string | null) => {
    if (id) go(1, id);
  };
  const active = c.events.filter((e) => e.on <= today());
  const similar = active.filter(
    (e, i) =>
      e.kind === "detail" &&
      active.some(
        (a, j) =>
          j < i &&
          a.kind === "detail" &&
          e.amount === a.amount &&
          e.on === a.on,
      ),
  );
  const latest = active.find((e) => e.id === r.activeEob);
  return (
    <>
      <h2>{t("Show the math", "Ver el cálculo")}</h2>
      {c.plan !== "cash" && (
        <label className="check">
          <input
            type="checkbox"
            checked={c.complete}
            onChange={(e) => change({ ...c, complete: e.target.checked })}
          />
          {t(
            "I verified the same account and service, final payer decisions, all credits and payments (including zero), and no unresolved allocations.",
            "Verifiqué la misma cuenta y servicio, la decisión final de todos los seguros y cada crédito y pago, incluso si son cero.",
          )}
        </label>
      )}
      {r.issues.map((i) => (
        <p key={i} className="notice">
          {explain(i, es)}
        </p>
      ))}
      {r.activeEob && r.asked === null && (
        <p className="notice">
          {t(
            "An EOB is not a bill. Request the provider ledger and verify receipts.",
            "Una EOB no es una factura. Solicita el registro del proveedor y verifica los recibos.",
          )}
        </p>
      )}
      {r.future > 0 && (
        <p>
          {t("Excluded future records", "Registros futuros excluidos")} ·{" "}
          {r.future}
        </p>
      )}
      {r.old && (
        <p className="notice">
          {t(
            "Newer records arrived after this statement. The difference compares dates. Request an updated ledger before treating it as an error.",
            "Hay registros posteriores a la factura. La diferencia compara fechas. Solicita el registro actualizado antes de concluir que hay un error.",
          )}
        </p>
      )}
      {r.due !== null && (
        <div className="calculation">
          <div>
            {t(
              "Patient share − separate credits − net paid",
              "Parte del paciente − créditos − pagos netos",
            )}
          </div>
          <strong>
            {usd(r.share)} − {usd(r.credits)} − {usd(r.net)} ={" "}
            {usd(r.due - r.credit!)}
          </strong>
          <p>
            {t("Payments after reversals", "Pagos tras anulaciones")}{" "}
            {usd(r.paid)} · {t("Refunds received", "Reembolsos recibidos")}{" "}
            {usd(r.refunds)}
          </p>
          <p>
            {r.credit
              ? t(
                  "Possible credit. Confirm with the provider.",
                  "Posible crédito. Confirma con el proveedor.",
                )
              : r.gap === 0
                ? t(
                    "The amounts match. Check itemization separately.",
                    "Los importes coinciden. Revisa el desglose por separado.",
                  )
                : r.gap === null
                  ? t(
                      "Request the latest statement.",
                      "Solicita la última factura.",
                    )
                  : t(
                      "Statement less current estimate",
                      "Factura menos saldo estimado",
                    ) +
                    " " +
                    usd(r.gap) +
                    t(
                      ". This difference is unverified.",
                      ". Diferencia sin verificar.",
                    )}
          </p>
        </div>
      )}
      {latest?.allowed != null && (
        <p>
          {t("Allowed", "Permitido")} {usd(latest.allowed)} ·{" "}
          {t("Plan paid", "Pago del seguro")} {usd(latest.planPaid)} ·{" "}
          {t("Deductible", "Deducible")} {usd(latest.deductible)} ·{" "}
          {t("Coinsurance", "Coseguro")} {usd(latest.coinsurance)}
        </p>
      )}
      {r.estimate && (
        <p className="notice">
          {t("Estimate difference", "Diferencia")} {usd(r.estimate.difference)}{" "}
          · {r.estimate.days}{" "}
          {t("days from the initial bill", "días desde la factura inicial")}.{" "}
          {r.estimate.candidate
            ? t(
                "Possible CMS dispute. Check the $400 threshold per provider, 120-day window, $25 fee and all conditions with CMS today.",
                "Posible disputa CMS. Confirma el umbral de $400 por proveedor, el plazo de 120 días, la tarifa de $25 y los requisitos.",
              )
            : t(
                "Verify dates and eligibility directly with CMS.",
                "Verifica fechas y requisitos con CMS.",
              )}
        </p>
      )}
      {(similar.length > 0 || c.question) && (
        <p className="notice">
          {t(
            "Check service times, units, provider roles and modifiers for repeated or unfamiliar lines. Do not assume an error.",
            "Comprueba horas, unidades, proveedores y modificadores de cargos repetidos o desconocidos antes de asumir un error.",
          )}
        </p>
      )}
      <h3>{t("Evidence", "Fuentes")}</h3>
      {!active.length && (
        <button onClick={() => go(1)}>
          {t("Add records", "Añadir registros")}
        </button>
      )}
      {active.map((e) => (
        <button key={e.id} className="source" onClick={() => jump(e.id)}>
          <span>
            {name(e.kind, es)}{" "}
            <small>
              {e.on} · {t("p.", "pág.")} {e.page}{" "}
              {r.retired.includes(e.id) ||
              (e.kind === "bill" && e.id !== r.statement)
                ? t(" · Earlier", " · Anterior")
                : ""}
            </small>
          </span>
          <b>{usd(e.amount)} ↗</b>
        </button>
      ))}
      <Context es={es} r={r} />
      <button className="primary" onClick={() => go(3)}>
        {t("Prepare a response", "Preparar respuesta")} <ArrowRight />
      </button>
    </>
  );
}
function Costs({ es }: { es: boolean }) {
  const t = (a: string, b: string) => (es ? b : a);
  const [v, V] = useState(["", "", "0", "", "0", "0"]);
  const a = v.map(money),
    result =
      a.every((n) => n !== null) && a[1]! <= 10000 && a[2]! <= a[3]!
        ? fee(a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!)
        : null;
  return (
    <details>
      <summary>
        {t("Negotiator fee calculator", "Coste de negociación")}
      </summary>
      <p>
        {t(
          "Use a quoted success fee, including any minimum and cap. Assume a successful outcome and a credited deposit.",
          "Usa las tarifas cotizadas, con mínimo y límite. Supone éxito y depósito acreditado.",
        )}
      </p>
      <div className="fields">
        {(es
          ? [
              "Reducción $",
              "Tarifa %",
              "Mínimo $",
              "Máximo $",
              "Depósito $",
              "Membresía $",
            ]
          : [
              "Reduction $",
              "Fee %",
              "Minimum $",
              "Cap $",
              "Credited deposit $",
              "Membership $",
            ]
        ).map((x, i) => (
          <label key={x}>
            {x}
            <input
              inputMode="decimal"
              value={v[i]}
              onChange={(e) =>
                V(v.map((s, k) => (k === i ? e.target.value : s)))
              }
            />
          </label>
        ))}
      </div>
      {result && (
        <p>
          {t("Fee", "Tarifa")} {usd(result.cost)} ·{" "}
          {t("Still payable", "Resta pagar")} {usd(result.owed)} ·{" "}
          {t("Net reduction", "Reducción neta")} {usd(result.net)} ·{" "}
          {t("Excess deposit to verify", "Exceso por verificar")}{" "}
          {usd(result.unused)}
        </p>
      )}
    </details>
  );
}
export function Action({ c, r, es, change }: Props) {
  const t = (a: string, b: string) => (es ? b : a);
  const [i, I] = useState(recommended(r)),
    [text, T] = useState(draft(r, i, es));
  const report = summary(r, es),
    downloadPDF = async (packet: boolean) =>
      download(
        "review.pdf",
        await pdfBytes(
          t("Balance review", "Revisión del saldo"),
          report + (packet ? "\n\n" + text : ""),
        ),
        "application/pdf",
      );
  return (
    <>
      <h2>{t("Next steps", "Próximos pasos")}</h2>
      {r.collections && (
        <p className="notice">
          {t(
            "Verify whether a third party sent the notice. Preserve dates and seek qualified help promptly.",
            "Confirma si un tercero envió el aviso. Guarda las fechas y busca ayuda especializada pronto.",
          )}
        </p>
      )}
      <p>
        {t(
          "Check deadlines on the notice. An inquiry does not pause collections or extend a deadline. For urgent care or an imminent deadline, contact the plan or a qualified advocate now.",
          "Revisa los plazos del aviso. Una consulta no detiene el cobro ni amplía el plazo. Ante urgencias o plazos inminentes contacta ahora a tu plan o un defensor.",
        )}
      </p>
      <label>
        {t("Draft request", "Borrador")}
        <select
          value={i}
          onChange={(e) => {
            I(+e.target.value);
            T(draft(r, +e.target.value, es));
          }}
        >
          {topics.map((v, j) => (
            <option key={j} value={j}>
              {v[es ? 1 : 0]}
            </option>
          ))}
        </select>
      </label>
      <textarea
        aria-label={t("Letter", "Carta")}
        value={text}
        maxLength={4000}
        onChange={(e) => T(e.target.value)}
      />
      <p className="hint">
        {t(
          "Draft only. Review before use. Nothing is sent. Leaving this tab resets the draft.",
          "Solo borrador. Revisa antes de usar. No se envía nada. Se restablece al salir de la pestaña.",
        )}
      </p>
      <details>
        <summary>{t("Call script & checklist", "Guion y lista")}</summary>
        <p>
          {t(
            "“I’m calling about a statement. Could we verify the account, the active insurance decision, payments and adjustments? What happens next, by what date and under which reference?” Have the itemization, EOB, receipts and notice ready.",
            "“Llamo sobre una factura. ¿Podemos verificar la cuenta, la decisión actual, pagos y ajustes? ¿Cuál es el próximo paso, fecha y referencia?” Ten el desglose, EOB, recibos y aviso a mano.",
          )}
        </p>
      </details>
      <details>
        <summary>{t("Preview & download", "Vista previa y descarga")}</summary>
        <pre>{report}</pre>
        <p>
          {t(
            "Summary contains the amounts above. Packet adds your edited draft. CSV includes dates, types, record numbers and cents. Keep downloads private.",
            "El resumen contiene los importes. El paquete añade el borrador. El CSV incluye fechas, tipos, números y centavos. Protege tus descargas.",
          )}
        </p>
        <div className="row">
          <button onClick={() => downloadPDF(false)}>
            <FileDown />
            {t("Summary PDF", "Resumen PDF")}
          </button>
          <button onClick={() => downloadPDF(true)}>
            {t("Packet PDF", "Paquete PDF")}
          </button>
          <button onClick={() => download("ledger.csv", csv(c), "text/csv")}>
            CSV
          </button>
          <button onClick={() => window.print()}>
            {t("Print", "Imprimir")}
          </button>
        </div>
      </details>
      <details>
        <summary>{t("Follow-up notes", "Notas de seguimiento")}</summary>
        <label>
          {t(
            "Date, owner, reference and next step",
            "Fecha, responsable, referencia y próximo paso",
          )}
          <textarea
            value={c.log}
            maxLength={2500}
            onChange={(e) =>
              change({ ...c, log: e.target.value, closed: false })
            }
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={c.closed}
            disabled={!c.log.trim()}
            onChange={(e) => change({ ...c, closed: e.target.checked })}
          />
          {t(
            "I recorded the reason and want to close this case.",
            "Registré el motivo y quiero cerrar el caso.",
          )}
        </label>
        {c.due && (
          <button
            onClick={() =>
              download("follow-up.ics", reminder(c.due), "text/calendar")
            }
          >
            {t("Download reminder", "Descargar recordatorio")} · {c.due}
          </button>
        )}
      </details>
      <Costs es={es} />
      <h3>{t("Official resources", "Fuentes oficiales")}</h3>
      <p>
        {c.plan === "advantage"
          ? t(
              "Check your Medicare Advantage plan notice for appeal instructions.",
              "Revisa el aviso de Medicare Advantage para apelar.",
            )
          : t(
              "Confirm state and plan rules with the issuing authority. Check facility and clinician coverage separately.",
              "Confirma las reglas del estado y del plan con la autoridad correspondiente. Verifica por separado la cobertura de centros y médicos.",
            )}
      </p>
      <p>
        {c.setting === "ground"
          ? t(
              "Ground ambulance has different protections. Check state rules.",
              "Ambulancia terrestre tiene normas distintas. Revisa las estatales.",
            )
          : c.network === "out" ||
              ["air", "emergency", "hospital"].includes(c.setting)
            ? t(
                "Ask about facility network, consent exceptions and surprise billing protections.",
                "Pregunta por la red del centro, el consentimiento y la protección contra facturas sorpresa.",
              )
            : ""}
      </p>
      <p className="hint">
        {t(
          "Reviewed Dec 24, 2026. Links open public websites.",
          "Revisión del 24 dic 2026. Los enlaces abren sitios públicos.",
        )}
      </p>
      {routes(c).map((s) => (
        <a
          key={s.id}
          className="source"
          target="_blank"
          rel="noreferrer noopener"
          href={s.url}
        >
          {es ? s.es : s.en}
          <ArrowUpRight />
        </a>
      ))}
    </>
  );
}
