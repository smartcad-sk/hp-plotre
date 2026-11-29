import { expect, test } from "@playwright/test";
import { routes } from "./routes";

/** On-page SEO checks for every route. */
for (const route of routes) {
  test(`seo ${route}`, async ({ page }) => {
    const res = await page.goto(route);
    expect(res?.status()).toBe(200);

    const meta = await page.evaluate(() => ({
      lang: document.documentElement.lang,
      title: document.title,
      description: document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "",
      ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute("content") ?? "",
      h1: [...document.querySelectorAll("h1")].map((h) => h.textContent?.trim()),
      robots: document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "",
      jsonLd: document.querySelectorAll('script[type="application/ld+json"]').length,
      imgNoAlt: [...document.querySelectorAll("img:not([alt])")].map((i) => i.getAttribute("src")),
      headingSkips: (() => {
        const levels = [...document.querySelectorAll("main h1, main h2, main h3, main h4")].map((h) => Number(h.tagName[1]));
        return levels.filter((l, i) => i > 0 && l - levels[i - 1] > 1).length;
      })(),
    }));

    expect(meta.lang).toBe("sk");
    expect(meta.title.length, `title "${meta.title}"`).toBeGreaterThan(10);
    expect(meta.title.length, `title too long "${meta.title}"`).toBeLessThanOrEqual(70);
    expect(meta.description.length, `description "${meta.description}"`).toBeGreaterThanOrEqual(50);
    expect(meta.description.length, `description too long "${meta.description}"`).toBeLessThanOrEqual(170);
    expect(meta.canonical).toMatch(/^https:\/\/hpplotre\.sk/);
    expect(meta.ogTitle).not.toBe("");
    expect(meta.h1, "exactly one h1").toHaveLength(1);
    expect(meta.robots).not.toContain("noindex");
    expect(meta.jsonLd).toBeGreaterThan(0);
    expect(meta.imgNoAlt).toEqual([]);
    expect(meta.headingSkips, "heading levels should not skip (e.g. h2 → h4)").toBe(0);
  });
}

test("sitemap lists every route and robots.txt points to it", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  for (const route of routes) expect(sitemap).toContain(`https://hpplotre.sk${route === "/" ? "" : route}<`);
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Sitemap: https://hpplotre.sk/sitemap.xml");
});

const jsonLdTypes = async (request: import("@playwright/test").APIRequestContext, route: string) => {
  const html = await (await request.get(route)).text();
  return [...html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].map((m) => JSON.parse(m[1]));
};

test("product and service pages carry Product / Service structured data", async ({ request }) => {
  const product = (await jsonLdTypes(request, "/t850")).find((d) => d["@type"] === "Product");
  expect(product).toMatchObject({ name: expect.stringContaining("T850"), brand: { name: "HP" } });
  expect(product.image).toMatch(/^https:\/\/hpplotre\.sk\//);

  const service = (await jsonLdTypes(request, "/smart-sluzby")).find((d) => d["@type"] === "Service");
  expect(service).toMatchObject({ provider: { name: "smartCAD s.r.o." } });
});

test("home and contact carry company, website and contact-page data", async ({ request }) => {
  const home = await jsonLdTypes(request, "/");
  const org = home.find((d) => d["@type"] === "LocalBusiness");
  expect(org.taxID).toBe("44743289");
  expect(org.contactPoint.map((c: { contactType: string }) => c.contactType)).toEqual(["sales", "technical support"]);
  expect(org.department.address.addressLocality).toBe("Banská Bystrica");
  expect(home.some((d) => d["@type"] === "WebSite")).toBe(true);

  const contact = await jsonLdTypes(request, "/kontakt");
  expect(contact.some((d) => d["@type"] === "ContactPage")).toBe(true);
});

test("llms.txt lists products, services and contact", async ({ request }) => {
  const res = await request.get("/llms.txt");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/plain");
  const txt = await res.text();
  expect(txt).toMatch(/^# HPplotre\.sk/);
  for (const route of ["/t850", "/smart-sluzby", "/kontakt"]) expect(txt).toContain(`(https://hpplotre.sk${route})`);
});

test("all internal links resolve (no 404s)", async ({ page, request }) => {
  test.setTimeout(180_000);
  const links = new Set<string>();
  for (const route of routes) {
    await page.goto(route);
    const hrefs = await page.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href")!));
    for (const h of hrefs) if (h.startsWith("/") && !h.startsWith("//")) links.add(h.split("#")[0] || "/");
  }
  const broken: string[] = [];
  for (const href of links) {
    const res = await request.get(href, { maxRedirects: 5 });
    if (res.status() >= 400) broken.push(`${href} → ${res.status()}`);
  }
  expect(broken, broken.join("\n")).toEqual([]);
});
