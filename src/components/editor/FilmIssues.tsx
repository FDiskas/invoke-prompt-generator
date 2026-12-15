import { InfoIcon, TriangleAlertIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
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

/** "error" blocks the export; "info" is advice. */
type IssueSeverity = "error" | "info";

function IssueAlert({
  severity,
  children,
}: {
  severity: IssueSeverity;
  children: ReactNode;
}) {
  return (
    <Alert variant={severity === "error" ? "destructive" : "default"}>
      {severity === "error" ? <TriangleAlertIcon /> : <InfoIcon />}
      <AlertDescription className="text-foreground">
        {children}
      </AlertDescription>
    </Alert>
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

/** The problem count in the editor header, with a list of every problem and its quick fix; nothing when the Film has no problems. */
export function FilmIssues({
  film,
  errors,
  warnings,
  stalePrompts,
  notices: filmNotices,
  onOpenSettings,
}: FilmIssuesProps) {
  const blocking = warnings.filter(blocksExport);
  const notices = warnings.filter((issue) => !blocksExport(issue));
  const errorCount = errors.length + blocking.length;
  const noticeCount = notices.length + stalePrompts.length + filmNotices.length;

  if (errorCount === 0 && noticeCount === 0) {
    return null;
  }
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          <TriangleAlertIcon
            className={errorCount > 0 ? "text-destructive" : undefined}
          />
          {issuesLabel(errorCount, noticeCount)}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="flex max-h-[70vh] w-96 flex-col gap-2 overflow-y-auto"
      >
        {errors.map((issue, index) => (
          <IssueAlert key={`${issue.code}-${index}`} severity="error">
            {validationMessage(film, issue)}
          </IssueAlert>
        ))}
        {[...blocking, ...notices].map((issue, index) => (
          <IssueAlert
            key={`${issue.code}-${index}`}
            severity={blocksExport(issue) ? "error" : "info"}
          >
            {invokeSetupMessage(issue)}
            <IssueFixes issue={issue} onOpenSettings={onOpenSettings} />
          </IssueAlert>
        ))}
        {filmNotices.map((notice) => (
          <IssueAlert key={notice.code} severity="info">
            {filmNoticeMessage(notice)}
            <UseReferenceModeButton />
          </IssueAlert>
        ))}
        {stalePrompts.map((resolved) => (
          <IssueAlert key={`stale-${resolved.segment.index}`} severity="info">
            {stalePromptMessage(resolved)}
          </IssueAlert>
        ))}
      </PopoverContent>
    </Popover>
  );
}
