import fs from "node:fs";
import { gzipSync } from "node:zlib";
export function assets() {
  fs.mkdirSync("dist", { recursive: true });
  const parts = {};
  for (const [k, path] of Object.entries({
    pdf: "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    ocr: "tesseract.js/dist/worker.min.js",
    core: "tesseract.js-core/tesseract-core-lstm.wasm.js",
    eng: "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
    spa: "@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz",
  })) {
    const data = fs.readFileSync("node_modules/" + path);
    const bytes = path.endsWith(".gz") ? data : gzipSync(data, { level: 9 });
    parts[k] = [];
    for (let i = 0; i < bytes.length; i += 1050000) {
      const name = k + parts[k].length + ".bin";
      fs.writeFileSync("dist/" + name, bytes.subarray(i, i + 1050000));
      parts[k].push(name);
    }
  }
  return parts;
}
