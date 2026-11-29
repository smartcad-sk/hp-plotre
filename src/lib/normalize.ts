import type { ContentSection, Page } from "./content";
import type { ContentImage, ContentLink } from "./content";
import { displayTitle, isProductRoute } from "./content";

const strip = (html?: string) => (html ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

type ContentBlock = Extract<ContentSection, { type: "content" }>;
const isTitleBand = (s: ContentSection): s is ContentBlock =>
  s.type === "content" && !!s.title && s.columns.length === 0 && !s.bgImage;

/**
 * Turns the Layers-builder section list into a consistent page structure:
 *  - the leading title band(s) become the page header (h1 + lead),
 *  - a title-only band directly followed by an untitled content grid is merged into it,
 *  - empty sections are dropped.
 */
const decode = (s: string) =>
  s.replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&").replace(/&#8220;|&#8221;|&#8222;/g, "\"").replace(/&nbsp;/g, " ");

/** "» Technická špecifikácia HP DesignJet T1700 «" → "Technická špecifikácia HP DesignJet T1700" */
export function slideLinkLabel(slide: { title?: string; excerpt?: string; link?: string }, imageSrc?: string) {
  const raw = decode(slide.title || strip(slide.excerpt)).replace(/[<>»«]+/g, " ").replace(/\s+/g, " ").trim();
  if (raw) return raw;
  const href = slide.link ?? "";
  if (/youtu\.?be|\.mp4$/i.test(href)) return "Pozrieť video";
  // Image-only slide: "Blogy-a-novinky-o-plotroch.png" → "Blogy a novinky o plotroch"
  const fromFile = (imageSrc ?? "").split("/").pop()?.replace(/\.\w+$/, "").replace(/[-_]+/g, " ").trim();
  if (fromFile && /[a-z]{3}/i.test(fromFile) && fromFile.includes(" ")) return fromFile.charAt(0).toUpperCase() + fromFile.slice(1);
  return /^https?:/.test(href) ? friendlyLabel(href, href) : "Zobraziť viac";
}

/**
 * Layers "link bars" (single slides that are just a link) become one `links` section;
 * consecutive bars are merged so spec + e-shop buttons sit in one row.
 */
function collapseLinkSliders(sections: ContentSection[]): ContentSection[] {
  const out: ContentSection[] = [];
  for (const s of sections) {
    if (s.type === "slider" && s.slides.every((sl) => !sl.image && sl.link)) {
      const links = s.slides.map((sl) => ({ href: sl.link!, label: slideLinkLabel(sl) }));
      const prev = out[out.length - 1];
      if (prev?.type === "links") prev.links.push(...links);
      else out.push({ type: "links", id: s.id, links });
    } else {
      out.push(s);
    }
  }
  return out;
}

export type IntroBand = { title: string; excerptHtml?: string; steps?: string[]; actions: { href: string; label: string }[] };

/** Product page opening block: picture, subtitle, short text and the spec / e-shop / video buttons. */
export type ProductHero = { title?: string; excerptHtml?: string; image?: ContentImage; actions: ContentLink[] };

const isPdf = (href: string) => /\.pdf($|\?)/i.test(href);
const isShop = (href: string) => /kancelaria\.smartcad\.sk|myshoptet\.com\/(?!user\/documents)/i.test(href);
const isVideo = (href: string) => /youtu\.?be|\.mp4($|\?)/i.test(href);

/** One wording for the same kind of link everywhere ("Zakúpiť na e-shope", "Chcem prejsť do e-shopu…" → one label). */
export function actionLabel(href: string, label: string) {
  if (isPdf(href)) return "Technická špecifikácia";
  if (isShop(href)) return /náplne|rolky|spotrebn/i.test(label) ? "Spotrebný materiál v e-shope" : "Objednať v e-shope";
  if (isVideo(href)) return "Pozrieť video";
  return label;
}

/** Generic labels; when two links would read the same (24-in and 36-in spec), the specific wording stays. */
export function tidyActions(actions: ContentLink[]): ContentLink[] {
  const seen = new Set<string>();
  const unique = actions.filter((a) => !seen.has(a.href) && seen.add(a.href));
  const generic = unique.map((a) => actionLabel(a.href, a.label));
  return unique.map((a, i) => ({
    href: a.href,
    label:
      generic.filter((g) => g === generic[i]).length > 1
        ? decode(a.label).replace(/[<>»«“”]+/g, "").replace(/(\d+)\s*$/, "$1\"").replace(/\s+/g, " ").trim()
        : generic[i],
  }));
}

/** Order: e-shop (primary) → spec PDF → video → anything else. */
function sortActions(actions: ContentLink[]) {
  const rank = ({ href, label }: ContentLink) =>
    isShop(href) && !label.startsWith("Spotrebný") ? 0 : isPdf(href) ? 1 : isVideo(href) ? 2 : 3;
  return tidyActions(actions).sort((a, b) => rank(a) - rank(b));
}

/** Short text with exactly one spec / e-shop link ("technická špecifikácia … na stiahnutie"). */
function actionFromHtml(html?: string): ContentLink | null {
  if (!html) return null;
  const links = [...html.matchAll(/<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  if (links.length !== 1 || strip(decode(html)).length > 120) return null;
  const href = links[0][1];
  return isPdf(href) || isShop(href) ? { href, label: actionLabel(href, strip(links[0][2])) } : null;
}

/**
 * Product pages were built from two different Layers templates (title band + columns, or a
 * large hero slide + link bars). Both are reduced to one structure: a ProductHero with the
 * picture, subtitle, text and every spec / e-shop / video button, followed by the content.
 */
function productHero(sections: ContentSection[], intro: IntroBand | undefined): ProductHero | undefined {
  const actions: ContentLink[] = [...(intro?.actions ?? [])];
  let hero: ProductHero | undefined;

  const first = sections[0];
  if (!intro && first?.type === "slider" && first.slides.length <= 2 && first.slides[0].image && first.slides.every((x) => x.image && x.title)) {
    const sl = first.slides[0];
    // A second model slide (T520 24-in / 36-in) stays as its own image + text block.
    if (first.slides.length === 2) first.slides.shift();
    else sections.shift();
    hero = { title: sl.title, excerptHtml: sl.excerpt, image: sl.image, actions };
    if (sl.link) actions.push({ href: sl.link, label: "Pozrieť video" });
  } else if (intro) {
    hero = { title: intro.title, excerptHtml: intro.excerptHtml, actions };
    // The gallery that follows supplies the picture; it keeps the remaining views.
    const gallery = sections.slice(0, 2).find((s) => s.type === "slider" && s.slides.filter((x) => x.image).length >= 2);
    if (gallery?.type === "slider") {
      hero.image = gallery.slides.find((x) => x.image)!.image;
      if (gallery.slides.length >= 3) gallery.slides.splice(gallery.slides.findIndex((x) => x.image), 1);
    }
  }

  // Spec / e-shop links scattered over the page (link bars, one-link text slides, button columns).
  for (let i = sections.length - 1; i >= 0; i--) {
    const s = sections[i];
    if (s.type === "links") {
      actions.push(...s.links);
      sections.splice(i, 1);
    } else if (s.type === "slider" && s.slides.every((sl) => !sl.image)) {
      s.slides = s.slides.filter((sl) => {
        const a = !sl.title ? actionFromHtml(sl.excerpt) : null;
        if (a) actions.push(a);
        return !a;
      });
      if (s.slides.length === 0) sections.splice(i, 1);
    } else if (s.type === "content") {
      // Text band that is only "stiahnuť technickú špecifikáciu".
      const bandAction = !s.title && s.columns.length === 0 ? actionFromHtml(s.excerpt) : null;
      if (bandAction) {
        actions.push(bandAction);
        sections.splice(i, 1);
        continue;
      }
      s.columns = s.columns.filter((c) => {
        const a = !c.title && !c.image && singleLinkColumn(c.html);
        const keep = !(a && (isPdf(a.href) || isShop(a.href)));
        if (!keep && a) actions.push(a);
        return keep;
      });
      if (s.columns.length === 0 && !s.title && !s.excerpt) sections.splice(i, 1);
    }
  }

  if (!hero && actions.length) hero = { actions };
  if (hero) hero.actions = sortActions(actions);
  return hero;
}

/** Layers text slides with headings ("Odolné výtlačky…", "Jednoduché ovládanie…") are feature points → cards. */
function textSlidesToCards(sections: ContentSection[]): ContentSection[] {
  return sections.map((s) =>
    s.type === "slider" && s.slides.length > 1 && s.slides.every((sl) => !sl.image && sl.title)
      ? {
          type: "content",
          id: s.id,
          columns: s.slides.map((sl) => ({ span: s.slides.length >= 3 ? 4 : 6, title: sl.title, html: sl.excerpt })),
        }
      : s,
  );
}

/** Leftover builder titles that carry no words (".", "-"). */
const junkTitle = (t?: string) => !!t && !/[\p{L}\d]/u.test(t);

/**
 * Turns the Layers-builder section list into the original page structure, cleaned up:
 *  - first title band → page header (the page's only <h1>),
 *  - next title band (subtitle, often with spec / e-shop buttons) → intro band,
 *  - a title-only band directly followed by an untitled content grid becomes that grid's
 *    heading, keeping its own band colour (`titleBg`),
 *  - empty sections are dropped.
 */
export function normalizePage(page: Page) {
  const sections = collapseLinkSliders(
    structuredClone(page.sections).filter((s) => !(s.type === "content" && !s.title && !s.excerpt && s.columns.length === 0)),
  );

  let title = displayTitle(page);
  let leadHtml: string | undefined;
  let intro: IntroBand | undefined;

  const first = sections[0];
  if (first && isTitleBand(first)) {
    sections.shift();
    // Product pages already carry their name in the band; prefer it when it's richer.
    if (first.title && first.title.length > 3 && first.title.toLowerCase() !== "kontakt") title = first.title;
    leadHtml = first.excerpt;
  }

  // Subtitle band: either a plain title band, or a title band whose columns are only link buttons.
  const top = sections[0];
  if (top?.type === "content" && top.title && !top.bgImage && top.columns.length <= 3) {
    const links = top.columns.map((c) => (!c.title && !c.image ? singleLinkColumn(c.html) : null));
    if (links.every(Boolean)) {
      sections.shift();
      intro = { title: top.title, excerptHtml: top.excerpt, steps: top.steps, actions: links as { href: string; label: string }[] };
      // Spec / e-shop link bars that directly follow belong to the intro as well.
      if (sections[0]?.type === "links") intro.actions.push(...(sections.shift() as { links: IntroBand["actions"] }).links);
    }
  }

  for (const s of sections) if (s.type === "content" && junkTitle(s.title)) s.title = undefined;

  let hero: ProductHero | undefined;
  if (isProductRoute(page.route)) {
    hero = productHero(sections, intro);
    intro = undefined;
  }

  const merged: ContentSection[] = [];
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i];
    const next = sections[i + 1];
    if (isTitleBand(s) && next?.type === "content" && !next.title && next.columns.length > 0) {
      merged.push({ ...next, title: s.title, excerpt: s.excerpt ?? next.excerpt, steps: s.steps ?? next.steps, titleBg: s.bg });
      i++;
    } else {
      merged.push(s);
    }
  }

  for (const s of merged) if (s.type === "links") s.links = tidyActions(s.links);
  if (intro) intro.actions = tidyActions(intro.actions);
  return { title, leadHtml, intro, hero, sections: textSlidesToCards(merged) };
}

/** A column that only contains one link (WordPress "button" made from a paragraph). */
export function singleLinkColumn(html?: string): { href: string; label: string } | null {
  if (!html) return null;
  const links = [...html.matchAll(/<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)];
  if (links.length !== 1) return null;
  const raw = strip(links[0][2]);
  if (!raw || strip(html) !== raw) return null;
  return { href: links[0][1], label: friendlyLabel(raw, links[0][1]) };
}

/** Some WordPress links used the bare URL as their text – give them a human label. */
export function friendlyLabel(label: string, href: string) {
  if (!/^https?:\/\//.test(label)) return label;
  if (/\.pdf($|\?)/i.test(href)) return "Technická špecifikácia (PDF)";
  if (href.includes("kancelaria.smartcad.sk")) return "Zakúpiť na e-shope";
  return "Viac informácií";
}

/** Consistent heading case: capitalize the first letter, turn SHOUTING into sentence case. */
export function tidyHeading(t: string) {
  let s = t.trim();
  const letters = s.replace(/[^\p{L}]/gu, "");
  if (letters.length > 12 && letters === letters.toUpperCase()) {
    s = s
      .toLowerCase()
      .replace(/\b(hp|pdf|usb|cad|gis|a\d|mfp|ps)\b/gi, (m) => m.toUpperCase());
  }
  return s.charAt(0).toUpperCase() + s.slice(1);
}
