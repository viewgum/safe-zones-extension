// What each app leaves clear on a 1080 x 1920 vertical frame, from its own published figures. They are all written for ads, the
// only pixel figures the apps publish: TikTok's In-Feed safe zone file (scaled from 2880 x 5120), Google's vertical video ads guide
// for YouTube Shorts, and Meta's 14% top, 35% bottom and 6% sides for Reels (rounded). Each source, with the date it was read, is in
// https://github.com/viewgum/short-form-video-specs (data/safe-zones.json).

export type SafeRect = { left: number; top: number; width: number; height: number };

/** A clear box on the 1080 x 1920 frame; with no button column, `railTop` is `bottom` and `railLeft` is `right`. */
export type SafeBox = { left: number; right: number; top: number; bottom: number; railTop: number; railLeft: number };

export type SafeZonePlatform = "tiktok" | "shorts" | "reels" | "facebook";

export const SAFE_FRAME = { width: 1080, height: 1920 } as const;

const META_BOX: SafeBox = { left: 65, right: 1015, top: 269, bottom: 1248, railTop: 1248, railLeft: 1015 };

export const PLATFORM_SAFE_ZONES: Record<SafeZonePlatform, { name: string; box: SafeBox }> = {
  tiktok: { name: "TikTok", box: { left: 120, right: 960, top: 240, bottom: 1260, railTop: 840, railLeft: 780 } },
  shorts: { name: "YouTube Shorts", box: { left: 48, right: 888, top: 288, bottom: 1248, railTop: 1248, railLeft: 888 } },
  reels: { name: "Instagram Reels", box: META_BOX },
  facebook: { name: "Facebook Reels", box: META_BOX },
};

/** The order the popup lists them in. */
export const POSTING_ORDER: readonly SafeZonePlatform[] = ["tiktok", "reels", "shorts", "facebook"];

/** What an app's box leaves covered on the frame: above and below it, its sides, and its button column from `railTop` down. */
export function coveredRects(box: SafeBox): SafeRect[] {
  const { width, height } = SAFE_FRAME;
  return [
    { left: 0, top: 0, width, height: box.top },
    { left: 0, top: box.bottom, width, height: height - box.bottom },
    { left: 0, top: box.top, width: box.left, height: box.bottom - box.top },
    { left: box.right, top: box.top, width: width - box.right, height: box.railTop - box.top },
    { left: box.railLeft, top: box.railTop, width: width - box.railLeft, height: box.bottom - box.railTop },
  ].filter((rect) => rect.width > 0 && rect.height > 0);
}
