import fs from "node:fs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { unzipSync } from "fflate";
import { createHash } from "node:crypto";
import { audit } from "../src/engine.ts";
import { extract } from "../src/parse.ts";
const read = fs.readFileSync;
for (const line of read("dist/SHA256SUMS.txt", "utf8").trim().split("\n")) {
  const [sum, file] = line.split("  ");
  assert.equal(
    createHash("sha256")
      .update(read("dist/" + file))
      .digest("hex"),
    sum,
  );
}
const unpack = (file, dir) => {
  let archive = unzipSync(read(file));
  fs.mkdirSync(dir, { recursive: true });
  for (const [k, v] of Object.entries(archive)) {
    assert.ok(!k.includes("..") && !k.startsWith("/") && !k.includes("\\"));
    fs.mkdirSync(dir + "/" + k.split("/").slice(0, -1).join("/"), {
      recursive: true,
    });
    fs.writeFileSync(dir + "/" + k, v);
  }
  return archive;
};
const archive = unpack("dist/medical-bill-auditor.zip", "work/check");
const root = "work/check/medical-bill-auditor";
const skill = read(root + "/SKILL.md", "utf8");
assert.ok(
  skill.startsWith("---\nname: medical-bill-auditor\ndescription: ") &&
    skill.includes("\n---\n"),
);
for (const m of skill.matchAll(/\]\((references\/[^)]+)\)/g))
  assert.ok(fs.existsSync(root + "/" + m[1]));
const offline = unpack("work/medical-bill-auditor-offline.zip", "work/offline");
assert.ok(
  offline["dist/index.html"] &&
    offline["scripts/serve.mjs"] &&
    offline["vercel.json"],
);
const run = (p, args) =>
  JSON.parse(
    execFileSync(process.execPath, [p, ...args], { encoding: "utf8" }),
  );
for (const f of [
  "fixtures/synthetic/episode-a.json",
  ...Array.from({ length: 6 }, (_, i) => "work/case" + i + ".json"),
]) {
  const flags = ["--input", f, "--as-of", "2026-10-15"];
  const [expected] = audit(JSON.parse(read(f)), flags.at(-1));
  const a = run("src/cli.ts", flags),
    b = run(root + "/scripts/audit.cjs", flags);
  assert.deepEqual(a, b);
  for (const key of ["due", "gap", "credit", "net", "issues", "estimate"])
    assert.deepEqual(a[0][key], expected[key]);
}
const truth = JSON.parse(read("work/truth.json"));
for (const line of truth)
  assert.equal(
    extract([{ text: line, ocr: false }], "x")[0].amount,
    Math.round(Number(line.split("$")[1].replaceAll(",", "")) * 100),
  );
console.log(
  "Release verified. All static checksums, clean extraction, seven CLI parity checks and twelve labeled values passed.",
);
