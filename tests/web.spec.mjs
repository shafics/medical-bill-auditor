import { expect, test } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import fs from "node:fs";
import { PDFDocument } from "pdf-lib";
const path = "/skills/medical-bills";
const btn = (page, name) => page.getByRole("button", { name, exact: true });
const errors = new WeakMap();
test.beforeEach(async ({ page }) => {
  const list = [];
  errors.set(page, list);
  page.on("pageerror", (e) => list.push(e.message));
  page.on("request", (r) => {
    if (r.url().includes("PRIVATE_X")) list.push("marker leaked");
  });
  await page.goto(path);
  await expect(page.getByText(/Reader ready offline/)).toBeVisible({
    timeout: 25000,
  });
});
test.afterEach(async ({ page }) => expect(errors.get(page)).toEqual([]));
for (const width of [320, 390, 1280])
  test("layout and timeline " + width, async ({ page, browserName }) => {
    await page.setViewportSize({ width, height: 800 });
    const check = async () =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    await page.evaluate(() => document.fonts.ready);
    if (width !== 320 && browserName === "chromium" && !process.env.TEST_ORIGIN)
      await page.screenshot({ path: "work/home" + width + ".png" });
    await check();
    await btn(page, "Try a sample").click();
    await check();
    const result = page.locator("#result");
    await expect(result).toHaveText("$100.00");
    if (
      width === 1280 &&
      browserName === "chromium" &&
      !process.env.TEST_ORIGIN
    )
      await page.screenshot({ path: "work/balance.png" });
    for (const [i, value] of [
      "Unknown",
      "$300.00",
      "$200.00",
      "$100.00",
      "$100.00",
      "$50.00",
      "$50.00",
      "$0.00",
    ].entries()) {
      await page.getByLabel("Evidence available").selectOption(String(i + 1));
      await expect(result).toHaveText(value);
    }
    await page.getByLabel("Scenario").selectOption("1");
    await expect(result).toHaveText("$88.00");
    await page
      .getByLabel("Case", { exact: false })
      .filter({ visible: true })
      .first()
      .selectOption("1");
    await expect(result).toHaveText("$44.00");
    await btn(page, "Español").click();
    await check();
    await btn(page, "Acción").click();
    await check();
    await expect(page.getByLabel("Carta")).toHaveValue(/44.00/);
  });
test("offline import across four records, backup, export and clear", async ({
  page,
  context,
}) => {
  test.setTimeout(80000);
  const leaks = [];
  await page.waitForLoadState("networkidle");
  context.on("request", (r) => {
    if (/^https?:/.test(r.url())) leaks.push(r.url().split("?")[0]);
  });
  await context.route(/^https?:/i, (route) => route.abort());
  if (test.info().project.name !== "webkit") await context.setOffline(true);
  await btn(page, "Review my bill").click();
  await page.getByLabel("Patient alias").fill("PRIVATE_X");
  await btn(page, "Review records").click();
  await page
    .locator('input[type=file][accept*="pdf"]')
    .setInputFiles([0, 1, 2, 3].map((n) => "work/example-" + n + ".pdf"));
  for (const [i, amount] of [
    "300.00",
    "300.00",
    "100.00",
    "200.00",
  ].entries()) {
    await expect(page.locator("[name=amount]")).toHaveValue(amount, {
      timeout: 20000,
    });
    await page
      .locator("[name=on]")
      .fill(["2026-09-10", "2026-09-08", "2026-09-04", "2026-09-12"][i]);
    if (i === 3)
      await page.locator("[name=replaces]").selectOption({ index: 1 });
    await page.getByLabel(/I checked/).check();
    await btn(page, "Confirm record").click();
  }
  await btn(page, "Check balance").click();
  await expect(page.locator("#result")).toHaveText("Unknown");
  await page.getByLabel(/I verified the same/).check();
  await expect(page.locator("#result")).toHaveText("$100.00");
  await btn(page, "Action").click();
  await expect(page.getByLabel("Letter")).toHaveValue(/100.00/);
  await page.getByText("Preview & download").click();
  async function save(l) {
    const [dl] = await Promise.all([
      page.waitForEvent("download"),
      btn(page, l).click(),
    ]);
    return fs.readFileSync(await dl.path());
  }
  const pdf = await PDFDocument.load(await save("Packet PDF"));
  expect(pdf.getPageCount()).toBeGreaterThan(0);
  const csv = (await save("CSV")).toString();
  expect(csv.split("\n")).toHaveLength(5);
  expect(csv).not.toContain("PRIVATE_X");
  await page.getByText("Private backup & restore").click();
  await page.getByLabel("Passphrase").fill("synthetic phrase 2026");
  const enc = await save("Save encrypted file");
  expect(enc.includes("PRIVATE_X")).toBe(false);
  expect(
    await page.evaluate(() => JSON.stringify([localStorage, sessionStorage])),
  ).not.toContain("PRIVATE_X");
  expect(leaks).toEqual([]);

  page.once("dialog", (d) => d.accept());
  await btn(page, "Clear").click();
  await expect(btn(page, "Review my bill")).toBeVisible();
  await page.getByText("Private backup & restore").click();
  const file = {
    name: "case.dfb",
    mimeType: "application/octet-stream",
    buffer: enc,
  };
  await page.getByLabel("Passphrase").fill("incorrect phrase 2026");
  await page.locator("input[accept*=dfb]").setInputFiles(file);
  await expect(page.getByText(/Restore failed/)).toBeVisible();
  await page.getByLabel("Passphrase").fill("synthetic phrase 2026");
  await page.locator("input[accept*=dfb]").setInputFiles(file);
  await expect(page.locator("#result")).toHaveText("$100.00");
  expect(leaks).toEqual([]);
});
test("OCR reads image locally, invalid upload recovers", async ({
  page,
  context,
}) => {
  test.setTimeout(60000);
  await btn(page, "Review my bill").click();
  await btn(page, "Records").click();
  await context.route(/^https?:/i, (route) => route.abort());
  if (test.info().project.name !== "webkit") await context.setOffline(true);
  const input = page.locator('input[accept*="pdf"]');
  await input.setInputFiles({
    name: "invalid.png",
    mimeType: "image/png",
    buffer: Buffer.from("invalid"),
  });
  await expect(page.getByText(/Stopped/)).toBeVisible();
  await input.setInputFiles("work/example-0.png");
  await expect(page.locator("[name=amount]")).toHaveValue("300.00", {
    timeout: 35000,
  });
  await btn(page, "Cancel").click();
  await btn(page, "Enter amounts manually").click();
  await page.locator("[name=amount]").fill("42.00");
  await page.getByLabel(/I checked/).check();
  await btn(page, "Confirm record").click();
  await expect(page.getByText("$42.00").first()).toBeVisible();
  await btn(page, "Undo").click();
  await expect(page.getByText("$42.00")).toHaveCount(0);
});
test("accessibility", async ({ page }) => {
  for (let i = 0; i < 2; i++) {
    const a = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      a.violations.map((v) => [v.id, v.nodes.map((n) => n.target.join(" "))]),
    ).toEqual([]);
    if (!i) await btn(page, "Try a sample").click();
  }
});
