import { AlertTriangleIcon, InfoIcon } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Film } from "@/domain/schema";
import type { ResolvedSegment } from "@/domain/segmentPrompts";
import type { FilmNotice, ValidationIssue } from "@/domain/validation";
import { translate as t, withParams } from "@/i18n/translate";
import { blocksExport, type InvokeSetupIssue } from "@/invoke/invokeSetup";
import { useAppStore } from "@/state/appStore";
import {
  filmNoticeMessage,
  invokeSetupMessage,
  stalePromptMessage,
  validationMessage,
} from "./validationMessages";

interface FilmIssuesProps {
  film: Film;
  /** Problems that block the export. */
  errors: readonly ValidationIssue[];
  /** Invoke setup problems; only those that {@link blocksExport} stop the export. */
  warnings: readonly InvokeSetupIssue[];
  /** Segments whose saved prompt is older than their Timeline content; export still uses it. */
  stalePrompts: readonly ResolvedSegment[];
  /** Advice about the Film itself, with a quick fix. */
  notices: readonly FilmNotice[];
  segmentCount: number;
  onOpenSettings: () => void;
}

function IssueFixes({
  issue,
  onOpenSettings,
}: {
  issue: InvokeSetupIssue;
  onOpenSettings: () => void;
}) {
  const editFilm = useAppStore((state) => state.editFilm);
  if (issue.code !== "invokeNoRef2vaTransformer") {
    return null;
  }
  return (
    <div className="flex gap-2">
      {issue.available > 0 && (
        <Button variant="secondary" size="sm" onClick={onOpenSettings}>
          {t.fixOpenSettings}
        </Button>
      )}
      <Button
        variant="secondary"
        size="sm"
        onClick={() =>
          editFilm((current) => ({ ...current, continuityMode: "frameChain" }))
        }
      >
        {t.fixUseFrameChain}
      </Button>
    </div>
  );
}

function UseReferenceModeButton() {
  const editFilm = useAppStore((state) => state.editFilm);
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={() =>
        editFilm((current) => ({ ...current, continuityMode: "reference" }))
      }
    >
      {t.fixUseReferenceMode}
    </Button>
  );
}

function issuesLabel(errorCount: number, warningCount: number): string {
  const parts: string[] = [];
  if (errorCount > 0) {
    parts.push(withParams(t.issuesCount(errorCount), { count: errorCount }));
  }
  if (warningCount > 0) {
    parts.push(
      withParams(t.warningsCount(warningCount), { count: warningCount }),
    );
  }
  return parts.join(", ");
}

/** The problem count in the editor header, with a list of every problem and its quick fix. */
export function FilmIssues({
  film,
  errors,
  warnings,
  stalePrompts,
  notices: filmNotices,
  segmentCount,
  onOpenSettings,
}: FilmIssuesProps) {
  const [open, setOpen] = useState(false);
  const blocking = warnings.filter(blocksExport);
  const notices = warnings.filter((issue) => !blocksExport(issue));
  const errorCount = errors.length + blocking.length;
  const noticeCount = notices.length + stalePrompts.length + filmNotices.length;

  if (errorCount === 0 && noticeCount === 0) {
    return (
      <Badge variant="secondary">
        {withParams(t.segmentsTitle, { count: segmentCount })}
      </Badge>
    );
  }
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(!open)}>
        <AlertTriangleIcon
          className={errorCount > 0 ? "text-destructive" : "text-amber-500"}
        />
        {issuesLabel(errorCount, noticeCount)}
      </Button>
      {open && (
        <ul className="absolute top-10 right-0 z-30 w-96 rounded-md border bg-popover p-3 text-sm text-popover-foreground shadow-lg">
          {errors.map((issue, index) => (
            <li key={`${issue.code}-${index}`} className="flex gap-2 py-1">
              <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0 text-destructive" />
              {validationMessage(film, issue)}
            </li>
          ))}
          {[...blocking, ...notices].map((issue, index) => (
            <li key={`${issue.code}-${index}`} className="flex gap-2 py-1">
              {blocksExport(issue) ? (
                <AlertTriangleIcon className="mt-0.5 size-3.5 shrink-0 text-destructive" />
              ) : (
                <InfoIcon className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
              )}
              <div className="flex flex-col items-start gap-1">
                {invokeSetupMessage(issue)}
                <IssueFixes issue={issue} onOpenSettings={onOpenSettings} />
              </div>
            </li>
          ))}
          {filmNotices.map((notice) => (
            <li key={notice.code} className="flex gap-2 py-1">
              <InfoIcon className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
              <div className="flex flex-col items-start gap-1">
                {filmNoticeMessage(notice)}
                <UseReferenceModeButton />
              </div>
            </li>
          ))}
          {stalePrompts.map((resolved) => (
            <li
              key={`stale-${resolved.segment.index}`}
              className="flex gap-2 py-1"
            >
              <InfoIcon className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
              {stalePromptMessage(resolved)}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
