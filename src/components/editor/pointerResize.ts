import type { PointerEvent as ReactPointerEvent } from "react";

export interface PointerResize {
  /** Converts pointer movement into the value's unit. */
  pixelsPerUnit: number;
  onResize: (value: number) => void;
  /** Called once when the pointer is released. */
  onEnd?: () => void;
  /** Direction that changes the value; horizontal by default. */
  axis?: "x" | "y";
}

/** Starts a resize on pointer down: calls `onResize` with the new value while the pointer moves. */
export function startPointerResize(
  event: ReactPointerEvent,
  initialValue: number,
  { pixelsPerUnit, onResize, onEnd, axis = "x" }: PointerResize,
): void {
  event.stopPropagation();
  event.preventDefault();
  const position = (pointer: { clientX: number; clientY: number }) =>
    axis === "x" ? pointer.clientX : pointer.clientY;
  const start = position(event);
  const handleMove = (moveEvent: PointerEvent) => {
    onResize(initialValue + (position(moveEvent) - start) / pixelsPerUnit);
  };
  const handleUp = () => {
    window.removeEventListener("pointermove", handleMove);
    window.removeEventListener("pointerup", handleUp);
    onEnd?.();
  };
  window.addEventListener("pointermove", handleMove);
  window.addEventListener("pointerup", handleUp);
}
