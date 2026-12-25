import { build } from "esbuild";
import fs from "node:fs";
import { zipSync } from "fflate";
import { createHash } from "node:crypto";
import { assets } from "./assets.mjs";
import { sample, schema } from "../src/engine.ts";

import { PDFDocument, StandardFonts } from "pdf-lib";
import { z } from "zod";
process.env.TZ = "UTC";
const dir = "dist/",
  skill = "skills/medical-bill-auditor/",
  read = fs.readFileSync,
  write = fs.writeFileSync;
fs.rmSync(dir, { recursive: true, force: true });
const parts = assets();
fs.mkdirSync("work", { recursive: true });
const prefix = "/skills/medical-bills/";
await build({
  entryPoints: ["src/main.tsx"],
  outfile: dir + "app.js",
  format: "esm",
  target: "es2022",
  bundle: true,
  minify: true,
  jsx: "automatic",
  define: {
    PARTS: JSON.stringify(parts),
    "process.env.NODE_ENV": '"production"',
  },
  legalComments: "inline",
});
await build({
  entryPoints: ["src/cli.ts"],
  outfile: skill + "scripts/audit.cjs",
  target: "node24",
  platform: "node",
  bundle: true,
  minify: true,
  format: "cjs",
});
const fonts = ["dm-sans", "manrope"]
  .map(
    (name, i) =>
      `@font-face{font-family:${i ? "Manrope" : "DM"};font-weight:200 900;font-display:swap;src:url(data:font/woff2;base64,${read("node_modules/@fontsource-variable/" + name + "/files/" + name + "-latin-wght-normal.woff2").toString("base64")}) format('woff2')}`,
  )
  .join("");
write(dir + "app.css", fonts + read(dir + "app.css", "utf8"));
const html = read("index.html", "utf8");
write(dir + "index.html", html);
const fixed = (d) => JSON.stringify(d, null, 2) + "\n";
write("schemas/case.json", fixed(z.toJSONSchema(schema)));
write(
  "fixtures/synthetic/episode-a.json",
  fixed({ version: 1, cases: [sample(0, 4)] }),
);
for (let i = 0; i < 6; i++)
  write("work/case" + i + ".json", fixed({ version: 1, cases: [sample(i)] }));
if (fs.existsSync("docs/overview.png"))
  fs.copyFileSync("docs/overview.png", dir + "overview.png");
const licenses = [];
for (const name of [
  "react",
  "react-dom",
  "scheduler",
  "lucide-react",
  "@fontsource-variable/manrope",
  "@fontsource-variable/dm-sans",
  "pdf-lib",
  "pdfjs-dist",
  "tesseract.js",
  "tesseract.js-core",
  "@tesseract.js-data/eng",
  "@tesseract.js-data/spa",
  "fflate",
  "zod",
  "@pdf-lib/standard-fonts",
  "@pdf-lib/upng",
  "pako",
  "bmp-js",
  "is-url",
  "wasm-feature-detect",
  "regenerator-runtime",
  "tslib",
]) {
  const p = "node_modules/" + name + "/";
  if (!fs.existsSync(p + "package.json")) continue;
  const parent = JSON.parse(read(p + "package.json", "utf8"));
  const file = fs
    .readdirSync(p)
    .find((f) => /^(licen[sc]e|copyright)(\..+)?$/i.test(f));
  licenses.push(
    name +
      " " +
      parent.version +
      " • " +
      parent.license +
      "\n" +
      (file ? read(p + file, "utf8") : (parent.repository?.url ?? "")),
  );
}
licenses.push(
  read("node_modules/tesseract.js/dist/worker.min.js.LICENSE.txt", "utf8"),
);
write(dir + "licenses.txt", licenses.join("\n\n"));

fs.copyFileSync("LICENSE", skill + "LICENSE");
fs.copyFileSync("schemas/case.json", skill + "references/case.json");
fs.copyFileSync(
  "fixtures/synthetic/episode-a.json",
  skill + "references/example.json",
);
write(skill + "NOTICE.txt", read("node_modules/zod/LICENSE"));
const zip = (paths, root, prefix) =>
  zipSync(
    Object.fromEntries(
      paths.map((p) => {
        if (
          !/^[A-Za-z0-9_.-][A-Za-z0-9_./-]*$/.test(p) ||
          p.includes("..") ||
          !fs.lstatSync(root + p).isFile()
        )
          throw Error("Unexpected entry");
        return [prefix + p, read(root + p)];
      }),
    ),
    { mtime: new Date("2026-01-01T12:00:00Z") },
  );

write(
  dir + "medical-bill-auditor.zip",
  zip(
    [
      "SKILL.md",
      "LICENSE",
      "NOTICE.txt",
      "agents/openai.yaml",
      "references/case.json",
      "references/example.json",
      "references/guide.md",
      "scripts/audit.cjs",
    ],
    skill,
    "medical-bill-auditor/",
  ),
);
const { createCanvas } = await import("@napi-rs/canvas");
const samples = [
  "Amount due: $300.00",
  "Patient responsibility: $300.00",
  "Deposit paid: $100.00",
  "Corrected patient share: $200.00",
  "Balance due: $100.00",
  "Payment received: $150.00",
  "Refund issued: $50.00",
  "Amount due: $0.00",
  "Patient payment: $1,288.27",
  "Balance due: $18.32",
  "Your share: $49.37",
  "Patient responsibility: $600.00",
];
const files = [];
for (const [i, line] of samples.entries()) {
  const date =
    ["09-10", "09-08", "09-04", "09-12", "09-15", "09-18", "09-24"][i] ??
    "10-01";
  const rows = [
    "FICTIONAL EXAMPLE",
    "Practice account A    /    2026-" + date,
    line,
  ];
  const f = "example-" + i;
  const doc = await PDFDocument.create(),
    font = await doc.embedFont(StandardFonts.Helvetica);
  doc.setCreationDate(new Date("2026-10-01T12:00:00Z"));
  doc.setModificationDate(doc.getCreationDate());
  const p = doc.addPage([612, 792]);
  rows.forEach((text, j) =>
    p.drawText(text, { x: 48, y: 736 - 50 * j, size: j === 2 ? 20 : 14, font }),
  );
  write("work/" + f + ".pdf", await doc.save());
  const canvas = createCanvas(1300, 425),
    ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 1300, 425);
  ctx.fillStyle = "#172e37";
  ctx.font = "42px sans-serif";
  rows.forEach((text, j) => ctx.fillText(text, 52, 92 + j * 110));
  write("work/" + f + ".png", canvas.toBuffer("image/png"));
  files.push(f + ".pdf", f + ".png");
}
write("work/truth.json", fixed(samples));
write(
  dir + "examples.zip",
  zip(
    [...files, ...Array.from({ length: 6 }, (_, i) => "case" + i + ".json")],
    "work/",
    "examples/",
  ),
);
write(
  dir + "SHA256SUMS.txt",
  fs
    .readdirSync(dir)
    .sort()
    .map(
      (f) =>
        createHash("sha256")
          .update(read(dir + f))
          .digest("hex") +
        "  " +
        f,
    )
    .join("\n") + "\n",
);
const offline = {
  ...Object.fromEntries(
    fs.readdirSync(dir).map((f) => ["dist/" + f, read(dir + f)]),
  ),
  "scripts/serve.mjs": read("scripts/serve.mjs"),
  "vercel.json": read("vercel.json"),
  "START.txt": Buffer.from(
    "Node 24 required. From this directory run node scripts/serve.mjs and open http://127.0.0.1:4307/skills/medical-bills. No network or npm packages needed. Keep personal data out of this directory.",
  ),
};
write(
  "work/medical-bill-auditor-offline.zip",
  zipSync(offline, { level: 1, mtime: new Date("2026-01-01T12:00:00Z") }),
);
