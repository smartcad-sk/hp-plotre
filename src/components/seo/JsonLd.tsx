import { SITE_URL, site } from "@/lib/site";

/** Server-rendered JSON-LD. `<` is escaped so content can never close the script tag. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

const postalAddress = (a: { street: string; zip: string; city: string; country: string }) => ({
  "@type": "PostalAddress",
  streetAddress: a.street,
  postalCode: a.zip,
  addressLocality: a.city,
  addressCountry: a.country,
});

/** The company. Opening hours are not published on the site, so they are left out. */
export const organizationLd = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  "@id": `${SITE_URL}/#organization`,
  name: site.company,
  legalName: site.company,
  alternateName: site.name,
  url: SITE_URL,
  logo: `${SITE_URL}/brand/logo-smartcad-480.png`,
  image: `${SITE_URL}/media/2023/10/T850.png`,
  description: site.description,
  telephone: site.phone,
  email: site.email,
  vatID: site.dic,
  taxID: site.ico.replace(/\s/g, ""),
  address: postalAddress(site.address),
  areaServed: { "@type": "Country", name: "Slovensko" },
  contactPoint: [
    {
      "@type": "ContactPoint",
      contactType: "sales",
      telephone: site.phone,
      email: site.email,
      areaServed: "SK",
      availableLanguage: ["sk", "cs"],
    },
    {
      "@type": "ContactPoint",
      contactType: "technical support",
      email: site.serviceEmail,
      telephone: site.phone,
      areaServed: "SK",
      availableLanguage: ["sk", "cs"],
    },
  ],
  department: {
    "@type": "LocalBusiness",
    name: `${site.company} – pobočka Banská Bystrica`,
    address: postalAddress(site.branch),
    telephone: site.phone,
  },
  sameAs: Object.values(site.social),
};

/** The site itself (home page only). */
export const websiteLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: site.name,
  url: SITE_URL,
  inLanguage: "sk",
  description: site.description,
  publisher: { "@id": `${SITE_URL}/#organization` },
};

/** /kontakt as a ContactPage about the company. */
export const contactPageLd = {
  "@context": "https://schema.org",
  "@type": "ContactPage",
  name: "Kontakt",
  url: `${SITE_URL}/kontakt`,
  inLanguage: "sk",
  about: { "@id": `${SITE_URL}/#organization` },
};

export function breadcrumbLd(items: { label: string; href: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.label,
      item: `${SITE_URL}${c.href === "/" ? "" : c.href}`,
    })),
  };
}

/** Reference to the company that also reads on its own on pages without the full LocalBusiness block. */
export const organizationRef = { "@type": "LocalBusiness", "@id": `${SITE_URL}/#organization`, name: site.company, url: SITE_URL };

const absolute = (src?: string) => (src ? (src.startsWith("http") ? src : `${SITE_URL}${src}`) : undefined);

/**
 * HP product page. No `offers`: the site lists no fixed prices, and made-up prices would be
 * misleading – Google then skips the price rich result, but name/brand/image still help search
 * and AI answers identify the model.
 */
export function productLd(p: { name: string; description: string; route: string; image?: string; category: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description,
    url: `${SITE_URL}${p.route}`,
    image: absolute(p.image),
    category: p.category,
    brand: { "@type": "Brand", name: "HP" },
    manufacturer: { "@type": "Organization", name: "HP Inc." },
  };
}

/** A service smartCAD provides (servis, diagnostika, výmena, tlač výkresov). */
export function serviceLd(s: { name: string; serviceType: string; description: string; route: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: s.name,
    serviceType: s.serviceType,
    description: s.description,
    url: `${SITE_URL}${s.route}`,
    provider: organizationRef,
    areaServed: { "@type": "Country", name: "Slovensko" },
  };
}
