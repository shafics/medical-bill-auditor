import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  ReceiptText,
  Download,
  LockKeyhole,
  Files,
  Undo2,
  Plus,
  Globe,
  ChevronRight,
  Check,
  FileSearch,
  BookOpen,
  Scale,
  Trash2,
} from "lucide-react";
import {
  type Case,
  type FileData,
  blank,
  schema,
  sample,
  reconcile,
  usd,
  today,
} from "./engine.ts";
import { encrypted, restore, download } from "./outputs.ts";
import { Info, Action, Results } from "./Panels.tsx";
import { Records } from "./Records.tsx";
import { type Page } from "./parse.ts";
import { ready } from "./reader.ts";
import "./style.css";
const path = "/skills/medical-bills/",
  repo = "https://github.com/shafics/medical-bill-auditor";
const sampleId = location.hash === "#example";
const translations = [
  ["Statement only", "Solo factura"],
  ["Original EOB", "EOB original"],
  ["Deposit", "Depósito"],
  ["Corrected EOB", "EOB corregida"],
  ["New statement", "Nueva factura"],
  ["Payment", "Pago"],
  ["Promised refund", "Promesa"],
  ["Refund received", "Reembolso recibido"],
];
function App() {
  const [es, E] = useState(false),
    t = (a: string, b: string) => (es ? b : a);
  const [data, D] = useState<FileData | null>(
      sampleId ? { version: 1, cases: [sample(0, 4)] } : null,
    ),
    [active, A] = useState(0),
    [tab, T] = useState(sampleId ? 2 : 0),
    [demo, S] = useState(sampleId),
    [stage, G] = useState(4),
    [target, J] = useState<string>(),
    [manual, U] = useState(false),
    [msg, M] = useState(""),
    [loaded, L] = useState(0),
    [pass, P] = useState(""),
    [protect, B] = useState(false),
    [history, H] = useState<FileData[]>([]);
  const images = useRef(new Map<string, Page>()),
    backup = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ready.then((ok) => L(ok ? 1 : -1));
    const hide = (e: PageTransitionEvent) => {
      if (e.persisted) location.replace(path);
    };
    window.addEventListener("pageshow", hide);
    return () => window.removeEventListener("pageshow", hide);
  }, []);
  useEffect(() => {
    document.documentElement.lang = es ? "es" : "en";
  }, [es]);
  const c = data?.cases[active],
    r = c ? reconcile(c) : null;
  function go(i: number, id?: string) {
    T(i);
    J(id);
    U(false);
    M("");
    window.scrollTo(0, 0);
  }
  function open(cases: Case[], isDemo = false, tab = 0) {
    images.current.clear();
    H([]);
    P("");
    B(false);
    D({ version: 1, cases });
    S(isDemo);
    A(0);
    go(tab);
  }
  function load(i = 0, at = 4) {
    G(at);
    open(
      i === 1 ? [sample(1), sample(5)] : [sample(i, i === 0 ? at : 8)],
      true,
      2,
    );
  }
  function start(direct = false) {
    open([blank()], false, direct ? 1 : 0);
    U(direct);
  }
  function clear() {
    if (
      !demo &&
      !confirm(
        t(
          "Clear all cases and edits from this tab? Downloaded files remain on your device.",
          "¿Borrar todos los casos y cambios de esta pestaña? Se conservarán los archivos descargados.",
        ),
      )
    )
      return;
    images.current.clear();
    H([]);
    D(null);
    A(0);
    P("");
    B(false);
    S(false);
    go(0);
    window.history.replaceState(null, "", path);
  }

  function change(v: Case) {
    if (!data) return;
    if (v.events.length > 200) {
      M(t("Record limit reached.", "Límite alcanzado."));
      return;
    }
    H((h) => [...h.slice(-39), data]);
    D({ ...data, cases: data.cases.map((a, i) => (i === active ? v : a)) });
  }
  async function importCase(file: File) {
    try {
      if (file.size > 8100000) throw Error();
      const newData = file.name.endsWith(".json")
        ? schema.parse(JSON.parse(await file.text()))
        : await restore(file, pass);
      if (
        data &&
        !confirm(
          t(
            "Replace the current workspace?",
            "¿Reemplazar los casos actuales?",
          ),
        )
      )
        return;
      open(newData.cases, false, 2);
    } catch {
      M(
        t(
          "Restore failed. Check the password, file size and case format.",
          "Error de restauración. Verifica contraseña, tamaño y formato.",
        ),
      );
    }
  }
  const protection = (
    <details open={protect} onToggle={(e) => B(e.currentTarget.open)}>
      <summary>
        <LockKeyhole />
        {t("Private backup & restore", "Copia privada y restauración")}
      </summary>
      <p>
        {t(
          "Backups include aliases, reviewed amounts, excerpts and notes for every case. Source images are excluded. Use a unique passphrase of 12+ characters. Lost passwords cannot be recovered. Keep exports private, including after clearing.",
          "La copia incluye alias, importes, extractos y notas de todos los casos, sin imágenes. Usa una contraseña única de al menos 12 caracteres. No se puede recuperar. Protege las descargas incluso después de borrar.",
        )}
      </p>
      <label>
        {t("Passphrase", "Contraseña")}
        <input
          value={pass}
          onChange={(e) => P(e.target.value)}
          autoComplete="new-password"
          type="password"
        />
      </label>
      <div className="row">
        {data && (
          <button
            disabled={pass.length < 12}
            onClick={async () => {
              try {
                download(
                  "case.dfb",
                  await encrypted(data, pass),
                  "application/octet-stream",
                );
                P("");
              } catch {
                M(t("Backup failed.", "Error de copia."));
              }
            }}
          >
            {t("Save encrypted file", "Guardar cifrado")}
          </button>
        )}
        {!demo && (
          <>
            <button onClick={() => backup.current?.click()}>
              {t("Restore .dfb or load JSON", "Restaurar .dfb o JSON")}
            </button>
            <input
              hidden
              ref={backup}
              type="file"
              accept=".dfb,.json"
              onChange={(e) => {
                if (e.target.files?.[0]) importCase(e.target.files[0]);
                e.target.value = "";
              }}
            />
          </>
        )}
        {data && (
          <button
            onClick={() => {
              if (
                confirm(
                  t(
                    "Unencrypted JSON includes all records, excerpts and notes. Export privately?",
                    "El JSON sin cifrar incluye registros, extractos y notas. ¿Exportar en privado?",
                  ),
                )
              )
                download(
                  "case.private.json",
                  JSON.stringify(data, null, 2),
                  "application/json",
                );
            }}
          >
            {t("Plain JSON", "JSON sin cifrar")}
          </button>
        )}
      </div>
      {data && (
        <details>
          <summary>{t("Preview case data", "Ver datos del caso")}</summary>
          <pre>{JSON.stringify(data, null, 2)}</pre>
        </details>
      )}
    </details>
  );
  const intro = t(
    "Match your medical bill with your insurance statement and receipts. See what changed and what to ask next.",
    "Compara la factura médica con el seguro y tus recibos. Descubre qué cambió y qué preguntar.",
  );
  const status =
    loaded > 0
      ? t("Reader ready offline", "Lector listo sin conexión")
      : loaded < 0
        ? t("Manual review only", "Solo revisión manual")
        : t("Loading local reader…", "Cargando lector local…");
  const props = c && r ? { c, r, es, change, go } : null;
  return (
    <>
      <header>
        <div className="wrap spread">
          <div className="brand">
            <span>
              <ReceiptText />
            </span>
            <div>
              DepthFirst<small>Medical Bill Auditor</small>
            </div>
          </div>
          <div className="row">
            <button className="link" onClick={() => E(!es)}>
              <Globe />
              {es ? "English" : "Español"}
            </button>
            {data ? (
              <button onClick={clear}>
                <Trash2 />
                {t("Clear", "Borrar")}
              </button>
            ) : (
              <a
                className="button"
                href={repo}
                target="_blank"
                rel="noreferrer"
              >
                GitHub
              </a>
            )}
          </div>
        </div>
      </header>
      <main className="wrap">
        <div role="alert">{msg}</div>
        {!data || !c || !r || !props ? (
          <>
            <section className="hero">
              <div>
                <div className="over">
                  <ShieldCheck />
                  {t("Private by default", "Privado por defecto")}
                </div>
                <h1>
                  {t("What do I", "¿Cuánto")}
                  <br />
                  <em>{t("still owe?", "debo aún?")}</em>
                </h1>
                <p>{intro}</p>
                <div className="row">
                  <button className="primary" onClick={() => start()}>
                    {t("Review my bill", "Revisar factura")}
                    <ArrowRight />
                  </button>
                  <button onClick={() => load()}>
                    {t("Try a sample", "Ver ejemplo")}
                  </button>
                </div>
                <button className="link manual" onClick={() => start(true)}>
                  <Plus />
                  {t("Enter amounts manually", "Ingresar importes")}
                </button>
              </div>
              <div className="art">
                <div className="paper">
                  <div className="spread">
                    <div className="over">{t("Example review", "Ejemplo")}</div>
                    <ReceiptText />
                  </div>
                  <div className="spread strike">
                    {t("Original statement", "Factura original")}
                    <b>$300</b>
                  </div>
                  <div className="spread">
                    {t("Corrected patient share", "Importe corregido")}
                    <b>$200</b>
                  </div>
                  <div className="spread">
                    {t("Deposit already paid", "Depósito ya pagado")}
                    <b>− $100</b>
                  </div>
                  <div className="balance">
                    {t("Estimated balance", "Saldo estimado")}
                    <strong>
                      $100<small>.00</small>
                    </strong>
                  </div>
                  <button className="link" onClick={() => load()}>
                    {t(
                      "Trace the $200 difference",
                      "Revisar los $200 de diferencia",
                    )}
                    <ChevronRight />
                  </button>
                </div>
                <div className="stamp">
                  <Check />
                </div>
              </div>
            </section>
            <section className="trust">
              <LockKeyhole />
              <div>
                <b>
                  {t(
                    "Your documents stay on this device.",
                    "Tus documentos se quedan en este dispositivo.",
                  )}
                </b>
                <p>
                  {t(
                    "No account or uploads. Closing or reloading clears your work. Use aliases and a private device.",
                    "Sin cuenta ni envíos. Cerrar o recargar borra tus cambios. Usa alias y un dispositivo privado.",
                  )}
                </p>
              </div>
              <span className="badge">{status}</span>
            </section>
            <section className="features">
              {[
                [
                  <Files />,
                  t("Gather the records", "Reúne tus documentos"),
                  t(
                    "Use a bill, an explanation of benefits (EOB) and receipts. Review a PDF, image or typed amount.",
                    "Usa factura, explicación de beneficios (EOB) y recibos en PDF, imagen o texto.",
                  ),
                ],
                [
                  <Scale />,
                  t("Compare each amount", "Compara los importes"),
                  t(
                    "Follow corrected claims, payments and refunds. Missing facts stay open.",
                    "Sigue correcciones, pagos y reembolsos. Los datos faltantes quedan abiertos.",
                  ),
                ],
                [
                  <FileSearch />,
                  t("Prepare your request", "Prepara tu solicitud"),
                  t(
                    "Draft a letter, plan a call or export a summary. You decide what to send.",
                    "Prepara una carta, llamada o resumen. Tú decides qué enviar.",
                  ),
                ],
              ].map(([icon, title, detail], i) => (
                <article key={i}>
                  {icon}
                  <h3>{title}</h3>
                  <p>{detail}</p>
                </article>
              ))}
            </section>
            {protection}
            <details>
              <summary>
                <Download />
                {t("Downloads and offline use", "Descargas y uso sin conexión")}
              </summary>
              <p>
                {t(
                  "Once loaded, this tab works offline. For a fresh offline start use the web bundle from the release with Node 24. Chat uploads have separate privacy policies.",
                  "Esta pestaña funciona sin conexión tras la carga. Para iniciar sin conexión usa la descarga web con Node 24. Los chats tienen sus propias políticas.",
                )}
              </p>
              <div className="row">
                <a href={path + "medical-bill-auditor.zip"}>
                  {t("Skill ZIP", "Herramienta ZIP")}
                </a>
                <a href={path + "examples.zip"}>
                  {t("Fictional records", "Ejemplos ficticios")}
                </a>
                <a href={repo + "/releases/tag/v1.0.0"}>
                  {t("Release & downloads", "Versión y descargas")}
                </a>
                <a href={path + "licenses.txt"}>{t("Licenses", "Licencias")}</a>
              </div>
            </details>
          </>
        ) : (
          <>
            <div className="spread heading">
              <h2>
                {demo
                  ? t("Fictional example", "Ejemplo ficticio")
                  : t("Review my bill", "Revisar factura")}
              </h2>
              {demo ? (
                <button onClick={() => start()}>
                  {t("Start my own", "Empezar mi caso")}
                  <ArrowRight />
                </button>
              ) : (
                <button
                  disabled={!history.length}
                  onClick={() => {
                    D(history.at(-1)!);
                    H(history.slice(0, -1));
                    go(2);
                  }}
                >
                  <Undo2 />
                  {t("Undo", "Deshacer")}
                </button>
              )}
            </div>
            {demo && (
              <section className="demo">
                <label>
                  {t("Scenario", "Ejemplo")}
                  <select
                    value={Number(c.id.slice(4)) === 5 ? 1 : c.id.slice(4)}
                    onChange={(e) => load(Number(e.target.value))}
                  >
                    {(es
                      ? [
                          "EOB corregida",
                          "Dos proveedores",
                          "Denegación",
                          "Pago propio",
                          "Seguro secundario",
                        ]
                      : [
                          "Corrected EOB",
                          "Two providers",
                          "Denial",
                          "Self-pay estimate",
                          "Secondary pending",
                        ]
                    ).map((x, i) => (
                      <option key={i} value={i}>
                        {x}
                      </option>
                    ))}
                  </select>
                </label>
                {c.id === "case0" && (
                  <>
                    <label>
                      {t("Evidence available", "Documentos disponibles")}
                      <select
                        value={stage}
                        onChange={(e) => load(0, +e.target.value)}
                      >
                        {translations.map((v, i) => (
                          <option key={i} value={i + 1}>
                            {i + 1}. {v[es ? 1 : 0]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="row">
                      <button
                        disabled={stage === 1}
                        onClick={() => load(0, stage - 1)}
                        aria-label={t("Previous", "Anterior")}
                      >
                        <ArrowLeft />
                      </button>
                      <button
                        onClick={() => load(0, stage === 8 ? 1 : stage + 1)}
                      >
                        {stage === 8
                          ? t("Replay", "Repetir")
                          : t("Next event", "Siguiente")}
                        <ArrowRight />
                      </button>
                    </div>
                  </>
                )}
              </section>
            )}
            {data.cases.length > 1 && (
              <details>
                <summary>
                  {t("Separate balances", "Saldos por separado")}
                </summary>
                {data.cases.map((a, i) => {
                  const n = reconcile(a);
                  return (
                    <div className="spread" key={i}>
                      #{i + 1} {a.alias} {a.provider}{" "}
                      <b>
                        {n.credit ? t("Credit", "Crédito") : t("Due", "Saldo")}{" "}
                        {usd(n.credit || n.due)}
                      </b>
                    </div>
                  );
                })}
                <p>
                  {t(
                    "Do not combine provider accounts. Unknown amounts are excluded.",
                    "No combines cuentas de proveedores. Se excluyen los importes desconocidos.",
                  )}
                </p>
              </details>
            )}
            <section className="workspace">
              <aside>
                <div className="summary">
                  <div className="over">
                    {r.credit
                      ? t("Possible credit", "Posible crédito")
                      : t("Estimated due", "Saldo estimado")}
                  </div>
                  <strong id="result" aria-live="polite">
                    {r.due === null
                      ? t("Unknown", "Sin determinar")
                      : usd(r.credit || r.due)}
                  </strong>
                  {[
                    [t("Statement", "Factura"), r.asked],
                    [t("Patient share", "Parte del paciente"), r.share],
                    [t("Net paid", "Pagado neto"), r.net],
                    [t("Separate credits", "Créditos"), r.credits],
                  ].map(([l, v]) => (
                    <div className="spread" key={l}>
                      {l}
                      <b>{usd(v as number | null)}</b>
                    </div>
                  ))}
                  <small>
                    {r.due === null
                      ? t(
                          "Check missing records before relying on an amount.",
                          "Revisa los datos faltantes.",
                        )
                      : t(
                          "Confirm with your provider.",
                          "Confirma con tu proveedor.",
                        )}
                  </small>
                </div>
                {c.due && (
                  <div className="notice">
                    {t("Notice deadline", "Plazo del aviso")} · {c.due}
                  </div>
                )}
                <label>
                  {t("Case", "Caso")}
                  <select
                    value={active}
                    onChange={(e) => {
                      A(+e.target.value);
                      H([]);
                      go(2);
                    }}
                  >
                    {data.cases.map((a, i) => (
                      <option value={i} key={i}>
                        #{i + 1} {a.alias} {a.provider} {a.closed ? "✓" : ""}
                      </option>
                    ))}
                  </select>
                </label>
                {!demo && (
                  <button
                    className="link"
                    disabled={data.cases.length >= 40}
                    onClick={() => {
                      D({ ...data, cases: [...data.cases, blank()] });
                      A(data.cases.length);
                      H([]);
                      go(0);
                    }}
                  >
                    <Plus />
                    {t("Add separate case", "Añadir caso")}
                  </button>
                )}
                <p className="hint">
                  {status} ·{" "}
                  {t(
                    "Reloading clears this session.",
                    "Recargar borra la sesión.",
                  )}
                </p>
              </aside>
              <div className="panel">
                <nav>
                  {(es
                    ? ["Caso", "Registros", "Cálculo", "Acción"]
                    : ["Case", "Records", "Balance", "Action"]
                  ).map((v, i) => (
                    <button
                      className={tab === i ? "on" : ""}
                      aria-current={tab === i ? "step" : undefined}
                      key={i}
                      onClick={() => go(i)}
                    >
                      {v}
                    </button>
                  ))}
                </nav>
                <div className="body" key={c.id + "-" + tab + "-" + target}>
                  {tab === 0 ? (
                    <Info {...props} />
                  ) : tab === 1 ? (
                    demo ? (
                      <>
                        <h2>{t("Source records", "Registros")}</h2>
                        {c.events.map((e, i) => (
                          <p key={e.id}>
                            #{i + 1} · {e.on} · {e.source} · {usd(e.amount)}
                          </p>
                        ))}
                        <p>
                          {t(
                            "Start your own case to import files.",
                            "Inicia tu propio caso para importar archivos.",
                          )}
                        </p>
                      </>
                    ) : (
                      <Records
                        {...props}
                        previews={images.current}
                        initial={target}
                        quick={manual}
                      />
                    )
                  ) : tab === 2 ? (
                    <Results {...props} />
                  ) : (
                    <Action {...props} key={String(es)} />
                  )}
                  {tab < 2 && (
                    <button className="next" onClick={() => go(2)}>
                      {t("Check balance", "Ver saldo")}
                      <ArrowRight />
                    </button>
                  )}
                </div>
              </div>
            </section>
            {!demo && protection}
          </>
        )}
        <footer>
          <BookOpen />
          <p>
            {t(
              "For US billing review. Verify records, deadlines and coverage with the provider and plan. This tool does not provide medical or legal advice.",
              "Para facturas de EE. UU. Confirma datos, plazos y cobertura con el proveedor y el seguro. No ofrece asesoramiento médico ni legal.",
            )}
          </p>
          <a href={repo} target="_blank" rel="noreferrer">
            v1.0.0 ↗
          </a>
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
