import React, { useState } from "react";
import { money, usd, type Result } from "./engine.ts";
export function Context({ es, r }: { es: boolean; r: Result }) {
  const t = (a: string, b: string) => (es ? b : a);
  const [rates, F] = useState(["", "", "", "", "", ""]),
    [confirm, C] = useState(false),
    [verified, V] = useState(false);
  const [charge, rate, allowed, deductible, percent, limit] = rates.map(money);
  const possible =
    confirm &&
    allowed !== null &&
    deductible !== null &&
    percent !== null &&
    percent <= 10000 &&
    limit !== null
      ? Math.min(
          limit,
          Math.min(deductible, allowed) +
            Math.round((Math.max(0, allowed - deductible) * percent) / 10000),
        )
      : null;
  const field = (i: number) => (
    <label>
      {
        (es
          ? [
              "Cargo del servicio $",
              "Precio de referencia $",
              "Importe permitido $",
              "Deducible restante $",
              "Coseguro %",
              "Máximo restante $",
            ]
          : [
              "Service charge $",
              "Reference price $",
              "Allowed amount $",
              "Deductible left $",
              "Coinsurance %",
              "Out-of-pocket limit left $",
            ])[i]
      }
      <input
        value={rates[i]}
        inputMode="decimal"
        onChange={(e) => F(rates.map((v, j) => (i === j ? e.target.value : v)))}
      />
    </label>
  );
  return (
    <>
      <details>
        <summary>
          {t(
            "Check a simple plan calculation",
            "Revisar un cálculo sencillo del plan",
          )}
        </summary>
        <p>
          {t(
            "Use verified balances immediately before this claim, including any family limit. Assumes covered services with deductible first, coinsurance next and no copay or exclusions.",
            "Usa saldos verificados anteriores a esta reclamación, incluido el límite familiar. Solo servicios cubiertos con deducible antes del coseguro, sin copago ni exclusiones.",
          )}
        </p>
        <div className="fields">
          {field(2)}
          {field(3)}
          {field(4)}
          {field(5)}
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={confirm}
            onChange={(e) => C(e.target.checked)}
          />
          {t(
            "I verified the plan year, network, benefit order and remaining individual and family limits.",
            "Verifiqué año, red, orden de beneficios y límites individuales y familiares restantes.",
          )}
        </label>
        <p>
          {possible === null
            ? t(
                "Confirm all terms and enter valid amounts to estimate.",
                "Confirma las condiciones y completa los importes.",
              )
            : t("Estimated share", "Parte estimada") +
              " " +
              usd(possible) +
              " · EOB " +
              usd(r.share)}
        </p>
      </details>
      <details>
        <summary>
          {t("Compare a published price", "Comparar un precio publicado")}
        </summary>
        <p>
          {t(
            "Use the hospital price information under Action. Record the source, date, setting and price type in your notes. Compare one matching service at a time.",
            "Consulta precios del hospital en Acción. Anota fuente, fecha, entorno y tipo de precio. Compara un servicio a la vez.",
          )}
        </p>
        <div className="fields">
          {field(0)}
          {field(1)}
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={verified}
            onChange={(e) => V(e.target.checked)}
          />
          {t(
            "Same facility, service, units, plan, price type, time period and setting.",
            "Mismo centro, servicio, unidades, plan, tipo de precio, período y entorno.",
          )}
        </label>
        {verified && charge !== null && rate !== null && (
          <p>
            {t("Price difference", "Diferencia de precio")} {usd(charge - rate)}
          </p>
        )}
      </details>
      <p className="hint">
        {t(
          "Optional comparisons never change your balance or establish an overcharge.",
          "Estas comparaciones no afectan el saldo ni demuestran cargos excesivos.",
        )}
      </p>
    </>
  );
}
