import { site } from "@/lib/site";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/Icon";

const linkClass =
  "inline-flex min-h-11 items-center gap-2 break-all font-medium text-brand-700 underline underline-offset-4 hover:text-brand-900";

/** Phone + e-mail with icons – the same look next to the contact form and on /kontakt. */
export function ContactLinks({ className, service = false }: { className?: string; service?: boolean }) {
  return (
    <ul className={cn("space-y-1", className)}>
      <li>
        <a href={`tel:${site.phone.replace(/\s/g, "")}`} className={linkClass}>
          <Icon name="phone" className="size-5 shrink-0" />
          {site.phoneDisplay}
        </a>
      </li>
      <li>
        <a href={`mailto:${site.email}`} className={linkClass}>
          <Icon name="mail" className="size-5 shrink-0" />
          {site.email}
        </a>
      </li>
      {service && (
        <li>
          <a href={`mailto:${site.serviceEmail}`} className={linkClass}>
            <Icon name="mail" className="size-5 shrink-0" />
            <span>
              <span className="text-ink-muted no-underline">Servis: </span>
              {site.serviceEmail}
            </span>
          </a>
        </li>
      )}
    </ul>
  );
}
