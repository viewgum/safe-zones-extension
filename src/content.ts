import { drawRect, FRAME, isPlatform, isVertical, pictureRect, PLATFORMS, safeOutline, screenRect, zonesFor, type Platform, type Rect } from "./zones.ts";

type State = { on: boolean; platform: Platform; used: boolean };
type Api = { get(): State; set(next: Partial<State>): State };
type Media = HTMLVideoElement | HTMLImageElement;

const SVG = "http://www.w3.org/2000/svg";
const MIN_SIDE = 80;
const LABEL_PX = 13;
const scope = globalThis as unknown as { viewgumSafeZones?: Api };

if (!scope.viewgumSafeZones) scope.viewgumSafeZones = start();

function start(): Api {
  const state: State = { on: false, platform: PLATFORMS[0].id, used: false };
  const host = document.createElement("viewgum-safe-zones");
  host.style.cssText = "all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483647;display:block;contain:strict";
  const root = host.attachShadow({ mode: "open" });
  const clip = document.createElement("div");
  clip.style.cssText = "position:absolute;overflow:hidden;display:none";
  const svg = svgNode("svg", { viewBox: `0 0 ${FRAME.width} ${FRAME.height}`, preserveAspectRatio: "none" });
  svg.style.cssText = "position:absolute;overflow:visible;font:600 13px system-ui,-apple-system,'Segoe UI',sans-serif";
  clip.append(svg);
  root.append(clip);

  let labels: { node: SVGTextElement; rect: Rect }[] = [];
  let target: Media | null = null;
  let pointer: { x: number; y: number } | null = null;
  let frame = 0;
  let searched = 0;
  let drawn = "";

  const onMove = (event: PointerEvent) => {
    pointer = { x: event.clientX, y: event.clientY };
  };

  function paint() {
    svg.replaceChildren();
    labels = [];
    const zones = zonesFor(state.platform);
    for (const { rect } of zones) svg.append(svgNode("rect", { x: rect.left, y: rect.top, width: rect.width, height: rect.height, fill: "#E8407F", "fill-opacity": "0.42" }));
    const points = safeOutline(state.platform).map(([x, y]) => `${x},${y}`).join(" ");
    svg.append(svgNode("polygon", { points, fill: "none", stroke: "#0D1B2E", "stroke-opacity": "0.55", "stroke-width": "4", "vector-effect": "non-scaling-stroke" }));
    svg.append(svgNode("polygon", { points, fill: "none", stroke: "#FFFFFF", "stroke-width": "2", "stroke-dasharray": "6 4", "vector-effect": "non-scaling-stroke" }));
    svg.append(svgNode("rect", { x: 0, y: 0, width: FRAME.width, height: FRAME.height, fill: "none", stroke: "#FFFFFF", "stroke-opacity": "0.7", "stroke-width": "1", "vector-effect": "non-scaling-stroke" }));
    for (const { rect, label } of zones) {
      if (!label) continue;
      const node = svgNode("text", { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, "text-anchor": "middle", "dominant-baseline": "central", fill: "#FFFFFF", stroke: "#0D1B2E", "stroke-opacity": "0.8", "paint-order": "stroke" });
      node.textContent = label;
      svg.append(node);
      labels.push({ node, rect });
    }
    drawn = "";
  }

  function fitLabels(scale: number) {
    const size = LABEL_PX / scale;
    for (const { node, rect } of labels) {
      const long = (node.textContent ?? "").length * size * 0.62 + size;
      const across = long <= rect.width && size * 1.6 <= rect.height;
      const upright = !across && long <= rect.height && size * 1.6 <= rect.width;
      node.setAttribute("font-size", String(size));
      node.setAttribute("stroke-width", String(3 / scale));
      node.setAttribute("display", across || upright ? "inline" : "none");
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      if (upright) node.setAttribute("transform", `rotate(-90 ${cx} ${cy})`);
      else node.removeAttribute("transform");
    }
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    if (pointer) {
      const hit = mediaAt(pointer.x, pointer.y);
      pointer = null;
      if (hit) target = hit;
    }
    if ((!target || !target.isConnected) && now - searched > 250) {
      searched = now;
      target = largestMedia();
    }
    const spot = target ? place(target) : null;
    const key = spot ? [spot.draw.left, spot.draw.top, spot.draw.width, spot.draw.height, spot.screen.left, spot.screen.top, spot.screen.width].map((v) => v.toFixed(1)).join() : "";
    if (key === drawn) return;
    drawn = key;
    if (!spot) {
      clip.style.display = "none";
      return;
    }
    const { draw, screen } = spot;
    Object.assign(clip.style, { display: "block", left: `${draw.left}px`, top: `${draw.top}px`, width: `${draw.width}px`, height: `${draw.height}px` });
    Object.assign(svg.style, { left: `${screen.left - draw.left}px`, top: `${screen.top - draw.top}px`, width: `${screen.width}px`, height: `${screen.height}px` });
    fitLabels(screen.width / FRAME.width);
  }

  function turnOn() {
    document.documentElement.append(host);
    window.addEventListener("pointermove", onMove, { capture: true, passive: true });
    target = null;
    searched = 0;
    paint();
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  }

  function turnOff() {
    cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", onMove, { capture: true });
    host.remove();
    target = null;
  }

  return {
    get: () => ({ ...state }),
    set(next) {
      const platform = isPlatform(next.platform) ? next.platform : state.platform;
      const on = typeof next.on === "boolean" ? next.on : state.on;
      const changed = platform !== state.platform;
      state.used = true;
      state.platform = platform;
      if (on && !state.on) {
        state.on = true;
        turnOn();
      } else if (!on && state.on) {
        state.on = false;
        turnOff();
      } else if (on && changed) {
        paint();
      }
      return { ...state };
    },
  };
}

function svgNode<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  return node;
}

const isMedia = (node: Element): node is Media => node instanceof HTMLVideoElement || node instanceof HTMLImageElement;

/** Where a video or image sits on screen and the 9:16 screen around it, or null if it is too small, off screen or not vertical. */
function place(media: Media): { draw: Rect; screen: Rect } | null {
  const outer = media.getBoundingClientRect();
  if (outer.width < MIN_SIDE || outer.height < MIN_SIDE || outer.bottom <= 0 || outer.right <= 0 || outer.top >= innerHeight || outer.left >= innerWidth) return null;
  const style = getComputedStyle(media);
  const px = (value: string) => parseFloat(value) || 0;
  const left = px(style.borderLeftWidth) + px(style.paddingLeft);
  const top = px(style.borderTopWidth) + px(style.paddingTop);
  const box = {
    left: outer.left + left,
    top: outer.top + top,
    width: outer.width - left - px(style.borderRightWidth) - px(style.paddingRight),
    height: outer.height - top - px(style.borderBottomWidth) - px(style.paddingBottom),
  };
  const natural = media instanceof HTMLVideoElement ? { width: media.videoWidth, height: media.videoHeight } : { width: media.naturalWidth, height: media.naturalHeight };
  const picture = pictureRect(box, natural, style.objectFit);
  if (!isVertical(picture)) return null;
  const screen = screenRect(picture);
  return { draw: drawRect(box, picture, screen), screen };
}

/** The top vertical video or image under the pointer, looking through open shadow roots, then any video there that ignores the pointer. */
function mediaAt(x: number, y: number): Media | null {
  for (const node of document.elementsFromPoint(x, y)) {
    const inner = node.shadowRoot ? node.shadowRoot.elementsFromPoint(x, y) : [];
    for (const candidate of [...inner, node]) if (isMedia(candidate) && place(candidate)) return candidate;
  }
  for (const video of document.querySelectorAll("video")) {
    const r = video.getBoundingClientRect();
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && place(video)) return video;
  }
  return null;
}

function largestMedia(): Media | null {
  let best: Media | null = null;
  let bestArea = 0;
  for (const media of document.querySelectorAll<Media>("video, img")) {
    const spot = place(media);
    if (!spot) continue;
    const r = media.getBoundingClientRect();
    const area = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
    if (area > bestArea) {
      best = media;
      bestArea = area;
    }
  }
  return best;
}
