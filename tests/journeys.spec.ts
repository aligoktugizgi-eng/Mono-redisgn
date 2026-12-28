import type { Page } from "@playwright/test";
import { dictionaries } from "@/lib/dictionary";
import { projects } from "@/lib/projects";
import { mainNav, routes } from "@/lib/routes";
import { expect, test } from "./visitor";

const nav = dictionaries.en.nav;

/** Follows a link of the menu, through the drawer where there is no room for a bar. */
async function follow(page: Page, path: string) {
  const drawer = page.getByRole("button", { name: nav.open });
  const small = await drawer.isVisible();
  if (small) await drawer.tap();
  const link = `a[href="${path}"]`;
  const group = page.locator("dialog[open] details").filter({ has: page.locator(link) });
  if (small && (await group.count())) await group.locator("summary").tap();
  await page.locator(`${small ? "dialog[open]" : "header"} nav ${link}`).first().click();
  await expect(page).toHaveURL(path);
}

test("the menu leads to every main page, and back and forward retrace the way", async ({ page }) => {
  await page.goto("/en/");
  const seen: { path: string; heading: string }[] = [];
  for (const key of mainNav) {
    const path = routes[key].en;
    await follow(page, path);
    const heading = page.locator("main h1");
    for (const { heading } of seen) await expect(page.locator("main h1")).not.toHaveText(heading);
    seen.push({ path, heading: await heading.innerText() });
  }
  const last = seen.length - 1;
  for (const { path, heading } of seen.slice(0, last).reverse()) {
    await page.goBack();
    await expect(page).toHaveURL(path);
    await expect(page.locator("main h1")).toHaveText(heading);
  }
  for (const { path, heading } of seen.slice(1)) {
    await page.goForward();
    await expect(page).toHaveURL(path);
    await expect(page.locator("main h1")).toHaveText(heading);
  }
});

test("another language shows the same page", async ({ page }) => {
  await page.goto(routes.about.en);
  for (const locale of ["tr", "ar", "en"] as const) {
    const drawer = page.locator("header button[aria-haspopup=dialog]");
    if (await drawer.isVisible()) await drawer.tap();
    await page.locator(`a[hreflang="${locale}"]:visible`).first().click();
    await expect(page).toHaveURL(routes.about[locale]);
    await expect(page.locator("html")).toHaveAttribute("lang", locale);
  }
});

test("the enquiry form names what is missing and never claims to have sent anything", async ({ page }) => {
  await page.goto(routes.contact.en);
  const send = page.locator("form button[type=submit]");
  await send.click();
  await expect(page.locator("form [aria-invalid=true]")).toHaveCount(5);
  await expect(page.locator("#name")).toBeFocused();

  await page.fill("#name", "Test Person");
  await page.fill("#email", "test@example.com");
  await page.fill("#subject", "Warehouse floor");
  await page.fill("#details", "Two halls & a dock.");
  await page.check("#consent");
  await send.click();
  // No service is connected, so the visitor gets an e-mail that is ready to send.
  const mail = new URL((await page.locator("#form a[href^=mailto]").getAttribute("href")) ?? "");
  expect(mail.pathname).toBe("info@monoblok.com.tr");
  expect(mail.searchParams.get("body")).toContain("Two halls & a dock.");
  await expect(page.locator("main")).not.toContainText(/has been sent|thank you/i);
});

test("the filters on References count right, and survive a reload", async ({ page }) => {
  await page.goto(routes.references.en);
  const count = page.locator("#list [aria-live]");
  const [first] = projects;
  const city = first!.city;
  const expected = String(projects.filter((project) => project.city === city).length);
  await page.locator("#list select").first().selectOption(city);
  await expect(count).toContainText(expected);
  await expect(page).toHaveURL(/\?/);
  await page.reload();
  await expect(count).toContainText(expected);
});
