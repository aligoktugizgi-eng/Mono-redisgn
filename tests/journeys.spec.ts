import type { Page } from "@playwright/test";
import { dictionaries } from "@/lib/dictionary";
import { noPicks, search } from "@/lib/project-search";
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

/** Opens a page whose scripts wait until the returned function is called, as on a slow phone. */
async function openWithoutScripts(page: Page, path: string) {
  let arrive = () => {};
  const arrived = new Promise<void>((done) => (arrive = done));
  await page.route("**/_next/static/**/*.js", async (route) => {
    await arrived;
    await route.continue();
  });
  await page.goto(path, { waitUntil: "domcontentloaded" });
  return arrive;
}

test("what is typed before the scripts have arrived stays in the enquiry form", async ({ page }) => {
  const arrive = await openWithoutScripts(page, routes.contact.en);
  await page.locator("#name").fill("Ada");
  await page.locator("#consent").check();
  await page.getByRole("checkbox", { name: "VNA" }).check({ force: true });
  arrive();
  await page.waitForLoadState("load");
  await page.locator("#email").fill("ada@example.com");
  await expect(page.getByText(/^What will work on this floor.*: VNA|: VNA$/)).toBeVisible();
  await expect(page.locator("#name")).toHaveValue("Ada");
  await expect(page.locator("#consent")).toBeChecked();
});

test("a filter that is set before the scripts have arrived counts all the same", async ({ page }) => {
  const arrive = await openWithoutScripts(page, routes.references.en);
  const city = projects[0]!.city;
  await page.locator("#list select").first().selectOption(city);
  await page.locator("#list input[type=search]").fill("a");
  arrive();
  await expect(page.locator("#list [aria-live]")).toHaveText(new RegExp(`^${search({ ...noPicks, city, query: "a" }).length} `));
  await expect(page.locator("#list select").first()).toHaveValue(city);
  await expect(page.locator("#list input[type=search]")).toHaveValue("a");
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

test("without 3D, what follows the coated floor comes into view in time", async ({ page }) => {
  await page.addInitScript(() => {
    const own = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind.startsWith("webgl") ? null : Reflect.apply(own, this, [kind, ...rest]);
    } as typeof own;
  });
  await page.goto("/en/");
  const wall = page.locator("[aria-labelledby=partners] [data-reveal=slab]");
  // By now the page has worked out where everything starts to appear.
  await expect(wall).toHaveCSS("opacity", "0");
  // Once a visitor sets off, the section of that floor finds out that there is no 3D and gets shorter. All below it moves up.
  await page.evaluate(() => scrollTo({ top: innerHeight, behavior: "instant" }));
  await expect(page.locator(".pour")).toHaveAttribute("data-rests", "low");
  await wall.evaluate((element) => scrollTo({ top: element.getBoundingClientRect().top + scrollY - innerHeight * 0.6, behavior: "instant" }));
  await expect(wall).toHaveCSS("opacity", "1");
});

for (const refuses of [false, true]) {
  test(`a project closes by button, Escape and way back${refuses ? ", even if the browser does not go back" : ""}`, async ({ page }) => {
    // Some frames and apps that show a page do not let it go back in its history.
    if (refuses) await page.addInitScript(() => (history.back = () => {}));
    await page.goto(routes.references.en);
    const sheet = page.locator("dialog.side-sheet");
    const open = async (at: number) => {
      await page.locator("main ol a[href*=\"project=\"]").nth(at).click();
      await expect(sheet).toBeVisible();
      await expect(page).toHaveURL(/project=\d+/);
    };
    const closed = async () => {
      await expect(sheet).toBeHidden();
      await expect(page).not.toHaveURL(/project=/);
    };
    await open(0);
    await sheet.getByRole("button").first().click();
    await closed();
    await open(1);
    await page.keyboard.press("Escape");
    await closed();
    await open(2);
    // Leafing through the others is no step of its own.
    await sheet.locator("nav button").last().click();
    if (refuses) await sheet.getByRole("button").first().click();
    else await page.goBack();
    await closed();
  });
}
