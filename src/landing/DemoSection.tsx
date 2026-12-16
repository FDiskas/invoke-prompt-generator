import { PencilIcon } from "lucide-react";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { translate as t } from "@/i18n/translate";
import { SECTION_IDS } from "./content";
import { DemoPlayer } from "./DemoPlayer";
import { demoEditorHref, type LandingDemo, landingDemos } from "./demos";
import { Section } from "./Section";

function DemoPanel({ demo }: { demo: LandingDemo }) {
  return (
    <div className="space-y-4">
      <DemoPlayer demo={demo} />
      <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {demo.summary}
        </p>
        <Button asChild variant="outline" className="shrink-0">
          <a href={demoEditorHref(demo)}>
            <PencilIcon aria-hidden />
            {t.landingDemoOpenInEditor}
          </a>
        </Button>
      </div>
    </div>
  );
}

/** Rendered videos next to the Timelines they came from; tabs appear once there is more than one demo. */
export function DemoSection() {
  const demos = useMemo(landingDemos, []);
  const [first] = demos;
  if (!first) {
    return null;
  }
  return (
    <Section
      id={SECTION_IDS.demo}
      title={t.landingDemoTitle}
      lead={t.landingDemoLead}
    >
      {demos.length === 1 ? (
        <DemoPanel demo={first} />
      ) : (
        <Tabs defaultValue={first.exampleId}>
          <TabsList className="h-auto flex-wrap">
            {demos.map((demo) => (
              <TabsTrigger key={demo.exampleId} value={demo.exampleId}>
                {demo.title}
              </TabsTrigger>
            ))}
          </TabsList>
          {demos.map((demo) => (
            <TabsContent
              key={demo.exampleId}
              value={demo.exampleId}
              className="mt-4"
            >
              <DemoPanel demo={demo} />
            </TabsContent>
          ))}
        </Tabs>
      )}
    </Section>
  );
}
