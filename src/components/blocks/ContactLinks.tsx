import { site } from "@/lib/site";
import { cn } from "@/lib/cn";
import { Icon } from "@/components/ui/Icon";

const linkClass =
  "inline-flex min-h-11 items-center gap-2 break-all font-medium text-brand-700 underline underline-offset-4 hover:text-brand-900";

/** "Obchod:" / "Servis:" – plain text before the address, so only the address is the link. */
function MailRow({ label, email }: { label?: string; email: string }) {
  if (!label) {
    return (
      <a href={`mailto:${email}`} className={linkClass}>
        <Icon name="mail" className="size-5 shrink-0" />
        {email}
      </a>
    );
  }
  return (
    <span className="flex flex-wrap items-center gap-x-2">
      <Icon name="mail" className="size-5 shrink-0 text-brand-700" />
      <span className="text-ink-muted">{label}:</span>
      <a href={`mailto:${email}`} className={linkClass}>
        {email}
      </a>
    </span>
  );
}

/**
 * Phone + e-mail with icons – the same look next to the contact form and on /kontakt.
 * With `service`, both role addresses are listed and labelled (Obchod / Servis).
 */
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
        <MailRow label={service ? "Obchod" : undefined} email={site.email} />
      </li>
      {service && (
        <li>
          <MailRow label="Servis" email={site.serviceEmail} />
        </li>
      )}
    </ul>
  );
}
