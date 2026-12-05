import { coveredRects, PLATFORM_SAFE_ZONES, POSTING_ORDER, SAFE_FRAME, type SafeBox, type SafeRect, type SafeZonePlatform } from "./platforms.ts";

export type Platform = SafeZonePlatform;
export type Rect = SafeRect;
export type Zone = { rect: Rect; label: string | null };

export const FRAME = SAFE_FRAME;
export const PLATFORMS: readonly { id: Platform; name: string }[] = POSTING_ORDER.map((id) => ({ id, name: PLATFORM_SAFE_ZONES[id].name }));

export function isPlatform(value: unknown): value is Platform {
  return typeof value === "string" && Object.hasOwn(PLATFORM_SAFE_ZONES, value);
}

/** Where the whole picture lands in its element's content box under CSS object-fit, centred as the default object-position puts it. */
export function pictureRect(box: Rect, picture: { width: number; height: number }, fit: string): Rect {
  if (!(picture.width > 0 && picture.height > 0)) return box;
  const contain = Math.min(box.width / picture.width, box.height / picture.height);
  const scales: Record<string, number> = { contain, cover: Math.max(box.width / picture.width, box.height / picture.height), none: 1, "scale-down": Math.min(1, contain) };
  const scale = scales[fit];
  if (scale === undefined) return box;
  const width = picture.width * scale;
  const height = picture.height * scale;
  return { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height };
}

export const isVertical = (picture: Rect): boolean => picture.width > 0 && picture.height >= picture.width;

/** The 9:16 phone screen the apps show a picture on: the picture centred in it, letterboxed when its shape differs. */
export function screenRect(picture: Rect): Rect {
  const ratio = FRAME.width / FRAME.height;
  if (picture.width / picture.height > ratio) {
    const height = picture.width / ratio;
    return { left: picture.left, top: picture.top - (height - picture.height) / 2, width: picture.width, height };
  }
  const width = picture.height * ratio;
  return { left: picture.left - (width - picture.width) / 2, top: picture.top, width, height: picture.height };
}

/** The part of the screen to draw on: cut on each side where the element itself crops the picture, open where the picture is letterboxed. */
export function drawRect(box: Rect, picture: Rect, screen: Rect): Rect {
  const cut = 0.5;
  const left = picture.left < box.left - cut ? box.left : screen.left;
  const top = picture.top < box.top - cut ? box.top : screen.top;
  const right = picture.left + picture.width > box.left + box.width + cut ? box.left + box.width : screen.left + screen.width;
  const bottom = picture.top + picture.height > box.top + box.height + cut ? box.top + box.height : screen.top + screen.height;
  return { left, top, width: right - left, height: bottom - top };
}

/** What the platform covers on the 1080 x 1920 frame, each part named where the platform puts something there. */
export function zonesFor(platform: Platform): Zone[] {
  const box = PLATFORM_SAFE_ZONES[platform].box;
  return coveredRects(box).map((rect) => ({ rect, label: labelFor(rect, box, platform) }));
}

function labelFor(rect: Rect, box: SafeBox, platform: Platform): string | null {
  if (rect.top === 0) return PLATFORM_SAFE_ZONES[platform].name;
  if (rect.top >= box.bottom) return "Caption and username";
  const rail = box.railTop < box.bottom;
  if (rail && rect.left === box.railLeft && rect.top === box.railTop) return "Buttons";
  // With no separate rail, a right margin wider than the left one is the button column.
  if (!rail && rect.left === box.right && FRAME.width - box.right > box.left) return "Buttons";
  return null;
}

/** The outline of the part the platform leaves clear, on the 1080 x 1920 frame, with the step its button rail cuts out. */
export function safeOutline(platform: Platform): [number, number][] {
  const b = PLATFORM_SAFE_ZONES[platform].box;
  if (b.railTop < b.bottom && b.railLeft < b.right) {
    return [[b.left, b.top], [b.right, b.top], [b.right, b.railTop], [b.railLeft, b.railTop], [b.railLeft, b.bottom], [b.left, b.bottom]];
  }
  return [[b.left, b.top], [b.right, b.top], [b.right, b.bottom], [b.left, b.bottom]];
}
