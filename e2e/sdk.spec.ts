import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Page } from "@playwright/test";
import type { UIOptions } from "../src/browser/index.js";
import { themes } from "../src/browser/themes.js";

/** Fails a test on any uncaught page error. */
const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

const banner = (page: Page) => page.getByRole("region", { name: "Your privacy choices" });
const dialog = (page: Page) => page.getByRole("dialog", { name: "Privacy choices" });
const launcher = (page: Page) => page.getByRole("button", { name: "Privacy choices", exact: true });
const analytics = (page: Page) => page.locator("#analytics");
const marketing = (page: Page) => page.locator("#marketing");

/** Serves a page of our own on the example's origin, without its security headers. */
async function customPage(page: Page, html: string) {
  await page.route("**/custom.html", (route) =>
    route.fulfill({ contentType: "text/html", body: html }),
  );
  await page.goto("/custom.html");
}

/** Opens the example shop's banner with these `ui` options. */
async function openWith(page: Page, ui: UIOptions) {
  await customPage(
    page,
    `<!doctype html><html lang="en"><head><title>t</title><script src="/api/privacy/dpdp.js"></script>
     <script>DPDP.init({ apiUrl: "/api/privacy", ui: ${JSON.stringify(ui)} });</script></head></html>`,
  );
}

interface Sdk {
  DPDP: typeof import("../src/browser/index.js");
}

test("the banner asks, and nothing optional runs before a choice", async ({ page, context }) => {
  await page.goto("/");
  await expect(banner(page)).toBeVisible();
  await expect(banner(page)).toContainText("Pages you open, Device type");
  await expect(banner(page).getByRole("link", { name: /Complain/ })).toHaveAttribute(
    "href",
    "/privacy.html#complaint",
  );
  await expect(analytics(page)).toHaveText("not running");
  expect(await context.cookies()).toEqual([]);
});

test("accept is saved on the server and survives a reload", async ({ page, context }) => {
  await page.goto("/");
  await banner(page).getByRole("button", { name: "Accept all" }).click();
  await expect(banner(page)).toBeHidden();
  await expect(analytics(page)).toHaveText("running");
  await expect(marketing(page)).toHaveText("yes");
  const [cookie] = await context.cookies();
  expect(cookie).toMatchObject({ name: "dpdp_visitor", httpOnly: true, sameSite: "Lax" });
  const stored = await page.evaluate(() => localStorage.length + sessionStorage.length);
  expect(stored).toBe(0);

  await page.reload();
  await expect(marketing(page)).toHaveText("yes");
  await expect(banner(page)).toBeHidden();
});

test("reject is saved and the page asks no more", async ({ page }) => {
  await page.goto("/");
  await banner(page).getByRole("button", { name: "Reject all" }).click();
  await expect(banner(page)).toBeHidden();
  await page.reload();
  await expect(launcher(page)).toBeVisible();
  await expect(banner(page)).toBeHidden();
  await expect(analytics(page)).toHaveText("not running");
});

test("accept and reject look the same", async ({ page }) => {
  await page.goto("/");
  const look = (name: string) =>
    banner(page)
      .getByRole("button", { name })
      .evaluate((element) => {
        const style = getComputedStyle(element);
        return [style.color, style.backgroundColor, style.fontSize, element.clientHeight];
      });
  expect(await look("Accept all")).toEqual(await look("Reject all"));
});

test("accept and reject also look the same in the preference centre", async ({ page }) => {
  await page.goto("/");
  await banner(page).getByRole("button", { name: "Choose" }).click();
  const look = (name: string) =>
    dialog(page)
      .getByRole("button", { name })
      .evaluate((element) => {
        const style = getComputedStyle(element);
        return [style.color, style.backgroundColor, style.fontSize, element.clientHeight];
      });
  expect(await look("Accept all")).toEqual(await look("Reject all"));
});

test("the bar stays low on a computer screen", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 760 });
  await openWith(page, { layout: "bar" });
  await expect(banner(page)).toBeVisible();
  const box = await banner(page).boundingBox();
  expect(box?.width).toBeGreaterThan(1250);
  expect(box?.height).toBeLessThan(200);
});

test("the rows in the preference centre start open and fold", async ({ page }) => {
  await page.goto("/");
  await banner(page).getByRole("button", { name: "Choose" }).click();
  const data = dialog(page).getByText("Pages you open, Device type");
  await expect(data).toBeVisible();
  await dialog(page).getByRole("heading", { name: "Analytics" }).click();
  await expect(data).toBeHidden();
  await expect(dialog(page).getByRole("checkbox", { name: "Analytics" })).not.toBeChecked();
});

test("purposes are chosen one by one, start switched off, and can be withdrawn", async ({
  page,
}) => {
  await page.goto("/");
  await banner(page).getByRole("button", { name: "Choose" }).click();
  const box = (name: string) => dialog(page).getByRole("checkbox", { name });
  await expect(box("Analytics")).not.toBeChecked();
  await expect(box("Marketing emails")).not.toBeChecked();
  await expect(dialog(page)).toContainText("Does not rely on consent");
  await expect(dialog(page).getByRole("checkbox")).toHaveCount(2);
  await box("Marketing emails").check();
  await dialog(page).getByRole("button", { name: "Save choices" }).click();
  await expect(dialog(page)).toBeHidden();
  await expect(marketing(page)).toHaveText("yes");
  await expect(analytics(page)).toHaveText("not running");

  await page.getByRole("button", { name: "Change my privacy choices" }).click();
  await expect(box("Marketing emails")).toBeChecked();
  await box("Marketing emails").uncheck();
  await dialog(page).getByRole("button", { name: "Save choices" }).click();
  await expect(marketing(page)).toHaveText("no");

  const history = await page.evaluate(() =>
    (window as unknown as Sdk).DPDP.getHistory().then((entries) =>
      entries.map((entry) => `${entry.purpose} ${entry.type}`),
    ),
  );
  expect(history).toEqual(["analytics refused", "marketing granted", "marketing withdrawn"]);
});

test("a failed save keeps the interface open and a retry works", async ({ page }) => {
  await page.goto("/");
  await expect(banner(page)).toBeVisible();
  await page.route("**/api/privacy/consent", (route) => route.abort());
  await banner(page).getByRole("button", { name: "Accept all" }).click();
  await expect(banner(page).getByRole("alert")).toHaveText(/not saved/);
  await expect(analytics(page)).toHaveText("not running");
  await page.unroute("**/api/privacy/consent");
  await banner(page).getByRole("button", { name: "Accept all" }).click();
  await expect(banner(page)).toBeHidden();
  await expect(analytics(page)).toHaveText("running");
});

test("a dead backend leaves the page usable and grants nothing", async ({ page }) => {
  await page.route(/\/api\/privacy\/con/, (route) => route.fulfill({ status: 503, body: "down" }));
  await page.goto("/");
  await expect
    .poll(() => page.evaluate(() => (window as unknown as Sdk).DPDP.getConsent().status))
    .toBe("error");
  await expect(page.getByRole("heading", { name: "Example Shop" })).toBeVisible();
  await expect(analytics(page)).toHaveText("not running");
});

test("a double click sends one request", async ({ page }) => {
  await page.goto("/");
  let posts = 0;
  await page.route("**/api/privacy/consent", async (route) => {
    if (route.request().method() === "POST") posts++;
    await new Promise((resolve) => setTimeout(resolve, 200));
    await route.continue();
  });
  await banner(page).getByRole("button", { name: "Accept all" }).dblclick();
  await expect(banner(page)).toBeHidden();
  expect(posts).toBe(1);
});

test("a withdrawal in one tab reaches the other tab", async ({ page, context }) => {
  await page.goto("/");
  await banner(page).getByRole("button", { name: "Accept all" }).click();
  await expect(marketing(page)).toHaveText("yes");
  const other = await context.newPage();
  await other.goto("/");
  await expect(marketing(other)).toHaveText("yes");
  await other.evaluate(() => (window as unknown as Sdk).DPDP.withdrawConsent());
  await expect(marketing(page)).toHaveText("no");
});

test("the keyboard reaches every control and focus returns", async ({ page, browserName }) => {
  // Safari moves focus to buttons with Alt+Tab unless the user changes a setting.
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  await page.goto("/");
  const choose = banner(page).getByRole("button", { name: "Choose" });
  await expect(choose).toBeVisible();
  for (let i = 0; i < 15 && !(await isFocused(page, "Choose")); i++) await page.keyboard.press(tab);
  await expect(choose).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeHidden();
  await expect(choose).toBeFocused();

  await page.keyboard.press("Enter");
  const box = dialog(page).getByRole("checkbox", { name: "Analytics" });
  await box.focus();
  await page.keyboard.press("Space");
  await expect(box).toBeChecked();
  await dialog(page).getByRole("button", { name: "Save choices" }).focus();
  await page.keyboard.press("Enter");
  await expect(launcher(page)).toBeFocused();
  await expect(analytics(page)).toHaveText("running");
});

function isFocused(page: Page, label: string) {
  return page.evaluate(
    (text) =>
      document.querySelector("[data-dpdp-ui]")?.shadowRoot?.activeElement?.textContent === text,
    label,
  );
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`no WCAG 2.2 AA violations in the ${colorScheme} theme`, async ({ page }) => {
    // Without motion, the scan cannot measure colours in the middle of the fade.
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/");
    await expect(banner(page)).toBeVisible();
    const scan = async () =>
      (
        await new AxeBuilder({ page })
          .include("[data-dpdp-ui]")
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze()
      ).violations.map((violation) => `${violation.id}: ${violation.nodes[0]?.html ?? ""}`);
    expect(await scan()).toEqual([]);
    await banner(page).getByRole("button", { name: "Choose" }).click();
    await expect(dialog(page)).toBeVisible();
    expect(await scan()).toEqual([]);
  });
}

for (const name of Object.keys(themes) as (keyof typeof themes)[]) {
  for (const mode of ["light", "dark"] as const) {
    test(`the ${name} theme has enough contrast in ${mode} mode`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openWith(page, { layout: "cloud", theme: { name, mode } });
      const contrast = async () =>
        (
          await new AxeBuilder({ page })
            .include("[data-dpdp-ui]")
            .withRules(["color-contrast"])
            .analyze()
        ).violations.flatMap(({ nodes }) => nodes.map(({ html }) => html));
      await expect(banner(page)).toBeVisible();
      expect(await contrast()).toEqual([]);
      await banner(page).getByRole("button", { name: "Choose" }).click();
      expect(await contrast()).toEqual([]);
    });
  }
}

test("each layout opens at its position and stays inside the screen", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1000, height: 700 });
  for (const layout of ["box", "cloud"] as const) {
    for (const y of ["top", "middle", "bottom"] as const) {
      for (const x of ["left", "center", "right"] as const) {
        await openWith(page, { layout, position: `${y} ${x}` });
        await expect(banner(page)).toBeVisible();
        const box = await banner(page).boundingBox();
        if (!box) throw new Error("no banner");

        const left = { left: 16, center: 500 - box.width / 2, right: 984 - box.width }[x];
        const top = { top: 16, middle: 350 - box.height / 2, bottom: 684 - box.height }[y];
        expect(Math.abs(box.x - left), `${layout} ${y} ${x}`).toBeLessThan(2);
        expect(Math.abs(box.y - top), `${layout} ${y} ${x}`).toBeLessThan(2);
      }
    }
  }
});

test("the window with the switches can open as a panel on the side", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1000, height: 700 });
  await openWith(page, { preferences: "right" });
  await banner(page).getByRole("button", { name: "Choose" }).click();
  expect(await dialog(page).boundingBox()).toEqual({ x: 520, y: 0, width: 480, height: 700 });
});

test("a wrong option is reported", async ({ page }) => {
  await customPage(
    page,
    `<!doctype html><title>t</title><script src="/api/privacy/dpdp.js"></script>`,
  );
  for (const ui of [
    { layout: "popup" },
    { position: "left" },
    { layout: "bar", position: "middle" },
    { theme: { name: "toString" } },
  ]) {
    const code = await page.evaluate(
      (options) =>
        (window as unknown as Sdk).DPDP.init({ apiUrl: "/api/privacy", ui: options as never }).then(
          () => "none",
          (error: unknown) => (error as { code: string }).code,
        ),
      ui,
    );
    expect(code, JSON.stringify(ui)).toBe("INVALID_CONFIG");
  }
});

test("fits a 320 px wide screen with large text", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto("/");
  const accept = banner(page).getByRole("button", { name: "Accept all" });
  await expect(accept).toBeInViewport({ ratio: 1 });
  await expect(banner(page).getByRole("button", { name: "Reject all" })).toBeInViewport({
    ratio: 1,
  });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(overflow).toBeLessThanOrEqual(320);
});

test("the documented inline script tag works in development mode", async ({ page }) => {
  await customPage(
    page,
    `<!doctype html><html lang="en"><head><title>t</title>
     <script src="/api/privacy/dpdp.js"></script>
     <script>DPDP.init({ mode: "development", purposes: ["analytics", "marketing"] });</script>
     </head><body><h1>My Website</h1></body></html>`,
  );
  await page
    .getByRole("region", { name: "Development notice" })
    .getByRole("button", { name: "Accept all" })
    .click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as Sdk).DPDP.hasConsent("analytics")))
    .toBe(true);
  expect(await page.evaluate(() => (window as unknown as Sdk).DPDP.version)).toMatch(/^\d+\.\d+/);
});

test("the documented reload after a withdrawal waits for the save", async ({ page }) => {
  await customPage(
    page,
    `<!doctype html><title>t</title><script src="/api/privacy/dpdp.js"></script><script>
      let ran = false;
      DPDP.on("change", ({ pending }) => {
        if (DPDP.hasConsent("analytics")) ran = true;
        else if (ran && !pending.includes("analytics")) location.reload();
      });
      DPDP.init({ apiUrl: "/api/privacy" });
    </script>`,
  );
  await banner(page).getByRole("button", { name: "Accept all" }).click();
  await expect(launcher(page)).toBeVisible();
  await page.route("**/consent/withdraw", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.continue();
  });
  const reloaded = page.waitForEvent("load");
  await page.evaluate(() => void (window as unknown as Sdk).DPDP.withdrawConsent());
  await reloaded;
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as Sdk).DPDP.getConsent().purposes.analytics?.status),
    )
    .toBe("withdrawn");
});

test("one script tag is enough, also with defer in the head", async ({ page }) => {
  await customPage(
    page,
    `<!doctype html><html lang="en"><head><title>t</title>
     <script src="/api/privacy/dpdp.js" data-dpdp defer></script></head><body></body></html>`,
  );
  await banner(page).getByRole("button", { name: "Accept all" }).click();
  await expect(launcher(page)).toBeVisible();
  await page.evaluate(() => (window as unknown as Sdk).DPDP.destroy());
  await expect(page.locator("[data-dpdp-ui]")).toHaveCount(0);
});

test("the CDN example page works without a server", async ({ page }) => {
  // Uses the local build, so the hash of the published file is left out.
  await page.route("https://cdn.jsdelivr.net/**", (route) =>
    route.fulfill({ path: "dist/dpdp.min.js", contentType: "text/javascript" }),
  );
  const html = readFileSync("examples/cdn/index.html", "utf8");
  await customPage(page, html.replace(/integrity="[^"]+"\s+crossorigin="anonymous"/, ""));
  await page
    .getByRole("region", { name: "Development notice" })
    .getByRole("button", { name: "Accept all" })
    .click();
  await expect(analytics(page)).toHaveText("on");
  await page.getByRole("button", { name: "Privacy choices", exact: true }).first().click();
  await expect(dialog(page)).toBeVisible();
});

test("markup in the server config is shown as text", async ({ page }) => {
  const attack = `<img src=x onerror="window.hacked=1"><script>window.hacked=1</script>`;
  await page.route("**/api/privacy/config", async (route) => {
    const response = await route.fetch();
    const config = (await response.json()) as {
      notice: Record<string, unknown>;
      purposes: Record<string, unknown>[];
    };
    config.notice.summary = attack;
    for (const purpose of config.purposes) purpose.description = attack;
    await route.fulfill({ response, json: config });
  });
  await page.goto("/");
  await expect(banner(page)).toContainText(attack);
  await expect(banner(page).locator("img, script")).toHaveCount(0);
  expect(await page.evaluate(() => "hacked" in window)).toBe(false);
});

test("a javascript: link in the server config stops the interface", async ({ page }) => {
  await page.route("**/api/privacy/config", async (route) => {
    const response = await route.fetch();
    const config = (await response.json()) as { notice: Record<string, string> };
    config.notice.rightsUrl = "javascript:alert(1)";
    await route.fulfill({ response, json: config });
  });
  await page.goto("/");
  await expect
    .poll(() => page.evaluate(() => (window as unknown as Sdk).DPDP.getConsent().status))
    .toBe("error");
  await expect(page.locator("[data-dpdp-ui]")).toHaveCount(0);
});

test("a visitor can switch the notice language, and the record keeps it", async ({ page }) => {
  await page.route("**/api/privacy/config", async (route) => {
    const response = await route.fetch();
    const config = (await response.json()) as {
      notice: Record<string, unknown>;
      purposes: Record<string, unknown>[];
    };
    config.notice.translations = {
      ur: {
        label: "اردو",
        title: "Urdu title",
        summary: "Urdu summary",
        dir: "rtl",
        messages: { acceptAll: "Urdu accept" },
      },
    };
    for (const purpose of config.purposes) {
      purpose.translations = { ur: { name: "n", description: "d", dataItems: ["i"] } };
    }
    await route.fulfill({ response, json: config });
  });
  let language: unknown;
  await page.route("**/api/privacy/consent", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    language = (route.request().postDataJSON() as { notice: { language: string } }).notice.language;
    return route.abort();
  });
  await page.goto("/");
  await banner(page).getByLabel("Language").selectOption("ur");
  const translated = page.getByRole("region", { name: "Urdu title" });
  await expect(translated).toHaveCSS("direction", "rtl");
  await translated.getByRole("button", { name: "Urdu accept" }).click();
  await expect.poll(() => language).toBe("ur");
});
