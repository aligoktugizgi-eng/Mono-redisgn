import { test as base, expect } from "@playwright/test";

/** A page that fails the test when the browser reports an error, or when anything on it cannot be loaded. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const problems: string[] = [];
    page.on("pageerror", ({ message }) => problems.push(`error: ${message}`));
    page.on("console", (line) => line.type() === "error" && !/WebGL/i.test(line.text()) && problems.push(`console: ${line.text()}`));
    page.on("response", (answer) => answer.status() >= 400 && problems.push(`${answer.status()}: ${answer.url()}`));
    await use(page);
    expect(problems).toEqual([]);
  },
});

export { expect };
