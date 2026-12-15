import { ChevronRightIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

const SECTION_CLASS = "flex flex-col gap-3 border-t pt-3";
const HEADING_CLASS =
  "text-[11px] font-medium tracking-wide text-muted-foreground uppercase";

/** A titled group of Inspector fields, set apart from the group before it by a line. */
export function InspectorSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={SECTION_CLASS}>
      <h3 className={HEADING_CLASS}>{title}</h3>
      {children}
    </section>
  );
}

/** A group of rarely used fields, closed until the user opens it. */
export function InspectorAdvancedSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <Collapsible className={SECTION_CLASS}>
      <CollapsibleTrigger className="group flex items-center gap-1 rounded-sm text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
        <ChevronRightIcon className="size-3.5 text-muted-foreground transition-transform group-data-[state=open]:rotate-90" />
        <h3 className={HEADING_CLASS}>{title}</h3>
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-3">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
