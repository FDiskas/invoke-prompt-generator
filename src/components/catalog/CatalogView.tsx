import {
  DownloadIcon,
  FilmIcon,
  PlusIcon,
  SettingsIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { BrandLink } from "@/components/brand/BrandLink";
import { askConfirm } from "@/components/feedback/confirmDialog";
import { IconButton } from "@/components/feedback/IconButton";
import { ThemeToggle } from "@/components/feedback/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Film } from "@/domain/schema";
import { translate as t, withParams } from "@/i18n/translate";
import { LANDING_PATH_FROM_APP } from "@/landing/content";
import {
  type ConflictChoice,
  downloadCatalog,
  importCatalog,
} from "@/services/catalogService";
import { useAppStore } from "@/state/appStore";

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.round(seconds % 60);
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

async function chooseOnConflict(film: Film): Promise<ConflictChoice> {
  const overwrite = await askConfirm({
    title: t.catalogConflictTitle,
    description: withParams(t.catalogConflict, { title: film.title }),
    confirmLabel: t.catalogReplace,
    cancelLabel: t.catalogImportCopy,
  });
  return overwrite ? "overwrite" : "copy";
}

interface FilmCardProps {
  film: Film;
  onOpen: () => void;
  onExport: () => void;
  onDelete: () => void;
}

function FilmCard({ film, onOpen, onExport, onDelete }: FilmCardProps) {
  return (
    <Card className="gap-3 py-4">
      <CardHeader className="px-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <FilmIcon className="size-4" />
          <button
            type="button"
            className="truncate text-left hover:underline"
            onClick={onOpen}
          >
            {film.title}
          </button>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 px-4 text-sm text-muted-foreground">
        <p>
          {formatDuration(film.durationSec)} · {film.aspectRatio} ·{" "}
          {film.quality} ·{" "}
          {withParams(t.catalogScenes(film.scenes.length), {
            count: film.scenes.length,
          })}
        </p>
        <p className="text-xs">
          {withParams(t.catalogUpdated, {
            date: new Date(film.updatedAt).toLocaleString(),
          })}
        </p>
        <div className="flex gap-2">
          <Button size="sm" onClick={onOpen}>
            {t.open}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onExport}
            aria-label={t.catalogExportOne}
          >
            <DownloadIcon />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onDelete}
            aria-label={t.delete}
          >
            <Trash2Icon />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function CatalogView({
  onOpenSettings,
}: {
  onOpenSettings: () => void;
}) {
  const films = useAppStore((state) => state.films);
  const createFilm = useAppStore((state) => state.createFilm);
  const createExampleFilm = useAppStore((state) => state.createExampleFilm);
  const openFilm = useAppStore((state) => state.openFilm);
  const removeFilm = useAppStore((state) => state.removeFilm);
  const refreshCatalog = useAppStore((state) => state.refreshCatalog);
  const [title, setTitle] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  async function handleImport(file: File | undefined) {
    if (!file) {
      return;
    }
    try {
      const count = await importCatalog(file, {
        chooseOnConflict,
        copySuffix: t.catalogCopySuffix,
      });
      toast.success(withParams(t.catalogImported, { count }));
      await refreshCatalog();
    } catch (error) {
      toast.error(withParams(t.catalogImportFailed, { error: String(error) }));
    }
  }

  async function handleDelete(film: Film) {
    const confirmed = await askConfirm({
      title: t.catalogDeleteTitle,
      description: withParams(t.catalogDeleteConfirm, { title: film.title }),
      confirmLabel: t.delete,
      cancelLabel: t.cancel,
      destructive: true,
    });
    if (confirmed) {
      await removeFilm(film.id);
      toast.success(withParams(t.catalogDeleted, { title: film.title }));
    }
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4 sm:px-6">
          <BrandLink
            href={LANDING_PATH_FROM_APP}
            nameClassName="hidden sm:inline"
          />
          <div className="ml-auto flex gap-2">
            <Button variant="outline" onClick={() => fileInput.current?.click()}>
              <UploadIcon /> {t.catalogImport}
            </Button>
            <Button
              variant="outline"
              disabled={films.length === 0}
              onClick={() => void downloadCatalog(films)}
            >
              <DownloadIcon /> {t.catalogExportAll}
            </Button>
            <ThemeToggle />
            <IconButton
              label={t.settingsTitle}
              size="icon"
              variant="outline"
              onClick={onOpenSettings}
            >
              <SettingsIcon />
            </IconButton>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(event) => {
                void handleImport(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6">
        <h1 className="text-2xl font-bold">{t.catalogHeading}</h1>

        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void createFilm(title.trim() || t.catalogUntitled);
          }}
        >
          <Input
            value={title}
            placeholder={t.catalogNewTitle}
            onChange={(event) => setTitle(event.target.value)}
          />
          <Button type="submit">
            <PlusIcon /> {t.catalogNewFilm}
          </Button>
        </form>

        {films.length === 0 ? (
          <div className="flex flex-col items-start gap-3">
            <p className="text-muted-foreground">{t.catalogEmpty}</p>
            <Button variant="outline" onClick={() => void createExampleFilm()}>
              <FilmIcon /> {t.catalogExampleFilm}
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {films.map((film) => (
              <FilmCard
                key={film.id}
                film={film}
                onOpen={() => void openFilm(film.id)}
                onExport={() => void downloadCatalog([film])}
                onDelete={() => void handleDelete(film)}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
