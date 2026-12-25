import * as pdf from "pdfjs-dist/legacy/build/pdf.mjs";
import { createWorker } from "tesseract.js";
import { gunzipSync } from "fflate";
import { extract } from "./parse.ts";
declare const PARTS: Record<string, string[]>;
const path = "/skills/medical-bills/";
const get = async (k: string) => {
  const files = await Promise.all(
    PARTS[k].map(async (file) => {
      const r = await fetch(path + file, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
      if (!r.ok) throw Error("Missing reader file");
      return r.arrayBuffer();
    }),
  );
  return new Uint8Array(await new Blob(files).arrayBuffer());
};
const kit: Record<string, Uint8Array> = {};
export const ready = Promise.all(
  Object.keys(PARTS).map(async (k) => {
    kit[k] = await get(k);
  }),
).then(
  () => true,
  () => false,
);
function js(d: Uint8Array) {
  return URL.createObjectURL(
    new Blob([gunzipSync(d).slice().buffer], { type: "text/javascript" }),
  );
}
export async function parseFile(
  file: File,
  lang: string,
  signal: AbortSignal,
  progress: (s: string) => void,
) {
  if (file.size > 16 * 1024 * 1024 || !file.size)
    throw Error("Use a readable file up to 16 MB.");
  if (!(await ready))
    throw Error("Reader unavailable. Reload online or enter details manually.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))]
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
  const header = new TextDecoder().decode(bytes.slice(0, 5));
  const urls: string[] = [];
  const url = (k: string) => {
    const u = js(kit[k]);
    urls.push(u);
    return u;
  };
  const pages: { text: string; ocr: boolean; image?: string }[] = [];
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  let task: ReturnType<typeof pdf.getDocument> | undefined;
  let ended = false;
  const stop = () => {
    if (ended) return;
    ended = true;
    worker?.terminate();
    task?.destroy().catch(() => {});
    urls.forEach((u) => URL.revokeObjectURL(u));
  };
  signal.throwIfAborted();
  signal.addEventListener("abort", stop, { once: true });
  const recognize = async (c: HTMLCanvasElement) => {
    signal.throwIfAborted();
    progress(`Reading scan on page ${pages.length + 1}…`);
    if (!worker) {
      const model = URL.createObjectURL(new Blob([kit[lang].slice().buffer]));
      const boot =
        "const loadModel=self.fetch.bind(self);self.fetch=u=>String(u).endsWith('.traineddata.gz')?loadModel(" +
        JSON.stringify(model) +
        "):Promise.reject(Error('Offline only'));\n";
      const workerPath = URL.createObjectURL(
        new Blob(
          [
            boot,
            gunzipSync(kit.core).slice().buffer,
            "\n;",
            gunzipSync(kit.ocr).slice().buffer,
          ],
          { type: "text/javascript" },
        ),
      );
      urls.push(model, workerPath);
      worker = await createWorker(lang, 1, {
        workerPath,
        langPath: location.origin + path,
        corePath: location.origin + path + "local.js",
        workerBlobURL: false,
        cacheMethod: "none",
        gzip: true,
        logger: () => {},
        errorHandler: () => {},
      });
      if (signal.aborted) {
        worker.terminate();
        signal.throwIfAborted();
      }
    }
    const r = await worker.recognize(c);
    pages.push({
      text: r.data.text.slice(0, 60000),
      ocr: true,
      image: c.toDataURL("image/jpeg", 0.7),
    });
    c.width = 0;
  };
  try {
    if (header === "%PDF-") {
      pdf.GlobalWorkerOptions.workerSrc = url("pdf");
      task = pdf.getDocument({
        data: bytes,
        useWorkerFetch: false,
        useWasm: false,
        maxImageSize: 16000000,
        isEvalSupported: false,
        verbosity: 0,
        enableXfa: false,
      } as any);
      task.onPassword = () => {
        task?.destroy().catch(() => {});
        progress("Locked PDF. Use an unlocked copy or enter manually.");
      };
      const doc = await task.promise;
      if (doc.numPages > 20)
        throw Error("Split files over 20 pages into smaller sections.");
      for (let i = 1; i <= doc.numPages; i++) {
        signal.throwIfAborted();
        progress(`Reading page ${i} of ${doc.numPages}…`);
        const page = await doc.getPage(i),
          items = await page.getTextContent();
        let text = "",
          last = 0,
          right = 0;
        for (const item of items.items) {
          if (!("str" in item)) continue;
          if (Math.abs(last - item.transform[5]) > 3) {
            if (!text.endsWith("\n")) text += "\n";
          } else if (item.transform[4] - right > 12) text += "\t";
          right = item.transform[4] + item.width;
          last = item.transform[5];
          text += item.str + (item.hasEOL ? "\n" : " ");
          if (text.length > 60000) break;
        }
        if (text.trim().length < 28) {
          const box = page.getViewport({ scale: 1 });
          const view = page.getViewport({
            scale: Math.min(2.1, 2600 / Math.max(box.width, box.height)),
          });
          const c = document.createElement("canvas");
          c.width = view.width;
          c.height = view.height;
          await page.render({
            canvas: c,
            viewport: view,
            annotationMode: pdf.AnnotationMode.DISABLE,
          }).promise;
          await recognize(c);
        } else {
          const box = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({
            scale: Math.min(1.5, 1300 / Math.max(box.width, box.height)),
          });
          const canvas = document.createElement("canvas");
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          await page.render({
            canvas,
            viewport,
            annotationMode: pdf.AnnotationMode.DISABLE,
          }).promise;
          pages.push({
            text,
            ocr: false,
            image: canvas.toDataURL("image/jpeg", 0.72),
          });
          canvas.width = 0;
        }
        page.cleanup();
      }
    } else if (
      (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) ||
      (bytes[0] === 137 && header.slice(1, 4) === "PNG")
    ) {
      const img = await createImageBitmap(file);
      if (img.width * img.height > 18000000) {
        img.close();
        throw Error("Use a smaller image.");
      }
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      c.getContext("2d")!.drawImage(img, 0, 0);
      img.close();
      await recognize(c);
    } else throw Error("Use a PDF, PNG or JPEG file.");
    signal.throwIfAborted();
    return { hash, pages, found: extract(pages, hash) };
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
