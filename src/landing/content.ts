import { translate as t } from "@/i18n/translate";

/** Text the landing page, its structured data and llms.txt share, so they never disagree. */
export interface TitledText {
  title: string;
  body: string;
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export const PRODUCT_NAME = "Film Scene Builder";
export const APP_PATH = "app/";
export const DEFAULT_INVOKE_URL = "http://localhost:9090";
/** Stands for the page origin where the real one is not known: in prerendered HTML and in llms.txt without a site URL. */
export const ORIGIN_PLACEHOLDER = "https://your-film-scene-builder.example";

export const SECTION_IDS = {
  howItWorks: "how-it-works",
  invoke: "invoke-setup",
  privacy: "privacy",
  faq: "faq",
} as const;

export function usageSteps(): TitledText[] {
  return [
    { title: t.landingStepCreateTitle, body: t.landingStepCreateBody },
    { title: t.landingStepCharactersTitle, body: t.landingStepCharactersBody },
    { title: t.landingStepTimelineTitle, body: t.landingStepTimelineBody },
    { title: t.landingStepPromptsTitle, body: t.landingStepPromptsBody },
    { title: t.landingStepExportTitle, body: t.landingStepExportBody },
    { title: t.landingStepRenderTitle, body: t.landingStepRenderBody },
  ];
}

export function privacyPoints(): TitledText[] {
  return [
    { title: t.landingPrivacyStorageTitle, body: t.landingPrivacyStorageBody },
    {
      title: t.landingPrivacyNoBackendTitle,
      body: t.landingPrivacyNoBackendBody,
    },
    {
      title: t.landingPrivacyNoTrackingTitle,
      body: t.landingPrivacyNoTrackingBody,
    },
    {
      title: t.landingPrivacyConnectionsTitle,
      body: t.landingPrivacyConnectionsBody,
    },
  ];
}

export function faqEntries(): FaqEntry[] {
  return [
    { question: t.landingFaqFreeQuestion, answer: t.landingFaqFreeAnswer },
    {
      question: t.landingFaqNeedInvokeQuestion,
      answer: t.landingFaqNeedInvokeAnswer,
    },
    { question: t.landingFaqModelsQuestion, answer: t.landingFaqModelsAnswer },
    { question: t.landingFaqLengthQuestion, answer: t.landingFaqLengthAnswer },
    { question: t.landingFaqCorsQuestion, answer: t.landingFaqCorsAnswer },
    { question: t.landingFaqDataQuestion, answer: t.landingFaqDataAnswer },
    { question: t.landingFaqRenderQuestion, answer: t.landingFaqRenderAnswer },
  ];
}

/** The invokeai.yaml lines that let the page at `origin` call the Invoke API. */
export function invokeCorsYaml(origin: string): string {
  return [
    "# Put user settings here - see https://invoke.ai/configuration/invokeai-yaml/:",
    "multiuser: false",
    "",
    "allow_origins:",
    `  - ${origin}`,
    'allow_methods: ["*"]',
    'allow_headers: ["*"]',
    "allow_credentials: true",
  ].join("\n");
}
