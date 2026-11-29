import { HIDDEN_ROUTES, displayTitle, getPage, getPosts, getProducts, pageDescription } from "@/lib/content";
import { SITE_URL, site } from "@/lib/site";

/*
 * /llms.txt (https://llmstxt.org): a short Markdown map of the site for AI assistants.
 * Built from the same content as the pages, so it never drifts; prerendered at build time
 * (no request data is read).
 */

const url = (route: string) => `${SITE_URL}${route === "/" ? "" : route}`;
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

function entry(route: string, label?: string, description?: string) {
  const page = getPage(route);
  const name = label ?? (page ? displayTitle(page) : route);
  const desc = description ?? (page ? pageDescription(page) : undefined);
  return `- [${oneLine(name)}](${url(route)})${desc ? `: ${oneLine(desc)}` : ""}`;
}

const CATEGORIES = ["/velkoformatove-tlaciarne", "/skladacky-vykresov", "/latex", "/vyrezavacie-plotre"];
const SERVICES = [
  "/smart-sluzby",
  "/diagnostika-plotra",
  "/stary_za_novy",
  "/plotrovanie",
  "/bazar-plotrov",
  "/smart-sluzby/ovladace-pre-hp-plotre",
  "/smart-sluzby/rady_tipy",
];

export function GET() {
  const a = site.address;
  const products = getProducts()
    .filter((p) => !HIDDEN_ROUTES.has(p.route))
    .sort((x, y) => displayTitle(x).localeCompare(displayTitle(y), "sk"));

  const body = [
    `# ${site.name} – ${site.company}`,
    "",
    `> ${site.description}`,
    "",
    `${site.company} je autorizovaný partner HP pre veľkoformátové tlačiarne (plotre) HP DesignJet na Slovensku. ` +
      `Adresa: ${a.street}, ${a.zip} ${a.city}. Telefón: ${site.phone}. E-mail: ${site.email}, servis: ${site.serviceEmail}. ` +
      `Obsah webu je v slovenčine.`,
    "",
    "## Produkty – kategórie",
    ...CATEGORIES.filter(getPage).map((r) => entry(r)),
    "",
    "## Produkty – modely HP",
    ...products.map((p) => entry(p.route)),
    "",
    "## Služby",
    ...SERVICES.filter(getPage).map((r) => entry(r)),
    "",
    "## Blog",
    ...getPosts().map((p) => entry(p.route, p.title, p.description)),
    "",
    "## Kontakt",
    entry("/kontakt", "Kontakt", "Telefón, e-mail, adresa a kontaktný formulár."),
    `- [E-shop so spotrebným materiálom](${site.eshop})`,
    "",
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
