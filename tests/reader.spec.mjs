import { test, expect } from "@playwright/test";
import fs from "node:fs";
test("12 fictional PDFs and 12 images with manual review", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "Reader corpus on Chromium. Shared tests cover the other engines.",
  );
  test.setTimeout(160000);
  await page.goto("/skills/medical-bills");
  await expect(page.getByText(/Reader ready offline/)).toBeVisible({
    timeout: 30000,
  });
  await page.getByText("Review my bill", { exact: true }).click();
  await page.getByRole("button", { name: "Records", exact: true }).click();
  await context.setOffline(true);
  const lines = JSON.parse(fs.readFileSync("work/truth.json"));
  const start = Date.now();
  let scores = {};
  for (const ext of ["pdf", "png"]) {
    let correct = 0;
    for (const [i, line] of lines.entries()) {
      await page
        .locator('input[accept*="pdf"]')
        .setInputFiles("work/example-" + i + "." + ext);
      const truth = line.split("$")[1].replaceAll(",", "");
      const field = page.locator("[name=amount]");
      await expect(field).toBeVisible({ timeout: 25000 });
      if ((await field.inputValue()) === truth) correct++;
      else await field.fill(truth);
      await expect(field).toHaveValue(truth);
      if (i === 3) {
        await page.locator("[name=replaces]").selectOption({ index: 1 });
      }
      await page.getByLabel(/I checked/).check();
      await page.getByRole("button", { name: "Confirm record" }).click();
      await expect(field).toHaveCount(0);
    }
    scores[ext] = correct;
  }
  console.log(
    "Reader results",
    JSON.stringify(scores),
    Date.now() - start,
    "ms",
  );
  expect(scores.pdf).toBe(12);
  expect(scores.png).toBeGreaterThanOrEqual(10);
});
