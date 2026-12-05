import assert from "node:assert/strict";
import { test } from "node:test";

import { drawRect, FRAME, pictureRect, PLATFORMS, safeOutline, screenRect, zonesFor } from "../src/zones.ts";

const round = (rect: { left: number; top: number; width: number; height: number }) => Object.fromEntries(Object.entries(rect).map(([key, value]) => [key, Math.round(value * 10) / 10]));

test("a 9:16 video maps onto its element as the page shows it, cut only where the element crops it", () => {
  const video = { width: 540, height: 960 };
  const wide = { left: 100, top: 50, width: 640, height: 360 };
  const contained = pictureRect(wide, video, "contain");
  assert.deepEqual(round(contained), { left: 318.8, top: 50, width: 202.5, height: 360 });
  assert.deepEqual(round(drawRect(wide, contained, screenRect(contained))), round(contained));

  const narrow = { left: 0, top: 0, width: 300, height: 400 };
  const covered = pictureRect(narrow, video, "cover");
  const screen = screenRect(covered);
  assert.deepEqual(round(screen), { left: 0, top: -66.7, width: 300, height: 533.3 });
  assert.deepEqual(round(drawRect(narrow, covered, screen)), { left: 0, top: 0, width: 300, height: 400 });
});

test("a picture of another shape sits centred in the 9:16 screen the apps letterbox it into", () => {
  const box = { left: 10, top: 20, width: 400, height: 500 };
  const picture = pictureRect(box, { width: 800, height: 1000 }, "fill");
  const screen = screenRect(picture);
  assert.deepEqual(round(screen), { left: 10, top: -85.6, width: 400, height: 711.1 });
  assert.deepEqual(round(drawRect(box, picture, screen)), round(screen));
});

test("each platform's covered zones and clear outline split the whole frame, with buttons named only where it has a button column", () => {
  const area = (points: [number, number][]) => Math.abs(points.reduce((sum, [x, y], i) => { const [nx, ny] = points[(i + 1) % points.length]; return sum + x * ny - nx * y; }, 0)) / 2;
  const withButtons: string[] = [];
  for (const { id, name } of PLATFORMS) {
    const zones = zonesFor(id);
    const covered = zones.reduce((sum, { rect }) => sum + rect.width * rect.height, 0);
    assert.equal(covered + area(safeOutline(id)), FRAME.width * FRAME.height, id);
    assert.equal(zones.find(({ rect }) => rect.top === 0)?.label, name);
    if (zones.some(({ label }) => label === "Buttons")) withButtons.push(id);
  }
  assert.deepEqual(withButtons.sort(), ["shorts", "tiktok"]);
});
