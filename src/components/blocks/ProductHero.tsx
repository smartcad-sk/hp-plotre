import Image from "next/image";
import type { ProductHero as Data } from "@/lib/normalize";
import { tidyHeading } from "@/lib/normalize";
import { cn } from "@/lib/cn";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Heading } from "@/components/ui/Heading";
import { Icon } from "@/components/ui/Icon";
import { Prose } from "@/components/ui/Prose";
import { Section } from "@/components/ui/Section";

const simplify = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^\p{L}\d]+/gu, " ").trim();

/** The model name again (often with the part number) adds nothing under the h1. */
function subtitle(title: string | undefined, pageTitle: string) {
  if (!title) return undefined;
  const a = simplify(title);
  const b = simplify(pageTitle);
  return a === b || a.startsWith(b) || b.startsWith(a) ? undefined : tidyHeading(title);
}

/** Action buttons in one order and style on every product page: e-shop, specification, video. */
export function ProductActions({ actions, className }: { actions: Data["actions"]; className?: string }) {
  if (!actions.length) return null;
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:flex-wrap", className)}>
      {actions.map((a, i) => {
        const pdf = /\.pdf($|\?)/i.test(a.href);
        const video = /youtu\.?be|\.mp4($|\?)/i.test(a.href);
        return (
          <ButtonLink key={a.href} href={a.href} variant={i === 0 && !pdf && !video ? "primary" : "outline"} arrow={!pdf && !video}>
            {pdf && <Icon name="document" className="size-5 shrink-0" />}
            {video && <Icon name="play" className="size-5 shrink-0" />}
            {a.label}
            {pdf && <span className="sr-only"> (PDF)</span>}
          </ButtonLink>
        );
      })}
    </div>
  );
}

/** Opening block of every product page: picture beside subtitle, short text and buttons. */
export function ProductHero({ data, pageTitle }: { data: Data; pageTitle: string }) {
  const heading = subtitle(data.title, pageTitle);
  const text = Boolean(heading || data.excerptHtml || data.actions.length);
  return (
    <Section aria-labelledby={heading ? "product-hero-title" : undefined} aria-label={heading ? undefined : pageTitle}>
      <Container
        className={cn("grid items-center gap-8", data.image && text && "md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]")}
      >
        {data.image && (
          <Image
            src={data.image.src}
            alt={data.image.alt || pageTitle}
            width={data.image.width ?? 800}
            height={data.image.height ?? 600}
            sizes="(min-width: 768px) 40vw, 100vw"
            priority
            className="mx-auto h-auto max-h-96 w-full object-contain"
            style={{ maxWidth: data.image.width ? `min(100%, ${data.image.width}px)` : undefined }}
          />
        )}
        {text && (
          <div className="space-y-5">
            {heading && (
              <Heading id="product-hero-title" level={2} size="lg" className="text-brand-900">
                {heading}
              </Heading>
            )}
            {data.excerptHtml && <Prose html={data.excerptHtml} className="text-lg" />}
            <ProductActions actions={data.actions} className="pt-1" />
          </div>
        )}
      </Container>
    </Section>
  );
}
