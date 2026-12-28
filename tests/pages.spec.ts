import AxeBuilder from "@axe-core/playwright";
import { innerPages, locales, pathOf, routes } from "@/lib/routes";
import { expect, test } from "./visitor";

// With reduced motion everything stands there at once, so nothing is judged halfway.
test.use({ contextOptions: { reducedMotion: "reduce" } });

for (const locale of locales) {
  for (const path of [routes.home[locale], ...innerPages.map((page) => pathOf(page, locale))]) {
    test(path, async ({ page }) => {
      expect((await page.goto(path))?.status()).toBe(200);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");

      const problems = await page.evaluate(async () => {
        const wait = (time: number) => new Promise((done) => setTimeout(done, time));
        // Pictures load on sight.
        for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) {
          scrollTo(0, y);
          await wait(30);
        }
        for (const strip of document.querySelectorAll(".strip")) {
          strip.scrollIntoView();
          for (const child of strip.children) {
            child.scrollIntoView({ inline: "center", block: "nearest", behavior: "instant" });
            await wait(30);
          }
        }
        const shown = [...document.images].filter((image) => image.getClientRects().length);
        // On a busy computer the scrolling above can pass a picture before the browser has noticed it.
        for (const image of shown.filter(({ naturalWidth }) => !naturalWidth)) {
          image.scrollIntoView({ block: "center" });
          for (let i = 0; i < 60 && !image.naturalWidth; i += 1) await wait(80);
        }
        const over = document.documentElement.scrollWidth - innerWidth;
        return [
          over > 0 && `${over} px wider than the window`,
          !document.querySelector<HTMLMetaElement>("meta[name=description]")?.content && "no description",
          ...shown.filter((image) => !image.naturalWidth).map((image) => `broken picture: ${image.currentSrc || image.src}`),
        ].filter(Boolean);
      });
      expect(problems).toEqual([]);

      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
        .analyze();
      expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html.slice(0, 120)).join(" | ")}`)).toEqual([]);
    });
  }
}
