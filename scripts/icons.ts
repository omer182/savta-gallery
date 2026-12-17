/**
 * Generates the site's icons (PLAN.md §8).
 *
 *   npm run icons
 *
 * The mark is the ב of her name in the header: the Anka CLM glyph, kept here as
 * a path so nothing has to load the font. Ink on sunflower yellow, because the
 * site's own paper ground disappears in a row of browser tabs.
 *
 * Tab icons get rounded corners. The home-screen ones are full squares with no
 * transparency: iOS and Android mask the corners themselves.
 */
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const GROUND = "#E8A21C";
const INK = "#1C1A15";

/** Font units, y up. */
const GLYPH =
  "M82 -31Q129 128 209 295Q220 319 244 333Q268 347 297 346Q435 338 592 299Q784 251 991 152Q1065 234 1103 320Q1141 405 1141 516Q1141 642 1098 742Q1056 841 989 903Q914 972 808 1010Q703 1049 594 1049Q345 1049 129 926L90 987Q240 1083 388 1120Q535 1157 739 1157Q891 1157 1029 1114Q1167 1070 1260 983Q1444 808 1444 541Q1444 364 1376 218Q1307 72 1186 -31Q1020 56 854 120Q688 183 590 195Q562 198 544 188Q527 178 522 162L457 -31Q359 2 264 0Q169 -1 82 -31Z";
const BOX = { x0: 82, y0: -31, x1: 1444, y1: 1157 };

/** `fill` is the share of the icon the letter takes up. */
function svg(fill: number, radius: number) {
  const k = (512 * fill) / Math.max(BOX.x1 - BOX.x0, BOX.y1 - BOX.y0);
  const x = 256 - (k * (BOX.x0 + BOX.x1)) / 2;
  const y = 256 + (k * (BOX.y0 + BOX.y1)) / 2;
  const n = (v: number) => v.toFixed(3);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">` +
    `<rect width="512" height="512" rx="${radius}" fill="${GROUND}"/>` +
    `<path fill="${INK}" transform="translate(${n(x)} ${n(y)}) scale(${n(k)} ${n(-k)})" d="${GLYPH}"/></svg>`
  );
}

const png = (source: string, size: number) =>
  sharp(Buffer.from(source)).resize(size, size).png().toBuffer();

/** An .ico is a small directory followed by ordinary PNGs. */
function ico(entries: Array<{ size: number; data: Buffer }>) {
  const head = Buffer.alloc(6 + 16 * entries.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(entries.length, 4);
  let offset = head.length;
  entries.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(size, at);
    head.writeUInt8(size, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(data.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...entries.map((e) => e.data)]);
}

async function main() {
  const write = async (file: string, data: Buffer | string) => {
    await fs.writeFile(path.resolve(process.cwd(), file), data);
    console.log("wrote", file);
  };

  const tab = svg(0.7, 96);
  await write("app/icon.svg", tab);
  await write(
    "app/favicon.ico",
    ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(tab, size) })))),
  );

  // Smaller letter: Android may mask these down to a circle.
  const home = svg(0.56, 0);
  await write("app/apple-icon.png", await png(home, 180));
  await write("public/icon-192.png", await png(home, 192));
  await write("public/icon-512.png", await png(home, 512));
}

void main();
