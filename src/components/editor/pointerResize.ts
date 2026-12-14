import type { PointerEvent as ReactPointerEvent } from "react";

/**
 * Starts a horizontal resize on pointer down: calls `onResize` with the new value while the
 * pointer moves. `pixelsPerUnit` converts pointer movement into the value's unit.
 */
export function startPointerResize(
  event: ReactPointerEvent,
  initialValue: number,
  resize: { pixelsPerUnit: number; onResize: (value: number) => void },
): void {
  event.stopPropagation();
  event.preventDefault();
  const startX = event.clientX;
  const handleMove = (moveEvent: PointerEvent) => {
    resize.onResize(
      initialValue + (moveEvent.clientX - startX) / resize.pixelsPerUnit,
    );
  };
  const handleUp = () => {
    window.removeEventListener("pointermove", handleMove);
    window.removeEventListener("pointerup", handleUp);
  };
  window.addEventListener("pointermove", handleMove);
  window.addEventListener("pointerup", handleUp);
}
