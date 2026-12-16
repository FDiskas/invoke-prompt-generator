import {
  createCameraMove,
  createDialogueLine,
  createSound,
  newId,
} from "../factories";
import type {
  CameraMove,
  Character,
  DialogueLine,
  FilmMusic,
  Sound,
} from "../schema";

export interface TimeSpan {
  startSec: number;
  endSec: number;
}

type Shot = TimeSpan &
  Pick<CameraMove, "shotType" | "movement" | "amplitude" | "speed">;

interface Line extends TimeSpan {
  speaker: Character;
  text: string;
  tone: string;
  addressee?: Character;
}

export function shot({ startSec, ...rest }: Shot): CameraMove {
  return { ...createCameraMove(startSec), ...rest };
}

export function line({
  speaker,
  addressee,
  startSec,
  ...rest
}: Line): DialogueLine {
  return {
    ...createDialogueLine(speaker, startSec),
    ...rest,
    ...(addressee && { addresseeId: addressee.id }),
  };
}

export function sound(span: TimeSpan, description: string): Sound {
  return { ...createSound(span.startSec), endSec: span.endSec, description };
}

export function music(span: TimeSpan, description: string): FilmMusic {
  return { id: newId(), ...span, description };
}
