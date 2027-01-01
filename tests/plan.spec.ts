import { expect, test } from "./visitor";

// The plan of all floors needs 3D. Without a graphics card the browser works it out on the processor, in a small window.
test.use({ launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }, viewport: { width: 700, height: 560 } });

test("one press on a slab opens its project, and the button closes it", async ({ page }) => {
  test.slow();
  await page.addInitScript(() => Object.defineProperty(navigator, "hardwareConcurrency", { value: 12 }));
  await page.goto("/en/references/");
  const surface = page.locator("[data-film-surface]");
  await page.locator("#plan").evaluate((title) => title.closest("section")!.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(surface).toBeVisible({ timeout: 40_000 });
  const sheet = page.locator("dialog.side-sheet");
  // Right away, while the floor is still being laid.
  const { x, y, width, height } = (await surface.boundingBox())!;
  await expect(async () => {
    await page.mouse.click(x + width / 2, y + height * 0.62);
    await expect(sheet).toBeVisible({ timeout: 8_000 });
  }).toPass({ timeout: 9_000, intervals: [] });
  await expect(page).toHaveURL(/project=\d+/);
  await sheet.getByRole("button", { name: "Close", exact: false }).first().click();
  await expect(sheet).toBeHidden();
  await expect(page).not.toHaveURL(/project=/);
});
