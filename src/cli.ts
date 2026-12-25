import fs from "node:fs";
import { bridge } from "./check.ts";
import { schema, reconcile, sample, today } from "./engine.ts";
try {
  const args = process.argv.slice(2);
  const flag = (k: string) =>
    args.includes(k) ? args[args.indexOf(k) + 1] : undefined;
  const path = flag("--input"),
    demo = args.includes("--demo");
  if (
    !demo &&
    (!path || !path.endsWith(".json") || fs.statSync(path).size > 2000000)
  )
    throw Error();
  const data = schema.parse(
    demo
      ? { version: 1, cases: [sample(0, 4)] }
      : JSON.parse(fs.readFileSync(path!, "utf8")),
  );
  const asOf = flag("--as-of") ?? today();
  const result = data.cases.map((c) => {
    const r = reconcile(c, asOf);
    const b = bridge(c, r, asOf);
    return {
      ...r,
      statementBridge: b ? { priorDue: b.priorDue, values: b.values } : null,
    };
  });
  console.log(
    JSON.stringify(
      result.map(({ statement, activeEob, retired, ...rest }, i) => ({
        case: i + 1,
        ...rest,
      })),
      null,
      2,
    ),
  );
} catch {
  console.error(
    "Use --demo or --input case.json [--as-of YYYY-MM-DD]. Check schema, size, currency and record IDs.",
  );
  process.exitCode = 2;
}
