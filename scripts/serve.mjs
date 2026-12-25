import http from "node:http";
import fs from "node:fs";
const config = JSON.parse(fs.readFileSync("vercel.json"));
http
  .createServer(async (req, res) => {
    const route = new URL(req.url, "http://localhost").pathname;
    const file =
      route
        .replace(/^\/skills\/medical-bills(?=\/|$)/, "")
        .replace(/^\//, "") || "index.html";
    if (
      !/^[\w.-]+$/.test(file) ||
      file.startsWith(".") ||
      !fs.existsSync("dist/" + file)
    ) {
      res.writeHead(404);
      res.end();
      return;
    }
    const type =
      {
        html: "text/html",
        png: "image/png",
        js: "text/javascript",
        css: "text/css",
        svg: "image/svg+xml",
        zip: "application/zip",
        pdf: "application/pdf",
        md: "text/plain",
        txt: "text/plain",
      }[file.split(".").pop()] || "application/octet-stream";
    for (const h of config.headers[0].headers) res.setHeader(h.key, h.value);
    res.setHeader("Content-Type", type);
    res.end(fs.readFileSync("dist/" + file));
  })
  .listen(4307, "127.0.0.1");
