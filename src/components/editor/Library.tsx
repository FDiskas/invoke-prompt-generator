import { useDraggable } from "@dnd-kit/core";
import {
  AudioLinesIcon,
  ClapperboardIcon,
  GripVerticalIcon,
  MessageSquareIcon,
  MusicIcon,
  PlusIcon,
  UserIcon,
  VideoIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { createCharacter } from "@/domain/factories";
import { addCharacter } from "@/domain/filmEdits";
import { translate as t } from "@/i18n/translate";
import { cn } from "@/lib/utils";
import { useAppStore } from "@/state/appStore";
import type { DragPayload } from "./dropRules";

interface LibraryItemProps {
  id: string;
  payload: DragPayload;
  icon: ReactNode;
  label: string;
  onClick?: () => void;
}

function LibraryItem({ id, payload, icon, label, onClick }: LibraryItemProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id,
    data: payload,
  });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={cn(
        "group flex cursor-grab touch-none items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm shadow-xs transition select-none hover:-translate-y-px hover:border-ring hover:bg-accent hover:shadow-sm active:cursor-grabbing",
        isDragging && "opacity-50",
      )}
    >
      {icon}
      <span className="truncate">{label}</span>
      <GripVerticalIcon
        aria-hidden="true"
        className="ml-auto size-4 shrink-0 text-muted-foreground/60 transition group-hover:text-foreground"
      />
    </div>
  );
}

/** Width of the Library column; the editor header lines its brand cell up with it. */
export const LIBRARY_WIDTH_CLASS = "w-56";

export function Library() {
  const film = useAppStore((state) => state.film);
  const editFilm = useAppStore((state) => state.editFilm);
  const select = useAppStore((state) => state.select);
  if (!film) {
    return null;
  }

  function newCharacter() {
    const character = createCharacter(t.libraryNewCharacterName);
    editFilm((current) => addCharacter(current, character));
    select({ kind: "character", characterId: character.id });
  }

  return (
    <aside
      className={cn(
        LIBRARY_WIDTH_CLASS,
        "flex shrink-0 flex-col gap-4 overflow-y-auto border-r p-3",
      )}
    >
      <section className="flex flex-col gap-2">
        <h2 className="text-xs font-semibold uppercase text-muted-foreground">
          {t.libraryElements}
        </h2>
        <LibraryItem
          id="lib-scene"
          payload={{ kind: "newScene" }}
          icon={<ClapperboardIcon />}
          label={t.scene}
        />
        <LibraryItem
          id="lib-camera"
          payload={{ kind: "newItem", track: "cameraMoves" }}
          icon={<VideoIcon />}
          label={t.cameraMove}
        />
        <LibraryItem
          id="lib-dialogue"
          payload={{ kind: "newItem", track: "dialogueLines" }}
          icon={<MessageSquareIcon />}
          label={t.dialogueLine}
        />
        <LibraryItem
          id="lib-sound"
          payload={{ kind: "newItem", track: "sounds" }}
          icon={<AudioLinesIcon />}
          label={t.sound}
        />
        <LibraryItem
          id="lib-film-music"
          payload={{ kind: "newFilmMusic" }}
          icon={<MusicIcon />}
          label={t.filmMusic}
        />
        <p className="text-xs text-muted-foreground">{t.libraryDragHint}</p>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-xs font-semibold uppercase text-muted-foreground">
          {t.characters}
        </h2>
        {film.characters.map((character) => (
          <LibraryItem
            key={character.id}
            id={`lib-character-${character.id}`}
            payload={{ kind: "character", characterId: character.id }}
            icon={<UserIcon />}
            label={character.name}
            onClick={() =>
              select({ kind: "character", characterId: character.id })
            }
          />
        ))}
        <Button variant="outline" size="sm" onClick={newCharacter}>
          <PlusIcon /> {t.libraryAddCharacter}
        </Button>
        {film.characters.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {t.libraryCharacterHint}
          </p>
        )}
      </section>
    </aside>
  );
}
