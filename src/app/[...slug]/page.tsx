import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CtaBand } from "@/components/blocks/CtaBand";
import { SectionRenderer } from "@/components/blocks/SectionRenderer";
import { PageHeader } from "@/components/layout/PageHeader";
import { JsonLd, breadcrumbLd, organizationRef, productLd, serviceLd } from "@/components/seo/JsonLd";
import { IntroBand } from "@/components/layout/IntroBand";
import { ProductHero } from "@/components/blocks/ProductHero";
import { Container } from "@/components/ui/Container";
import { Prose } from "@/components/ui/Prose";
import {
  breadcrumbFor,
  catchAllRoutes,
  displayTitle,
  getPage,
  getPost,
  isProductRoute,
  pageDescription,
  pageImage,
  seoTitle,
} from "@/lib/content";
import type { PageType } from "@/lib/analytics";
import { normalizePage } from "@/lib/normalize";
import { SITE_URL, site } from "@/lib/site";

const CATEGORY_ROUTES = new Set(["/velkoformatove-tlaciarne", "/skladacky-vykresov", "/latex", "/vyrezavacie-plotre"]);
const SERVICE_ROUTES = /^\/(smart-sluzby|diagnostika-plotra|stary_za_novy|plotrovanie|bazar-plotrov)/;

/** Pages that describe one service smartCAD provides → schema.org Service. */
const SERVICES: Record<string, { name: string; serviceType: string }> = {
  "/smart-sluzby": { name: "Servis a technická podpora HP plotrov", serviceType: "Servis veľkoformátových tlačiarní" },
  "/diagnostika-plotra": { name: "Diagnostika a servis plotra", serviceType: "Diagnostika a oprava plotrov" },
  "/stary_za_novy": { name: "Výmena starého plotra za nový", serviceType: "Výkup a ekologická likvidácia plotrov" },
  "/plotrovanie": { name: "Planografia – tlač výkresov", serviceType: "Veľkoformátová tlač výkresov" },
};

const productCategory = (route: string) =>
  /scanner/.test(route) ? "Veľkoformátové skenery" : "Veľkoformátové tlačiarne (plotre)";

function pageTypeFor(route: string): PageType {
  if (isProductRoute(route)) return "product";
  if (CATEGORY_ROUTES.has(route)) return "product_category";
  if (SERVICE_ROUTES.test(route)) return "service";
  return "page";
}

export function generateStaticParams() {
  return catchAllRoutes().map((route) => ({ slug: route.slice(1).split("/") }));
}

const toRoute = (slug: string[]) => "/" + slug.map(decodeURIComponent).join("/").toLowerCase();

export async function generateMetadata({ params }: PageProps<"/[...slug]">): Promise<Metadata> {
  const route = toRoute((await params).slug);
  const post = getPost(route);
  if (post) {
    return {
      title: seoTitle(post.title),
      description: post.description,
      alternates: { canonical: route },
      openGraph: {
        type: "article",
        title: post.title,
        description: post.description,
        publishedTime: post.date,
        modifiedTime: post.modified,
        images: post.thumbnail ? [post.thumbnail.src] : undefined,
      },
    };
  }
  const page = getPage(route);
  if (!page) return {};
  const { title } = normalizePage(page);
  const description = pageDescription(page);
  const image = pageImage(page);
  return {
    title: seoTitle(title),
    description,
    alternates: { canonical: route },
    openGraph: { title, description, url: route, images: image ? [image.src] : undefined },
  };
}

const dateFmt = new Intl.DateTimeFormat("sk-SK", { day: "numeric", month: "long", year: "numeric" });

/*
 * Every part of this catch-all page depends on the URL, so the params read lives inside
 * <Suspense>: the shared App Shell (header/footer from the layout + this placeholder band)
 * renders instantly on client navigation while the page content streams in. All routes are
 * prerendered via generateStaticParams, so full page loads still get complete HTML.
 */
export default function Page({ params }: PageProps<"/[...slug]">) {
  return (
    <Suspense fallback={<PageHeaderPlaceholder />}>
      <ContentPage params={params} />
    </Suspense>
  );
}

/** At least a screen tall, so the footer never flashes into view while the next page streams in. */
function PageHeaderPlaceholder() {
  return (
    <div aria-hidden="true" className="min-h-dvh">
      <div className="h-40 bg-brand-700 sm:h-48" />
    </div>
  );
}

async function ContentPage({ params }: Pick<PageProps<"/[...slug]">, "params">) {
  const route = toRoute((await params).slug);

  const post = getPost(route);
  if (post) {
    const crumbs = breadcrumbFor(route);
    return (
      <>
        <JsonLd data={breadcrumbLd([...crumbs, { label: post.title, href: route }])} />
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: post.title,
            description: post.description,
            datePublished: post.date,
            dateModified: post.modified,
            image: post.thumbnail ? `${SITE_URL}${post.thumbnail.src}` : undefined,
            author: { "@type": "Organization", name: site.company },
            publisher: organizationRef,
            mainEntityOfPage: `${SITE_URL}${route}`,
          }}
        />
        <PageHeader title={post.title} crumbs={crumbs} pageType="blog_post">
          <p className="text-white/85">
            <time dateTime={post.date}>{dateFmt.format(new Date(post.date))}</time>
          </p>
        </PageHeader>
        <article className="py-10 sm:py-14">
          <Container size="prose" className="space-y-8">
            {post.thumbnail && (
              <Image
                src={post.thumbnail.src}
                alt={post.thumbnail.alt}
                width={post.thumbnail.width ?? 900}
                height={post.thumbnail.height ?? 488}
                sizes="(min-width: 768px) 736px, 100vw"
                preload
                className="h-auto w-full rounded-(--radius-card)"
              />
            )}
            <Prose html={post.html} />
          </Container>
        </article>
        <CtaBand />
      </>
    );
  }

  const page = getPage(route);
  if (!page) notFound();

  const { title, leadHtml, intro, hero, sections } = normalizePage(page);
  const crumbs = breadcrumbFor(route);
  const product = isProductRoute(route);
  const service = SERVICES[route];

  return (
    <>
      <JsonLd data={breadcrumbLd([...crumbs, { label: displayTitle(page), href: route }])} />
      {product && (
        <JsonLd
          data={productLd({
            name: title,
            description: pageDescription(page),
            route,
            image: (hero?.image ?? pageImage(page))?.src,
            category: productCategory(route),
          })}
        />
      )}
      {service && <JsonLd data={serviceLd({ ...service, description: pageDescription(page), route })} />}
      <PageHeader title={title} leadHtml={leadHtml} crumbs={crumbs} pageType={pageTypeFor(route)} />
      {intro && <IntroBand data={intro} />}
      {hero && <ProductHero data={hero} pageTitle={title} />}
      <SectionRenderer sections={sections} pageTitle={title} preloadFirst={!hero?.image} />
      {route !== "/kontakt" && (
        <CtaBand
          title={product ? `Máte záujem o ${title}?` : undefined}
          text={product ? "Pripravíme vám ponuku na kúpu, prenájom alebo splátky vrátane dovozu, inštalácie a zaškolenia." : undefined}
        />
      )}
    </>
  );
}
