import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const banner = (page: Page) => page.locator("[data-dpdp-ui] section");
const launcher = (page: Page) => page.locator("[data-dpdp-ui] > button, [data-dpdp-ui] .launcher");
let errors: string[];

/** Serves the docs folder with the local build in place of the published file. */
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
  const headers = { "access-control-allow-origin": "*" };
  await page.route(/^https:/, (route) =>
    route.request().url().startsWith("https://cdn.jsdelivr.net/")
      ? route.fulfill({ path: "dist/dpdp.min.js", contentType: "text/javascript", headers })
      : route.fulfill({ contentType: "text/html", body: "<title>other website</title>" }),
  );
  await page.route("**/docs/**", (route) => {
    const path = new URL(route.request().url()).pathname.slice(1);
    if (!path.endsWith(".html")) return route.fulfill({ path });
    const html = readFileSync(path, "utf8");
    return route.fulfill({
      contentType: "text/html",
      body: html.replace(/(<script\s+src="https:[^"]+")\s+integrity="[^"]+"/, "$1"),
    });
  });
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

const accept = (page: Page) => banner(page).getByRole("button", { name: "Accept all" }).click();

test("the playground previews every option and writes the code", async ({ page }) => {
  await page.goto("/docs/index.html");
  const code = page.locator("#code");
  await expect(banner(page)).toBeVisible();
  await expect(code).toHaveText('<script src="/api/privacy/dpdp.js" data-dpdp></script>');
  await accept(page);
  await expect(page.locator("#history tr")).toHaveCount(2);

  await page.locator("#layout").selectOption("bar");
  await expect(banner(page)).toHaveAttribute("data-layout", "bar");
  await expect(banner(page)).toBeVisible();
  await expect(code).toContainText('layout: "bar"');
  await expect(page.locator('#position option[value="middle left"]')).toBeDisabled();
  await accept(page);
  await page.getByRole("radio", { name: "Teal" }).check();
  await expect(code).toContainText('name: "teal"');
  await accept(page);
  await page.locator("#mode").selectOption("dark");
  await expect(page.locator("[data-dpdp-ui]")).toHaveAttribute("data-mode", "dark");
  await accept(page);

  await page.getByRole("checkbox", { name: "Hindi" }).check();
  await expect(banner(page).getByLabel("Language")).toBeVisible();
  await accept(page);
  await page.getByRole("button", { name: "Server", exact: true }).click();
  await expect(code).toContainText("सब स्वीकार करें");

  await page.getByRole("button", { name: "Withdraw everything" }).click();
  await expect(page.locator("#history tr")).toHaveCount(4);
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(banner(page)).toHaveAttribute("data-layout", "box");
  await accept(page);
  await page.getByRole("button", { name: "Start again" }).click();
  await expect(banner(page)).toBeVisible();
  await expect(page.locator("#history tr")).toHaveCount(0);
});

test("the generated server code is valid", async ({ page }) => {
  await page.goto("/docs/index.html");
  await accept(page);
  await page.getByRole("checkbox", { name: "Urdu" }).check();
  await accept(page);
  await page.getByRole("checkbox", { name: "Delivery" }).check();
  await accept(page);
  await page.getByRole("button", { name: "Server", exact: true }).click();
  const code = await page.locator("#code").innerText();
  const { createDpdp } = await import("../src/server/index.js");
  const { memory } = await import("../src/stores/memory.js");
  const body = code.replace(/^import .*$/gm, "").replace("export const dpdp =", "return");
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const run = new Function("createDpdp", "sqlite", "process", body) as (
    ...parts: unknown[]
  ) => unknown;
  const dpdp = run(createDpdp, () => memory(), { env: { DPDP_SECRET: "test-secret-".repeat(4) } });
  expect(dpdp).toHaveProperty("handler");
});

for (const name of ["index", "demos/shop", "demos/map", "demos/tag-manager", "demos/languages"]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`${name}.html is accessible in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(`/docs/${name}.html`);
      await expect(banner(page)).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html ?? ""}`)).toEqual([]);
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(extra).toBeLessThanOrEqual(0);
    });
  }
}

test("shop: analytics runs after consent and stops after a withdrawal", async ({ page }) => {
  await page.goto("/docs/demos/shop.html");
  const status = page.locator("#analytics");
  await expect(status).toHaveText("not running");
  await accept(page);
  await expect(status).toHaveText("running");
  await launcher(page).click();
  await page.getByRole("dialog").getByRole("button", { name: "Reject all" }).click();
  await expect(status).toHaveText("not running");
});

test("map: the other website is contacted only after consent", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto("/docs/demos/map.html");
  await banner(page).getByRole("button", { name: "Reject all" }).click();
  await expect(page.locator("iframe")).toHaveCount(0);
  expect(requests.filter((url) => url.includes("openstreetmap"))).toEqual([]);
  await page.getByRole("button", { name: "Show the map" }).click();
  await expect(page.locator("iframe")).toHaveCount(1);
});

test("tag manager: consent starts as denied and is updated", async ({ page }) => {
  await page.goto("/docs/demos/tag-manager.html");
  const log = page.locator("#log");
  await expect(log).toContainText('"ad_storage": "denied"');
  await expect(log).not.toContainText("granted");
  await accept(page);
  await expect(log).toContainText('"update"');
  await expect(log).toContainText('"ad_storage": "granted"');
});

test("languages: the record keeps the language of the notice", async ({ page }) => {
  await page.goto("/docs/demos/languages.html");
  await banner(page).locator("select").selectOption("ur");
  await expect(banner(page)).toHaveCSS("direction", "rtl");
  await banner(page).getByRole("button").first().click();
  await expect(page.locator("#language")).toHaveText("ur");
});
