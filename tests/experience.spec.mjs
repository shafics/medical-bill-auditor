import { test, expect } from "@playwright/test";
import fs from "node:fs";
import { PDFDocument } from "pdf-lib";
const button = (p, name) => p.getByRole("button", { name, exact: true });
const click = (p, name) => button(p, name).click();
const width = async (p) =>
  expect(
    await p.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
const errors = new WeakMap();
test.beforeEach(async ({ page }) => {
  const list = [];
  errors.set(page, list);
  page.on("pageerror", (e) => list.push(e.message));
  await page.goto("/skills/medical-bills");
  await expect(page.getByText(/Reader ready offline/)).toBeVisible({
    timeout: 30000,
  });
  await page.waitForLoadState("networkidle");
  page.on("request", (r) => {
    if (/^https?:/i.test(r.url())) list.push(r.url());
  });
  await page.route(/^https?:/i, (route) => route.abort());
});
test.afterEach(async ({ page }) => expect(errors.get(page)).toEqual([]));
test("demo to private check, callback and calendar without a network", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const r = p.locator(".slipresult");
  await click(p, "Overpaid");
  await expect(r).toContainText("Possible credit");
  await expect(r).toContainText("$50");
  await click(p, "No EOB");
  await expect(r).toContainText("Balance unknown");
  await click(p, "Español");
  await expect(r).toContainText("Saldo desconocido");
  await click(p, "¿Qué debo decir?");
  await expect(p.locator(".coach")).toContainText("Seguro");
  await width(p);
  await click(p, "English");
  await click(p, "Check my numbers");
  await expect(p.getByLabel("Bill asks for")).toHaveValue("");
  const confirm = p.getByLabel(/Same claim,/);
  for (const [label, amount] of [
    ["Bill asks for", "300"],
    ["Your share on the EOB", "200"],
    ["You already paid", "100"],
  ])
    await p.getByLabel(label).fill(amount);
  await expect(r).toHaveCount(0);
  await confirm.check();
  await expect(r).toContainText("$200 to check");
  await p.getByLabel("Bill asks for").fill("300.00");
  await expect(r).toHaveCount(0);
  await confirm.check();
  await p.getByText("What if I paid the full $300?").click();
  await expect(r).toContainText("credit of $200.00");
  await click(p, "What should I say?");
  await p.getByLabel("What did they say?").selectOption("wait");
  await expect(p.locator(".counter")).toContainText(
    "When should I check back?",
  );
  await width(p);
  const file = async (label) => {
    const [dl] = await Promise.all([
      p.waitForEvent("download"),
      click(p, label),
    ]);
    return fs.readFileSync(await dl.path());
  };
  expect(
    (await PDFDocument.load(await file("Call PDF"))).getPageCount(),
  ).toBeGreaterThan(0);
  await click(p, "Continue with these numbers");
  for (const [label, d] of [
    ["Statement date", "10"],
    ["EOB date", "08"],
    ["Payment date", "04"],
  ])
    await p.getByLabel(label).fill("2026-09-" + d);
  await click(p, "Open my case");
  const amount = p.locator("#result");
  await expect(amount).toHaveText("$100.00");
  await click(p, "Get my call script");
  await p.getByText("Log the answer & set a follow-up").click();
  await p.getByLabel("Call outcome").selectOption("refund");
  await p.getByLabel("Reference alias or next step").fill("PRIVATE_X");
  await p.getByLabel("Follow-up date").fill("2027-01-02");
  await click(p, "Save call");
  await expect(p.locator(".casepulse")).toContainText("Refund promised");
  await expect(amount).toHaveText("$100.00");
  const cal = (await file("Calendar file")).toString();
  expect(cal).toContain("20270102");
  expect(cal).not.toMatch(/PRIVATE_X|medical|refund|\$/i);
  await width(p);
});
test("the dated breakdown and simulator do not change the underlying balance", async ({
  page: p,
}) => {
  await click(p, "Try a sample");
  const details = p.locator(".trace");
  await expect(details).toContainText("Later change in patient share");
  await expect(details.locator(".track")).toHaveCount(3);
  await expect(details.locator(".final")).toContainText("$200.00");
  await p.getByText("What if I make another payment?").click();
  await p.getByLabel("Hypothetical payment in USD").fill("130.75");
  await expect(p.locator(".scenario [role=status]")).toContainText("$30.75");
  await expect(p.locator("#result")).toHaveText("$100.00");
});
test("local PDF from home and multiple reviewed lines from one excerpt", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 740 });
  await p.locator('input[accept*="pdf"]').setInputFiles("work/example-0.pdf");
  await expect(p.getByLabel("Amount in USD")).toHaveValue("300.00");
  await click(p, "Cancel");
  await p.getByText("Paste a document excerpt").click();
  await p
    .getByLabel("Excerpt", { exact: true })
    .fill("Balance due: $300\nPatient payment: $100");
  await click(p, "Review excerpt");
  const amount = p.getByLabel("Amount in USD"),
    checked = p.getByLabel(/I checked/);
  await expect(amount).toHaveValue("");
  const one = p.locator(".choices button").first();
  await one.click();
  await expect(amount).toHaveValue("300.00");
  await checked.check();
  await p.locator(".choices button").last().click();
  await expect(checked).not.toBeChecked();
  await width(p);
  await one.click();
  await p.getByLabel(/Add another record/).check();
  await checked.check();
  await click(p, "Confirm record");
  await expect(one).toBeDisabled();
  await expect(amount).toHaveValue("");
  await p.locator(".choices button").last().click();
  await expect(amount).toHaveValue("100.00");
  await expect(p.getByLabel("Record type")).toHaveValue("payment");
  await checked.check();
  await click(p, "Confirm record");
  await expect(p.locator(".editor")).toHaveCount(0);
});
test("every unsupported quick balance leads to a specific question", async ({
  page: p,
}) => {
  await click(p, "Check my numbers");
  for (const [mode, prompt] of [
    ["pending", "Which payer"],
    ["denied", "appeal deadline"],
    ["cash", "financial assistance policy"],
    ["missing", "Was the claim received"],
  ]) {
    await p.getByLabel("Insurance status").selectOption(mode);
    await expect(p.locator(".slipresult")).toContainText("Balance unknown");
    await click(p, "What should I say?");
    await expect(p.locator(".callline")).toContainText(prompt);
    await expect(p.locator(".callline")).not.toContainText("$");
  }
});
