// Builds the extension into dist/unpacked (load it with "Load unpacked") and dist/safe-zones-extension-<version>.zip (the same files,
// zipped, for the browsers' add-on stores). Needs Node 18 or newer and esbuild (npm install). Nothing is minified.
import { build } from "esbuild";
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, "dist");
const UNPACKED = join(OUT, "unpacked");
const { version } = JSON.parse(readFileSync(join(ROOT, "manifest.json"), "utf8"));

/** Files copied as they are: [from, to inside the extension]. */
const COPIED = [
  ["manifest.json", "manifest.json"],
  ["src/popup.html", "popup.html"],
  ["src/popup.css", "popup.css"],
  ["icons/16.png", "icons/16.png"],
  ["icons/32.png", "icons/32.png"],
  ["icons/48.png", "icons/48.png"],
  ["icons/128.png", "icons/128.png"],
  ["brand/lockup-light.svg", "lockup-light.svg"],
  ["brand/lockup-dark.svg", "lockup-dark.svg"],
];

rmSync(UNPACKED, { recursive: true, force: true });
mkdirSync(join(UNPACKED, "icons"), { recursive: true });

await build({
  absWorkingDir: ROOT,
  entryPoints: { content: "src/content.ts", popup: "src/popup.ts" },
  outdir: UNPACKED,
  bundle: true,
  format: "iife",
  target: ["chrome110", "firefox140"],
  charset: "utf8",
  legalComments: "none",
  tsconfigRaw: {},
  logLevel: "warning",
});
for (const [from, to] of COPIED) copyFileSync(join(ROOT, from), join(UNPACKED, to));

const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]));
const packed = files(UNPACKED).map((path) => ({ name: relative(UNPACKED, path).split("\\").join("/"), data: readFileSync(path) }));
const zipPath = join(OUT, `safe-zones-extension-${version}.zip`);
writeFileSync(zipPath, zip(packed));
console.log(`${relative(ROOT, UNPACKED)} and ${relative(ROOT, zipPath)} (${packed.length} files)`);

/** A plain zip, entries sorted and dated 2026-01-01 so the same files give the same archive. */
function zip(entries) {
  const date = ((2026 - 1980) << 9) | (1 << 5) | 1;
  const parts = [];
  const central = [];
  let offset = 0;
  for (const { name, data } of [...entries].sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const deflated = deflateRawSync(data, { level: 9 });
    const method = deflated.length < data.length ? 8 : 0;
    const body = method ? deflated : data;
    const crc = crc32(data);
    const nameBytes = Buffer.from(name, "utf8");
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(0x0314, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(0x0800, 8);
    entry.writeUInt16LE(method, 10);
    entry.writeUInt16LE(date, 14);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(body.length, 20);
    entry.writeUInt32LE(data.length, 24);
    entry.writeUInt16LE(nameBytes.length, 28);
    entry.writeUInt32LE((0o100644 << 16) >>> 0, 38);
    entry.writeUInt32LE(offset, 42);
    parts.push(local, nameBytes, body);
    central.push(entry, nameBytes);
    offset += local.length + nameBytes.length + body.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, directory, end]);
}
