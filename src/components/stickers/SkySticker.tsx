import type { CSSProperties, ReactNode } from "react";

interface SkyStickerProps {
  children: ReactNode;
  className?: string;
  /** Width via CSS length/clamp (e.g. "clamp(5.2rem, 8.5vw, 7.6rem)"). */
  size?: string;
  /** Initial casual tilt in degrees. */
  rotate?: number;
  /** Optional gentle vertical bob period in seconds (compositor-only CSS). */
  bob?: number;
  /** Accessible label for screen readers. */
  label?: string;
}

/**
 * Tactile throwable sky collectible wrapper.
 * Powered lazily by SkyStickerManager (GSAP Draggable + InertiaPlugin) on first touch/press.
 */
export function SkySticker({
  children,
  className = "",
  size = "clamp(5rem, 8vw, 7.2rem)",
  rotate = 0,
  bob = 0,
  label,
}: SkyStickerProps) {
  const style = {
    width: size,
    "--sticker-rot": `${rotate}deg`,
    "--sticker-bob": bob > 0 ? `${bob}s` : undefined,
  } as CSSProperties;

  return (
    <div
      data-sticker=""
      role={label ? "img" : undefined}
      aria-label={label}
      style={style}
      className={`sky-sticker absolute z-20 cursor-grab select-none active:cursor-grabbing ${bob > 0 ? "sky-sticker-bob" : ""} ${className}`}
    >
      <div className="sky-sticker-inner">{children}</div>
    </div>
  );
}
