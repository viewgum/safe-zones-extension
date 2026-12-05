# Safe zones extension for short videos

A browser extension that shows what TikTok, Instagram Reels, YouTube Shorts and Facebook Reels cover on a vertical video or image,
on any web page. Click its button, pick an app, and the parts that app's interface covers are shaded over the video under the
pointer: its top bar, its buttons, and the caption and username area. The dashed line marks where text, faces and logos stay in
view. For Chrome, Edge and Firefox (desktop), Manifest V3.

<img src="docs/screenshot-tiktok.png" width="720" alt="A web page with a vertical video of a brunch menu board and the extension's popup with TikTok picked: the top bar, the button column and the caption area shaded over the video, the clear area outlined with a dashed line">

## Install from this repository

1. Download `safe-zones-extension-1.0.0.zip` from the
   [latest release](https://github.com/viewgum/safe-zones-extension/releases/latest) and unzip it into a folder you keep.
2. Chrome or Edge: open `chrome://extensions` (or `edge://extensions`), switch on Developer mode, click **Load unpacked** and pick
   that folder. Firefox: open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on** and pick `manifest.json`
   in that folder (it stays until Firefox restarts).
3. Pin it from the puzzle icon, open a page with a vertical video or image, and click its button.

Or build it yourself (Node 22.18 or newer):

```bash
npm install
npm run build    # dist/unpacked, and the same files zipped in dist/
npm test         # the zone mapping
```

## What it covers, and where the figures come from

| App | Clear area on a 1080 x 1920 frame |
|---|---|
| TikTok | x 120 to 960, y 240 to 1260, and x up to 780 from y 840 down (the button column) |
| Instagram Reels | x 65 to 1015, y 269 to 1248 |
| YouTube Shorts | x 48 to 888, y 288 to 1248 |
| Facebook Reels | x 65 to 1015, y 269 to 1248 |

These are each app's own published figures, the only pixel figures the apps publish, and all of them are written for ads:
TikTok's In-Feed safe zone file, Google's vertical video ads guide for Shorts, and Meta's 14% top, 35% bottom and 6% sides for
Reels. Regular posts cover a little less at the bottom, so the figures are the safe choice for both. Each source, with the date it
was read, is in [viewgum/short-form-video-specs](https://github.com/viewgum/short-form-video-specs). A picture of another shape is
shown inside the 9:16 screen the apps fit it into.

## Privacy

- It runs only in the tab where you click it, and only after you click it (`activeTab` and `scripting`, no host permissions).
- It looks only at where videos and images sit on that page.
- It stores nothing and sends nothing: no account, no tracking, no ads, no network requests. It works offline.

## Files

| Path | What |
|---|---|
| `src/platforms.ts` | The four apps' clear areas on the 1080 x 1920 frame |
| `src/zones.ts` | Maps a video or image on the page to the 9:16 screen and the zones on it |
| `src/content.ts` | The overlay, drawn in its own shadow root above the page |
| `src/popup.*` | The toolbar popup: on or off, and which app |
| `build.mjs` | Bundles with esbuild into `dist/unpacked` and a zip |

## License

MIT for the code (see [LICENSE](LICENSE) and [NOTICE](NOTICE)); the ViewGum name and logo are not covered.

The same zones, as a free checker for a video file and as template images, are on https://viewgum.com/safe-zones
