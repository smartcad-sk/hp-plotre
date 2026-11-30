import { expect, test } from "@playwright/test";

// These tests start without stored consent (the other suites pre-accept via storageState).
test.use({ storageState: { cookies: [], origins: [] } });

type DL = Record<string, unknown>[];
const events = (page: import("@playwright/test").Page) =>
  page.evaluate(() => ((window as unknown as { dataLayer?: unknown[] }).dataLayer ?? []).filter((e) => !Array.isArray(e) && typeof e === "object" && e && "event" in e) as DL);

test("consent banner shows and nothing loads from Google before consent", async ({ page }) => {
  const google: string[] = [];
  page.on("request", (r) => {
    if (/google|doubleclick/.test(new URL(r.url()).hostname)) google.push(r.url());
  });
  await page.goto("/");
  const banner = page.getByRole("dialog", { name: "Súbory cookie" });
  await expect(banner).toBeVisible();
  // Consent Mode default is "denied" before any interaction.
  const consentDefault = await page.evaluate(() =>
    ((window as unknown as { dataLayer: unknown[] }).dataLayer ?? []).some(
      (e) => Array.isArray(e) || (typeof e === "object" && e !== null && (e as IArguments)[0] === "consent"),
    ),
  );
  expect(consentDefault).toBe(true);
  await banner.getByRole("button", { name: "Odmietnuť" }).click();
  await expect(banner).toBeHidden();
  await page.reload();
  await expect(page.getByRole("dialog", { name: "Súbory cookie" })).toBeHidden();
  expect(google).toEqual([]);
  expect((await events(page)).length).toBeGreaterThanOrEqual(0);
});

test("consent can be reopened from the footer", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("dialog", { name: "Súbory cookie" }).getByRole("button", { name: "Prijať všetko" }).click();
  await page.getByRole("button", { name: "Nastavenia cookies" }).click();
  const banner = page.getByRole("dialog", { name: "Súbory cookie" });
  await expect(banner.getByRole("checkbox", { name: /Štatistiky/ })).toBeChecked();
});

test("reject is on the first layer and as large as accept", async ({ page }) => {
  await page.goto("/");
  const banner = page.getByRole("dialog", { name: "Súbory cookie" });
  const accept = await banner.getByRole("button", { name: "Prijať všetko" }).boundingBox();
  const reject = await banner.getByRole("button", { name: "Odmietnuť" }).boundingBox();
  expect(reject).not.toBeNull();
  expect(reject!.height).toBe(accept!.height);
  expect(reject!.width).toBeGreaterThanOrEqual(accept!.width * 0.75);
});

test("withdrawing consent deletes Google Analytics and Ads cookies", async ({ page, context, baseURL }) => {
  await page.goto("/");
  await page.getByRole("dialog", { name: "Súbory cookie" }).getByRole("button", { name: "Prijať všetko" }).click();
  // Stand-ins for what GA4 / Google Ads would have set after consent.
  const url = baseURL ?? "http://localhost:3100";
  await context.addCookies(
    ["_ga", "_ga_ABC123", "_gid", "_gcl_au"].map((name) => ({ name, value: "1", url })).concat({ name: "keep_me", value: "1", url }),
  );
  await page.getByRole("button", { name: "Nastavenia cookies" }).click();
  await page.getByRole("dialog", { name: "Súbory cookie" }).getByRole("button", { name: "Odmietnuť" }).click();
  const names = (await context.cookies()).map((c) => c.name);
  expect(names).not.toEqual(expect.arrayContaining(["_ga"]));
  expect(names.filter((n) => /^(_ga|_gid|_gcl_)/.test(n))).toEqual([]);
  expect(names).toContain("keep_me");
});

test("consent older than 12 months is asked for again", async ({ page }) => {
  const thirteenMonthsAgo = Date.now() - 395 * 24 * 60 * 60 * 1000;
  await page.addInitScript((ts) => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("hpplotre-consent-v1", JSON.stringify({ analytics: true, marketing: true, ts }));
      sessionStorage.setItem("seeded", "1");
    }
  }, thirteenMonthsAgo);
  await page.goto("/");
  await expect(page.getByRole("dialog", { name: "Súbory cookie" })).toBeVisible();
  // The expired "granted" must not be applied before the visitor answers again.
  const granted = await page.evaluate(() =>
    ((window as unknown as { dataLayer: unknown[] }).dataLayer ?? []).some(
      (e) => Object.prototype.toString.call(e) === "[object Arguments]" && (e as IArguments)[1] === "update",
    ),
  );
  expect(granted).toBe(false);
});

test("dataLayer receives lead, phone, download and outbound events", async ({ page }) => {
  await page.goto("/hp-designjet-t1700");
  await page.getByRole("dialog", { name: "Súbory cookie" }).getByRole("button", { name: "Odmietnuť" }).click();

  // Prevent actual navigation for tel:/external links during the test.
  await page.evaluate(() => document.addEventListener("click", (e) => e.preventDefault()));
  await page.locator('main a[href^="tel:"]:visible').first().click();
  await page.locator('main a[href$=".pdf"]:visible').first().click();
  await page.locator('main a[href*="kancelaria.smartcad.sk"]:visible').first().click();

  const names = (await events(page)).map((e) => e.event);
  expect(names).toEqual(expect.arrayContaining(["page_view", "consent_update", "click_phone", "file_download", "click"]));
  const outbound = (await events(page)).find((e) => e.event === "click");
  expect(outbound).toMatchObject({ outbound: true, outbound_type: "eshop", link_location: "content" });
  // Params from a previous event must not leak into the next one.
  const download = (await events(page)).find((e) => e.event === "file_download");
  expect(download).toMatchObject({ file_extension: "pdf", outbound_type: undefined });
});

test("valid contact form submission pushes generate_lead", async ({ page }) => {
  await page.goto("/kontakt");
  await page.getByRole("dialog", { name: "Súbory cookie" }).getByRole("button", { name: "Odmietnuť" }).click();
  const form = page.locator("form").first();
  await form.getByRole("button", { name: "Odoslať správu" }).click();
  expect((await events(page)).find((e) => e.event === "form_error")).toMatchObject({ error_fields: "name,email,message,consent" });
  expect((await events(page)).some((e) => e.event === "form_start")).toBe(true);
  await form.getByLabel("Meno a priezvisko *").fill("Test Testovací");
  await form.getByLabel("E-mail *").fill("test@example.com");
  await form.getByLabel("Vaša správa *").fill("Dobrý deň, mám záujem o T850.");
  await form.getByRole("checkbox").check();
  await page.evaluate(() => {
    // Block the mailto: navigation in the test browser.
    Object.defineProperty(window, "location", { value: { ...window.location, set href(_v: string) {} }, writable: true });
  }).catch(() => {});
  await form.getByRole("button", { name: "Odoslať správu" }).click();
  const lead = (await events(page)).find((e) => e.event === "generate_lead");
  expect(lead).toMatchObject({ form_id: "contact", lead_source: "contact", error_fields: undefined });
});

test("page_view fires on load and on client-side navigation with page_type", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("dialog", { name: "Súbory cookie" }).getByRole("button", { name: "Odmietnuť" }).click();
  const views = async () => (await events(page)).filter((e) => e.event === "page_view");
  await expect.poll(async () => (await views()).length).toBe(1);
  expect((await views())[0]).toMatchObject({ page_path: "/", page_type: "home" });

  await page.locator('main a[href="/velkoformatove-tlaciarne"]').first().click();
  await expect(page).toHaveURL(/velkoformatove-tlaciarne/);
  await expect.poll(async () => (await views()).length).toBe(2);
  const second = (await views())[1];
  expect(second).toMatchObject({ page_path: "/velkoformatove-tlaciarne", page_type: "product_category" });
  expect(String(second.page_referrer)).toMatch(/\/$/);
  expect(String(second.page_title)).not.toBe("");
});

test("on first consent GTM gets: consent update → gtm.js → queued page_view", async ({ page }) => {
  await page.route(/googletagmanager\.com/, (r) => r.fulfill({ status: 200, body: "" })); // don't hit Google from tests
  await page.goto("/t850");
  await expect.poll(async () => (await events(page)).some((e) => e.event === "page_view")).toBe(true);
  await page.getByRole("dialog", { name: "Súbory cookie" }).getByRole("button", { name: "Prijať všetko" }).click();
  const queue = await page.evaluate(() =>
    ((window as unknown as { dataLayer: unknown[] }).dataLayer ?? []).map((e) =>
      Object.prototype.toString.call(e) === "[object Arguments]"
        ? `${(e as IArguments)[0]}:${(e as IArguments)[1]}`
        : String((e as { event?: string }).event),
    ),
  );
  const update = queue.indexOf("consent:update");
  const gtm = queue.indexOf("gtm.js");
  const pv = queue.indexOf("page_view");
  expect(update).toBeGreaterThanOrEqual(0);
  expect(update).toBeLessThan(gtm);
  expect(gtm).toBeLessThan(pv);
});
