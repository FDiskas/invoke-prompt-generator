import { ClapperboardIcon } from "lucide-react";
import { PRODUCT_NAME } from "@/landing/content";

/** The product logo and name, linking to the landing page; the same mark on the landing page and in the app. */
export function BrandLink({
  href,
  nameClassName,
}: {
  href: string;
  nameClassName?: string;
}) {
  return (
    <a
      href={href}
      aria-label={PRODUCT_NAME}
      className="flex shrink-0 items-center gap-2 font-semibold"
    >
      <ClapperboardIcon className="size-5" aria-hidden />
      <span className={nameClassName}>{PRODUCT_NAME}</span>
    </a>
  );
}
