/**
 * Generates the site's icons (PLAN.md §8).
 *
 *   npm run icons
 *
 * Both sources come from one of her own paintings, the tall sunflower (no. 19
 * on her list), brightened so it holds up at 16px. Browser tabs get the flower
 * cut out along its petals; home screens get it against its blue sky, as a full
 * square with no transparency: iOS and Android mask the corners themselves.
 */
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const SRC = path.resolve(process.cwd(), "scripts/icon-src");
const TAB = path.join(SRC, "sunflower-cutout.png");
const HOME = path.join(SRC, "sunflower-square.png");

const png = (source: string, size: number) => sharp(source).resize(size, size).png({ palette: true, quality: 95 }).toBuffer();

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

  await write("app/icon.png", await png(TAB, 192));
  await write(
    "app/favicon.ico",
    ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(TAB, size) })))),
  );

  await write("app/apple-icon.png", await png(HOME, 180));
  await write("public/icon-192.png", await png(HOME, 192));
  await write("public/icon-512.png", await png(HOME, 512));
}

void main();
