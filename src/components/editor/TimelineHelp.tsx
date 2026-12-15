import { CircleHelpIcon } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "@/components/feedback/IconButton";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { translate as t } from "@/i18n/translate";

function HelpRow({ keys, action }: { keys: ReactNode; action: string }) {
  return (
    <li className="flex items-center justify-between gap-4">
      <KbdGroup>{keys}</KbdGroup>
      <span className="text-muted-foreground">{action}</span>
    </li>
  );
}

/** How to zoom and scroll the Timeline, behind a help button. */
export function TimelineHelp() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <IconButton label={t.timelineControls}>
          <CircleHelpIcon />
        </IconButton>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 text-sm">
        <p className="mb-2 font-medium">{t.timelineControls}</p>
        <ul className="flex flex-col gap-2">
          <HelpRow keys={<Kbd>{t.timelineKeyWheel}</Kbd>} action={t.zoom} />
          <HelpRow
            keys={
              <>
                <Kbd>Shift</Kbd>+<Kbd>{t.timelineKeyWheel}</Kbd>
              </>
            }
            action={t.timelineScroll}
          />
          <HelpRow
            keys={<Kbd>{t.timelineKeySideWheel}</Kbd>}
            action={t.timelineScroll}
          />
          <HelpRow
            keys={<Kbd>{t.timelineKeyDragEmpty}</Kbd>}
            action={t.timelineScroll}
          />
        </ul>
      </PopoverContent>
    </Popover>
  );
}
