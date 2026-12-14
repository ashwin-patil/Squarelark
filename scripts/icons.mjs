import { deflateSync } from "node:zlib";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const name = Buffer.from(type), length = Buffer.alloc(4), crc = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(Buffer.concat([name, data])));
  return Buffer.concat([length, name, data, crc]);
}
// Original provisional castle tile. PNG variants support home-screen implementations that cannot use SVG.
export async function writeIcons(directory) {
  for (const size of [180, 192, 512]) {
    const stride = 1 + size * 3, raw = Buffer.alloc(stride * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const a = x / size, b = y / size;
      const disc = (a - .5) ** 2 + (b - .5) ** 2 < .34 ** 2;
      const body = a >= .35 && a <= .65 && b >= .42 && b <= .69;
      const battlement = a >= .30 && a <= .70 && b >= .29 && b <= .45 &&
        (b >= .37 || a <= .39 || a >= .61 || (a >= .465 && a <= .535));
      const base = a >= .30 && a <= .70 && b >= .69 && b <= .75;
      const door = a >= .46 && a <= .54 && b >= .54 && b <= .69;
      const color = door ? [232, 187, 89] : disc && !(body || battlement || base) ? [247, 242, 231] : [29, 71, 57];
      raw.set(color, y * stride + 1 + x * 3);
    }
    const header = Buffer.alloc(13);
    header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 2;
    await writeFile(join(directory, `icon-${size}.png`), Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0)),
    ]));
  }
}
