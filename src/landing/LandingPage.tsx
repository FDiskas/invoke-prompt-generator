import {
  ArrowRightIcon,
  CheckIcon,
  DatabaseIcon,
  EyeOffIcon,
  FileJsonIcon,
  MinusIcon,
  PlugIcon,
  ServerOffIcon,
  WifiOffIcon,
} from "lucide-react";
import { StrictMode } from "react";
import { BrandLink } from "@/components/brand/BrandLink";
import { Button } from "@/components/ui/button";
import { translate as t } from "@/i18n/translate";
import {
  APP_PATH,
  continuityModes,
  faqEntries,
  privacyPoints,
  SECTION_IDS,
  usageSteps,
} from "./content";
import { DemoSection } from "./DemoSection";
import { InvokeSetupSection } from "./InvokeSetupSection";
import { Section } from "./Section";
import { TimelinePreview } from "./TimelinePreview";

const MAIN_ID = "main";
const PRIVACY_ICONS = [DatabaseIcon, ServerOffIcon, EyeOffIcon, PlugIcon];

function SiteHeader() {
  const links = [
    { href: `#${SECTION_IDS.demo}`, label: t.landingNavDemo },
    { href: `#${SECTION_IDS.howItWorks}`, label: t.landingNavHowItWorks },
    { href: `#${SECTION_IDS.modes}`, label: t.landingNavModes },
    { href: `#${SECTION_IDS.invoke}`, label: t.landingNavInvoke },
    { href: `#${SECTION_IDS.privacy}`, label: t.landingNavPrivacy },
    { href: `#${SECTION_IDS.faq}`, label: t.landingNavFaq },
  ];
  return (
    <header className="sticky top-0 z-10 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-6 px-4 sm:px-6">
        <BrandLink href="./" />
        <nav aria-label={t.landingNavLabel} className="hidden flex-1 md:block">
          <ul className="flex gap-5 text-muted-foreground text-sm">
            {links.map((link) => (
              <li key={link.href}>
                <a href={link.href} className="hover:text-foreground">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <Button asChild size="sm" className="ml-auto md:ml-0">
          <a href={APP_PATH}>{t.landingOpenApp}</a>
        </Button>
      </div>
    </header>
  );
}

function Hero() {
  const facts = [
    { Icon: DatabaseIcon, text: t.landingFactStorage },
    { Icon: EyeOffIcon, text: t.landingFactNoTracking },
    { Icon: FileJsonIcon, text: t.landingFactExport },
    { Icon: WifiOffIcon, text: t.landingFactOffline },
  ];
  return (
    <section className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1fr_minmax(0,26rem)]">
      <div>
        <p className="font-medium text-muted-foreground text-sm">
          {t.landingHeroEyebrow}
        </p>
        <h1 className="mt-3 text-balance font-bold text-4xl tracking-tight sm:text-5xl">
          {t.landingHeroTitle}
        </h1>
        <p className="mt-5 text-lg text-muted-foreground">
          {t.landingHeroLead}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg">
            <a href={APP_PATH}>
              {t.landingOpenApp}
              <ArrowRightIcon aria-hidden />
            </a>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href={`#${SECTION_IDS.invoke}`}>{t.landingHeroSetup}</a>
          </Button>
        </div>
        <ul className="mt-8 space-y-2 text-sm">
          {facts.map(({ Icon, text }) => (
            <li key={text} className="flex items-center gap-2">
              <Icon className="size-4 text-muted-foreground" aria-hidden />
              {text}
            </li>
          ))}
        </ul>
      </div>
      <TimelinePreview />
    </section>
  );
}

function HowItWorksSection() {
  return (
    <Section
      id={SECTION_IDS.howItWorks}
      title={t.landingHowTitle}
      lead={t.landingHowLead}
    >
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {usageSteps().map((step, index) => (
          <li key={step.title} className="rounded-xl border bg-card p-5">
            <span className="flex size-8 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground text-sm">
              {index + 1}
            </span>
            <h3 className="mt-4 font-semibold">{step.title}</h3>
            <p className="mt-2 text-muted-foreground text-sm leading-relaxed">
              {step.body}
            </p>
          </li>
        ))}
      </ol>
    </Section>
  );
}

function ModeList({
  label,
  items,
  Icon,
}: {
  label: string;
  items: readonly string[];
  Icon: typeof CheckIcon;
}) {
  return (
    <div className="mt-4">
      <h4 className="font-medium text-sm">{label}</h4>
      <ul className="mt-2 space-y-1.5 text-muted-foreground text-sm">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ContinuityModesSection() {
  return (
    <Section
      id={SECTION_IDS.modes}
      title={t.landingModesTitle}
      lead={t.landingModesLead}
    >
      <div className="grid gap-4 md:grid-cols-2">
        {continuityModes().map((mode) => (
          <article key={mode.title} className="rounded-xl border bg-card p-5">
            <h3 className="font-semibold">{mode.title}</h3>
            <p className="mt-2 text-sm leading-relaxed">{mode.summary}</p>
            <ModeList
              label={t.landingModesStrengths}
              items={mode.strengths}
              Icon={CheckIcon}
            />
            <ModeList
              label={t.landingModesLimits}
              items={mode.limits}
              Icon={MinusIcon}
            />
            <p className="mt-4 text-sm">
              <span className="font-medium">{t.landingModesBestFor}: </span>
              <span className="text-muted-foreground">{mode.bestFor}</span>
            </p>
          </article>
        ))}
      </div>
    </Section>
  );
}

function PrivacySection() {
  return (
    <Section
      id={SECTION_IDS.privacy}
      title={t.landingPrivacyTitle}
      lead={t.landingPrivacyLead}
    >
      <ul className="grid gap-4 sm:grid-cols-2">
        {privacyPoints().map((point, index) => {
          const Icon = PRIVACY_ICONS[index] ?? DatabaseIcon;
          return (
            <li key={point.title} className="flex gap-4 rounded-xl border p-5">
              <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
              <div>
                <h3 className="font-semibold">{point.title}</h3>
                <p className="mt-1.5 text-muted-foreground text-sm leading-relaxed">
                  {point.body}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function FaqSection() {
  return (
    <Section id={SECTION_IDS.faq} title={t.landingFaqTitle}>
      <div className="divide-y rounded-xl border">
        {faqEntries().map((entry) => (
          <details key={entry.question} className="group px-5 py-4">
            <summary className="cursor-pointer list-none font-medium marker:hidden">
              <h3 className="inline">{entry.question}</h3>
            </summary>
            <p className="mt-2 text-muted-foreground leading-relaxed">
              {entry.answer}
            </p>
          </details>
        ))}
      </div>
    </Section>
  );
}

export function LandingPage() {
  return (
    <>
      <a
        href={`#${MAIN_ID}`}
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-20 focus:rounded-md focus:bg-background focus:px-3 focus:py-2"
      >
        {t.landingSkipToContent}
      </a>
      <SiteHeader />
      <main id={MAIN_ID}>
        <Hero />
        <DemoSection />
        <HowItWorksSection />
        <ContinuityModesSection />
        <InvokeSetupSection />
        <PrivacySection />
        <FaqSection />
      </main>
      <footer className="border-t py-8 text-center text-muted-foreground text-sm">
        <p className="mx-auto max-w-5xl px-4">{t.landingFooterText}</p>
      </footer>
    </>
  );
}

/** The tree the build prerenders and the browser hydrates; both must render exactly this. */
export function LandingRoot() {
  return (
    <StrictMode>
      <LandingPage />
    </StrictMode>
  );
}
