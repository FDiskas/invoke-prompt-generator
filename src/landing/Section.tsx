import type { ReactNode } from "react";

interface SectionProps {
  id: string;
  title: string;
  lead?: string;
  children: ReactNode;
}

/** A landing page section with an anchor, an h2 and an optional lead paragraph. */
export function Section({ id, title, lead, children }: SectionProps) {
  const headingId = `${id}-heading`;
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="scroll-mt-20 border-t py-16 sm:py-20"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <h2
          id={headingId}
          className="font-semibold text-2xl tracking-tight sm:text-3xl"
        >
          {title}
        </h2>
        {lead && (
          <p className="mt-3 max-w-3xl text-lg text-muted-foreground">{lead}</p>
        )}
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}
