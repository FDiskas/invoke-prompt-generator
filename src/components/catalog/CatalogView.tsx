import {
  ClapperboardIcon,
  ClockIcon,
  DownloadIcon,
  FilmIcon,
  PlusIcon,
  SettingsIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { BrandLink } from "@/components/brand/BrandLink";
import { askConfirm } from "@/components/feedback/confirmDialog";
import { IconButton } from "@/components/feedback/IconButton";
import { ThemeToggle } from "@/components/feedback/ThemeToggle";
import { AspectRatioIcon } from "@/components/film/AspectRatioIcon";
import { qualityLabel } from "@/components/film/qualityLabel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DEFAULT_EXAMPLE_ID } from "@/domain/examples/examples";
import type { Film } from "@/domain/schema";
import { translate as t, withParams } from "@/i18n/translate";
import { LANDING_PATH_FROM_APP } from "@/landing/content";
import { formatRelativeTime } from "@/lib/relativeTime";
import {
  type ConflictChoice,
  downloadCatalog,
  importCatalog,
} from "@/services/catalogService";
import { describeError } from "@/services/errorMessage";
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

function firstImageIdOf(film: Film): string | undefined {
  return film.scenes.find((scene) => scene.startImageId)?.startImageId;
}

function FilmThumbnail({ film, imageUrl }: { film: Film; imageUrl?: string }) {
  return (
    <div className="flex aspect-video items-center justify-center overflow-hidden rounded-md bg-muted">
      {imageUrl ? (
        <img
          src={imageUrl}
          alt=""
          className="size-full object-cover"
          draggable={false}
        />
      ) : (
        <FilmIcon className="size-8 text-muted-foreground/50" />
      )}
      <span className="sr-only">{film.title}</span>
    </div>
  );
}

function FilmFacts({ film }: { film: Film }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      <Badge variant="secondary">
        <ClockIcon />
        {formatDuration(film.durationSec)}
      </Badge>
      <Badge variant="secondary">
        <AspectRatioIcon ratio={film.aspectRatio} />
        {film.aspectRatio}
      </Badge>
      <Badge variant="secondary">{qualityLabel(film.quality)}</Badge>
      <Badge variant="secondary">
        <ClapperboardIcon />
        {withParams(t.catalogScenes(film.scenes.length), {
          count: film.scenes.length,
        })}
      </Badge>
    </div>
  );
}

function UpdatedAt({ isoDate }: { isoDate: string }) {
  const date = new Date(isoDate);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <p className="w-fit text-xs">
          {withParams(t.catalogUpdated, {
            date: formatRelativeTime(date, new Date()),
          })}
        </p>
      </TooltipTrigger>
      <TooltipContent>{date.toLocaleString()}</TooltipContent>
    </Tooltip>
  );
}

interface FilmCardProps {
  film: Film;
  imageUrl?: string;
  onOpen: () => void;
  onExport: () => void;
  onDelete: () => void;
}

function FilmCard({
  film,
  imageUrl,
  onOpen,
  onExport,
  onDelete,
}: FilmCardProps) {
  return (
    <Card className="gap-3 overflow-hidden pt-0 pb-4">
      <button
        type="button"
        className="block text-left transition-opacity hover:opacity-85 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        onClick={onOpen}
        aria-label={withParams(t.catalogOpenFilm, { title: film.title })}
      >
        <FilmThumbnail film={film} imageUrl={imageUrl} />
      </button>
      <CardHeader className="px-4">
        <CardTitle className="text-base">
          <button
            type="button"
            className="block w-full truncate text-left hover:underline"
            onClick={onOpen}
          >
            {film.title}
          </button>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 px-4 text-sm text-muted-foreground">
        <FilmFacts film={film} />
        <UpdatedAt isoDate={film.updatedAt} />
        <div className="flex gap-2">
          <Button size="sm" onClick={onOpen}>
            {t.open}
          </Button>
          <IconButton
            label={t.catalogExportOne}
            variant="outline"
            size="icon-sm"
            onClick={onExport}
          >
            <DownloadIcon />
          </IconButton>
          <IconButton label={t.delete} size="icon-sm" onClick={onDelete}>
            <Trash2Icon />
          </IconButton>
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
  const imageUrls = useAppStore((state) => state.imageUrls);
  const ensureImageUrls = useAppStore((state) => state.ensureImageUrls);

  useEffect(() => {
    const imageIds = films
      .map(firstImageIdOf)
      .filter((imageId) => imageId !== undefined);
    void ensureImageUrls(imageIds);
  }, [films, ensureImageUrls]);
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
      toast.error(
        withParams(t.catalogImportFailed, { error: describeError(error) }),
      );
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
            <Button
              variant="outline"
              onClick={() => fileInput.current?.click()}
            >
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
            <Button variant="outline" onClick={() => void createExampleFilm(DEFAULT_EXAMPLE_ID)}>
              <FilmIcon /> {t.catalogExampleFilm}
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {films.map((film) => (
              <FilmCard
                key={film.id}
                film={film}
                imageUrl={imageUrls[firstImageIdOf(film) ?? ""]}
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
