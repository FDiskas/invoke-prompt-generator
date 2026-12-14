import { CheckIcon, CopyIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { translate as t } from "@/i18n/translate";

const COPIED_FEEDBACK_MS = 2000;

interface CodeBlockProps {
  code: string;
  label: string;
}

/** A code sample with a copy button; `label` names the file or language for screen readers and the header. */
export function CodeBlock({ code, label }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), COPIED_FEEDBACK_MS);
  };

  return (
    <figure className="overflow-hidden rounded-lg border bg-muted/50">
      <figcaption className="flex items-center justify-between border-b px-4 py-1.5 font-mono text-muted-foreground text-xs">
        {label}
        <Button variant="ghost" size="sm" onClick={() => void copy()}>
          {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
          {copied ? t.landingCopied : t.landingCopy}
        </Button>
      </figcaption>
      <pre className="overflow-x-auto p-4 text-sm leading-relaxed">
        <code>{code}</code>
      </pre>
    </figure>
  );
}
