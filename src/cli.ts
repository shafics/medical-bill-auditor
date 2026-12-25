import fs from "node:fs";
import { audit, sample, today } from "./engine.ts";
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
  const result = audit(
    demo
      ? { version: 1, cases: [sample(0, 4)] }
      : JSON.parse(fs.readFileSync(path!, "utf8")),
    flag("--as-of") ?? today(),
  );
  console.log(
    JSON.stringify(
      result.map(({ id, statement, activeEob, retired, ...rest }, i) => ({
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
