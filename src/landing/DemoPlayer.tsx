import {
  FilmIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { translate as t } from "@/i18n/translate";
import { cn } from "@/lib/utils";
import { DemoTimelineView, formatClock, rowDotClass } from "./DemoTimelineView";
import { type LandingDemo, demoPosterSrc, demoVideoSrc } from "./demos";
import {
  buildDemoTimeline,
  type DemoTimeline,
  filmSecondsAt,
  isPlayingAt,
  mediaSecondsAt,
} from "./demoTimeline";

const MILLISECONDS_PER_SECOND = 1000;

function clamp(sec: number, durationSec: number): number {
  return Math.min(Math.max(sec, 0), durationSec);
}

function isPortrait(aspectRatio: string): boolean {
  const [width = 1, height = 1] = aspectRatio.split(":").map(Number);
  return width < height;
}

/**
 * The time of one demo, from its video when the file loads, else from a plain clock, so the
 * Timeline also plays before a video is added.
 */
function useDemoClock(durationSec: number) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [currentSec, setCurrentSec] = useState(0);
  const [isPlaying, setPlaying] = useState(false);
  const [hasVideo, setHasVideo] = useState(true);
  const [isMuted, setMuted] = useState(false);
  const clockSecRef = useRef(0);

  useEffect(() => {
    // The prerendered <video> may fail before hydration attaches onError. Only `error` tells:
    // networkState is NETWORK_NO_SOURCE for a moment while a file that exists starts to load.
    if (videoRef.current?.error) {
      setHasVideo(false);
    }
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      return;
    }
    let frame = 0;
    let lastTime = performance.now();
    const tick = (now: number) => {
      const video = videoRef.current;
      if (hasVideo && video) {
        setCurrentSec(
          filmSecondsAt(video.currentTime, video.duration, durationSec),
        );
      } else {
        const elapsedSec = (now - lastTime) / MILLISECONDS_PER_SECOND;
        const next = clockSecRef.current + elapsedSec;
        clockSecRef.current = Math.min(next, durationSec);
        setCurrentSec(clockSecRef.current);
        if (next >= durationSec) {
          setPlaying(false);
        }
      }
      lastTime = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying, hasVideo, durationSec]);

  const seek = (sec: number) => {
    const target = clamp(sec, durationSec);
    clockSecRef.current = target;
    setCurrentSec(target);
    const video = videoRef.current;
    if (hasVideo && video) {
      video.currentTime = mediaSecondsAt(target, video.duration, durationSec);
    }
  };

  const togglePlay = () => {
    const video = videoRef.current;
    const atEnd = currentSec >= durationSec;
    if (atEnd) {
      seek(0);
    }
    if (!(hasVideo && video)) {
      setPlaying((playing) => atEnd || !playing);
      return;
    }
    if (video.paused || video.ended) {
      void video.play().catch(() => setPlaying(false));
    } else {
      video.pause();
    }
  };

  const toggleMuted = () => {
    setMuted((muted) => {
      if (videoRef.current) {
        videoRef.current.muted = !muted;
      }
      return !muted;
    });
  };

  const videoEvents = {
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => {
      setPlaying(false);
      setCurrentSec(durationSec);
    },
    onError: () => {
      setHasVideo(false);
      setPlaying(false);
    },
  };

  return {
    videoRef,
    videoEvents,
    currentSec,
    isPlaying,
    hasVideo,
    isMuted,
    seek,
    togglePlay,
    restart: () => seek(0),
    toggleMuted,
  };
}

function NowPlaying({
  timeline,
  currentSec,
}: {
  timeline: DemoTimeline;
  currentSec: number;
}) {
  return (
    <dl className="grid gap-x-3 gap-y-1 text-xs sm:grid-cols-[auto_1fr]">
      {timeline.rows.map((row) => {
        const active = row.blocks.filter((block) =>
          isPlayingAt(block, currentSec),
        );
        return (
          <div key={`${row.kind}-${row.label}`} className="contents">
            <dt className="flex items-center gap-2 text-muted-foreground">
              <span
                aria-hidden
                className={cn(
                  "size-2 shrink-0 rounded-full",
                  rowDotClass(row.kind),
                )}
              />
              {row.label}
            </dt>
            <dd
              className={cn(
                "truncate",
                active.length === 0 && "text-muted-foreground/60",
              )}
            >
              {active.length > 0
                ? active.map((block) => block.label).join(" + ")
                : "–"}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function MissingVideo({ title }: { title: string }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-zinc-900 via-zinc-800 to-rose-950 p-6 text-center text-zinc-100">
      <FilmIcon className="size-8 opacity-70" aria-hidden />
      <p className="font-medium">{title}</p>
      <p className="max-w-xs text-sm text-zinc-300">{t.landingDemoNoVideo}</p>
    </div>
  );
}

/** One demo: the rendered video on the left, its Timeline on the right, on one shared clock. */
export function DemoPlayer({ demo }: { demo: LandingDemo }) {
  const timeline = useMemo(() => buildDemoTimeline(demo.film), [demo.film]);
  const clock = useDemoClock(timeline.durationSec);
  const portrait = isPortrait(demo.film.aspectRatio);
  const PlayStateIcon = clock.isPlaying ? PauseIcon : PlayIcon;
  const MuteIcon = clock.isMuted ? VolumeXIcon : Volume2Icon;

  return (
    <div
      className={cn(
        "grid items-start gap-6",
        portrait
          ? "md:grid-cols-[minmax(0,17rem)_1fr]"
          : "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]",
      )}
    >
      <div
        className={cn(
          "relative overflow-hidden rounded-xl border bg-black shadow-sm",
          portrait && "mx-auto w-full max-w-[17rem]",
        )}
        style={{ aspectRatio: demo.film.aspectRatio.replace(":", " / ") }}
      >
        <video
          ref={clock.videoRef}
          src={demoVideoSrc(demo)}
          poster={demoPosterSrc(demo)}
          preload="metadata"
          playsInline
          className="size-full cursor-pointer object-cover"
          onClick={clock.togglePlay}
          {...clock.videoEvents}
        />
        {!clock.hasVideo && <MissingVideo title={demo.title} />}
      </div>

      <div className="rounded-xl border bg-card p-3 shadow-sm sm:p-4">
        <div className="mb-3 flex items-center gap-1">
          <Button
            size="icon"
            variant="secondary"
            aria-label={
              clock.isPlaying ? t.landingDemoPause : t.landingDemoPlay
            }
            onClick={clock.togglePlay}
          >
            <PlayStateIcon aria-hidden />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={t.landingDemoRestart}
            onClick={clock.restart}
          >
            <RotateCcwIcon aria-hidden />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            aria-label={clock.isMuted ? t.landingDemoUnmute : t.landingDemoMute}
            aria-pressed={clock.isMuted}
            disabled={!clock.hasVideo}
            onClick={clock.toggleMuted}
          >
            <MuteIcon aria-hidden />
          </Button>
          <span className="ml-auto font-mono text-xs text-muted-foreground tabular-nums">
            {formatClock(clock.currentSec)} /{" "}
            {formatClock(timeline.durationSec)}
          </span>
        </div>
        <DemoTimelineView
          timeline={timeline}
          currentSec={clock.currentSec}
          onSeek={clock.seek}
          onTogglePlay={clock.togglePlay}
        />
        <div className="mt-4 border-t pt-3">
          <NowPlaying timeline={timeline} currentSec={clock.currentSec} />
        </div>
      </div>
    </div>
  );
}
