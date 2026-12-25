import React, { useState, useRef, useEffect } from "react";
import {
  FilePlus2,
  SquarePen,
  FileText,
  X,
  Check,
  Trash2,
  ZoomIn,
} from "lucide-react";
import {
  entry,
  kinds,
  usd,
  money,
  today,
  type Case,
  type Item,
  type Kind,
} from "./engine.ts";
import { type Page, extract } from "./parse.ts";
import { parseFile, ready } from "./reader.ts";
export const names = [
  ["Statement balance", "Saldo de factura"],
  ["Final EOB share", "Parte del paciente (EOB)"],
  ["Corrected EOB share", "EOB corregida"],
  ["Settled payment", "Pago confirmado"],
  ["Settled refund", "Reembolso recibido"],
  ["Separate provider credit", "Crédito adicional"],
  ["Promised refund", "Reembolso prometido"],
  ["Reversed payment", "Pago anulado"],
  ["Pending claim", "Reclamación pendiente"],
  ["Denial", "Denegación"],
  ["Void claim", "Reclamación anulada"],
  ["Good faith estimate", "Presupuesto de buena fe"],
  ["Initial bill", "Factura inicial"],
  ["Service detail only", "Solo detalle"],
  ["Collection notice", "Aviso de cobro"],
  ["Unknown document", "Documento desconocido"],
];
export const name = (kind: Kind, es: boolean) =>
  names[kinds.indexOf(kind)][es ? 1 : 0];
type Edit = { event: Item; preview?: Page };
const keys = [
  "billed",
  "adjustment",
  "allowed",
  "planPaid",
  "deductible",
  "copay",
  "coinsurance",
] as const;
const titles = [
  ["Billed", "Facturado"],
  ["Adjustment", "Ajuste"],
  ["Allowed", "Permitido"],
  ["Plan paid", "Pago del seguro"],
  ["Deductible", "Deducible"],
  ["Copay", "Copago"],
  ["Coinsurance", "Coseguro"],
];
const fmt = (v: number | null) => (v === null ? "" : (v / 100).toFixed(2));
function Form({
  record,
  c,
  es,
  save,
  cancel,
}: {
  record: Edit;
  c: Case;
  es: boolean;
  save: (e: Item) => void;
  cancel: () => void;
}) {
  const { event: e, preview } = record;
  const [kind, K] = useState(e.kind),
    [msg, M] = useState(""),
    [zoom, Z] = useState(false);
  const t = (a: string, b: string) => (es ? b : a);
  function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const data = new FormData(ev.currentTarget),
      val = (k: string) => String(data.get(k) ?? "").trim();
    try {
      function n(k: string) {
        if (!val(k)) return null;
        const value = money(val(k));
        if (value === null) throw Error();
        return value;
      }
      const a = entry.parse({
        ...e,
        kind,
        amount: n("amount"),
        ref: val("ref"),
        on: val("on"),
        replaces: val("replaces"),
        duplicateChecked: data.has("checked"),
        ...Object.fromEntries(keys.map((k) => [k, n(k)])),
      });
      if (
        a.amount === null &&
        ![
          "pending",
          "denial",
          "void",
          "collection",
          "detail",
          "unknown",
        ].includes(kind)
      )
        throw Error();
      save(a);
    } catch {
      M(
        t(
          "Check the date and USD amounts. Use positive amounts or explicit zero, with a decimal point.",
          "Revisa la fecha y los importes en USD. Usa números positivos o cero y punto decimal.",
        ),
      );
    }
  }
  return (
    <form className="editor" onSubmit={submit} autoComplete="off">
      <div className="spread">
        <h3>
          {t("Review record", "Revisar registro")} · {t("Page", "Página")}{" "}
          {e.page}
        </h3>
        <button type="button" onClick={cancel}>
          <X />
          {t("Cancel", "Cancelar")}
        </button>
      </div>
      <p className="hint">{e.source}</p>
      {preview && (
        <details open>
          <summary>
            {preview.ocr ? "OCR • " : ""}
            {t("Review the source", "Revisar la fuente")}
          </summary>
          {preview.image && (
            <>
              <button type="button" onClick={() => Z(!zoom)}>
                <ZoomIn />
                {t("Zoom", "Ampliar")}
              </button>
              <div className="preview">
                <img
                  alt={t("Original document page", "Página original")}
                  style={{ width: zoom ? "190%" : "100%" }}
                  src={preview.image}
                />
              </div>
            </>
          )}
          <pre>{preview.text}</pre>
        </details>
      )}
      <div className="fields">
        <label>
          {t("Record type", "Tipo de registro")}
          <select value={kind} onChange={(ev) => K(ev.target.value as Kind)}>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {name(k, es)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Posted or issued", "Fecha de emisión")}
          <input name="on" type="date" defaultValue={e.on} required />
        </label>
        <label>
          {t("Amount in USD", "Importe en USD")}
          <input
            inputMode="decimal"
            name="amount"
            defaultValue={fmt(e.amount)}
            placeholder="0.00"
          />
        </label>
        <label>
          {t("Reference alias", "Referencia abreviada")}
          <input name="ref" defaultValue={e.ref} maxLength={80} />
        </label>
      </div>
      {["pending", "denial", "correction", "void"].includes(kind) && (
        <label>
          {t("Explicitly replaces", "Sustituye expresamente")}
          <select
            name="replaces"
            required={kind === "correction"}
            defaultValue={e.replaces}
          >
            <option value="">{t("None", "Ninguno")}</option>
            {c.events.map(
              (a, i) =>
                a.id !== e.id &&
                ["eob", "denial", "pending", "correction", "void"].includes(
                  a.kind,
                ) && (
                  <option key={a.id} value={a.id}>
                    #{i + 1} {name(a.kind, es)} · {a.on} · {usd(a.amount)}
                  </option>
                ),
            )}
          </select>
        </label>
      )}
      {["eob", "correction"].includes(kind) && (
        <details>
          <summary>
            {t("Optional EOB math checks", "Verificar cálculos de la EOB")}
          </summary>
          <p>
            {t(
              "Use only amounts for the same covered services. Leave unknown fields blank.",
              "Usa los mismos servicios cubiertos. Deja los importes desconocidos en blanco.",
            )}
          </p>
          <div className="fields">
            {keys.map((k, i) => (
              <label key={k}>
                {titles[i][es ? 1 : 0]}
                <input name={k} inputMode="decimal" defaultValue={fmt(e[k])} />
              </label>
            ))}
          </div>
        </details>
      )}
      {["payment", "refund", "credit", "reversal"].includes(kind) && (
        <label className="check">
          <input
            type="checkbox"
            name="checked"
            defaultChecked={e.duplicateChecked}
          />
          {t(
            "I verified this is distinct from any same-day transaction for the same amount.",
            "Verifiqué que no es otra copia de una transacción por el mismo importe.",
          )}
        </label>
      )}
      <label className="check">
        <input type="checkbox" required />
        {t(
          "I checked this amount, date, sign and allocation against the source.",
          "Verifiqué el importe, la fecha, el signo y la asignación con la fuente.",
        )}
      </label>
      <p role="alert">{msg}</p>
      <button className="primary">
        <Check />
        {t("Confirm record", "Confirmar registro")}
      </button>
    </form>
  );
}
export function Records({
  c,
  es,
  change,
  previews,
  initial,
  quick,
}: {
  c: Case;
  es: boolean;
  change: (c: Case) => void;
  previews: Map<string, Page>;
  initial?: string;
  quick?: boolean;
}) {
  const t = (a: string, b: string) => (es ? b : a);
  const manual = (): Edit => ({
    event: entry.parse({
      id: crypto.randomUUID(),
      kind: "bill",
      amount: null,
      on: today(),
    }),
  });
  const existing = c.events.find((a) => a.id === initial);
  const [queue, Q] = useState<Edit[]>(
      existing
        ? [{ event: existing, preview: previews.get(existing.id) }]
        : quick
          ? [manual()]
          : [],
    ),
    [msg, M] = useState(""),
    [paste, P] = useState(""),
    [busy, B] = useState(false),
    [loaded, L] = useState(false);
  const controller = useRef<AbortController | null>(null),
    file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ready.then(L);
    return () => controller.current?.abort();
  }, []);
  const items = (pages: Page[], hash: string) =>
    extract(pages, hash).map((a, i) => ({
      event: entry.parse({
        id: crypto.randomUUID(),
        kind: a.kind,
        on: today(),
        amount: a.amount,
        source: a.source,
        page: a.page,
      }),
      preview: pages[i],
    }));
  async function read(files: File[]) {
    const ctrl = new AbortController();
    controller.current = ctrl;
    const timer = setTimeout(() => ctrl.abort(), 120000);
    if (c.complete) change({ ...c, complete: false });
    B(true);
    M(t("Reading on this device…", "Leyendo en este dispositivo…"));
    try {
      const all: Edit[] = [],
        seen = new Set<string>();
      let skipped = 0;
      if (files.length > 8) throw Error();
      for (const f of files) {
        const x = await parseFile(f, es ? "spa" : "eng", ctrl.signal, (txt) =>
          M(es ? "Procesando páginas…" : txt),
        );
        if (
          seen.has(x.hash) ||
          c.events.some((a) => a.source.includes("• " + x.hash.slice(0, 8)))
        ) {
          skipped++;
          continue;
        }
        seen.add(x.hash);
        all.push(...items(x.pages, x.hash));
        if (all.length > 28) throw Error();
      }
      ctrl.signal.throwIfAborted();
      Q(all);
      M(
        skipped
          ? t(
              "Previously seen file skipped. Review existing pages or enter missing rows manually.",
              "Archivo repetido omitido. Revisa las páginas o añade las filas manualmente.",
            )
          : "",
      );
    } catch {
      M(
        t(
          "Stopped. Use up to eight unlocked PDFs, PNGs or JPEGs (16 MB and 20 pages each, 28 pages total), or enter amounts manually.",
          "Proceso detenido. Usa hasta ocho PDF, PNG o JPEG desbloqueados (16 MB y 20 páginas por archivo, 28 en total) o ingresa los datos manualmente.",
        ),
      );
    } finally {
      clearTimeout(timer);
      B(false);
    }
  }
  function save(a: Item) {
    const edit = c.events.some((t) => t.id === a.id);
    if (queue[0].preview) previews.set(a.id, queue[0].preview);
    change({
      ...c,
      complete: false,
      closed: false,
      events: edit
        ? c.events.map((v) => (v.id === a.id ? a : v))
        : [...c.events, a],
    });
    Q(queue.slice(1));
  }
  return (
    <>
      <h2>{t("Records", "Registros")}</h2>
      <p>
        {t(
          "Use one account, one claim and one provider per case. Add a receipt and its posting once. A replacement must link to its earlier decision.",
          "Usa una cuenta, una reclamación y un proveedor por caso. Cuenta cada recibo una sola vez. Vincula cada corrección a su decisión anterior.",
        )}
      </p>
      <p role="status">{msg}</p>
      {queue.length ? (
        <>
          <b>
            {queue.length} {t("to review", "por revisar")}
          </b>
          <Form
            key={queue[0].event.id}
            record={queue[0]}
            save={save}
            c={c}
            es={es}
            cancel={() => Q(queue.slice(1))}
          />
        </>
      ) : busy ? (
        <button onClick={() => controller.current?.abort()}>
          {t("Stop", "Detener")}
        </button>
      ) : (
        <>
          <div className="row">
            <button
              className="primary"
              disabled={!loaded}
              onClick={() => file.current?.click()}
            >
              <FilePlus2 />
              {t("Add PDF or image", "Añadir PDF o imagen")}
            </button>
            <input
              hidden
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              multiple
              ref={file}
              onChange={(e) => {
                if (e.target.files?.length) read([...e.target.files]);
                e.target.value = "";
              }}
            />
            <button onClick={() => Q([manual()])}>
              <SquarePen />
              {t("Enter amounts manually", "Ingresar importes")}
            </button>
          </div>
          <details>
            <summary>{t("Paste a document excerpt", "Pegar texto")}</summary>
            <textarea
              aria-label={t("Excerpt", "Extracto")}
              maxLength={5000}
              value={paste}
              onChange={(e) => P(e.target.value)}
            />
            <button
              disabled={!paste.trim()}
              onClick={() => {
                if (c.complete) change({ ...c, complete: false });
                Q(items([{ ocr: false, text: paste }], "paste"));
                P("");
              }}
            >
              {t("Review excerpt", "Revisar texto")}
            </button>
          </details>
          <p className="hint">
            {t(
              "One suggestion per page. Add other lines manually. Dates default to today. Verify every field. PDF, PNG or JPG. Keep files under 16 MB.",
              "Una sugerencia por página. Añade otras filas manualmente. La fecha inicial es hoy. Comprueba todos los campos. PDF, PNG o JPG de hasta 16 MB.",
            )}
          </p>
          {c.events.map((a, i) => (
            <div className="record" key={a.id}>
              <button
                className="link"
                onClick={() => Q([{ event: a, preview: previews.get(a.id) }])}
              >
                <FileText />#{i + 1} {name(a.kind, es)} · {a.on}
              </button>
              <b>{usd(a.amount)}</b>
              <button
                aria-label={t("Remove", "Eliminar") + " " + (i + 1)}
                onClick={() =>
                  change({
                    ...c,
                    complete: false,
                    events: c.events.filter((e) => e.id !== a.id),
                  })
                }
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </>
      )}
    </>
  );
}
