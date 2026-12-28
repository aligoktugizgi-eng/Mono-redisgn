// Which format keeps a picture sharper at the same weight? Uses the codecs of Squoosh (https://squoosh.app).
//   npm run squoosh ../public/photos/one.jpg
// Lists quality, weight and how much of the detail is left (SSIM, 1 is identical), and leaves the files in results/.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, extname } from "node:path";
import { createRequire } from "node:module";
import readAvif, { init as startReadAvif } from "@jsquash/avif/decode.js";
import writeAvif, { init as startWriteAvif } from "@jsquash/avif/encode.js";
import readJpeg, { init as startReadJpeg } from "@jsquash/jpeg/decode.js";
import readWebp, { init as startReadWebp } from "@jsquash/webp/decode.js";
import writeWebp, { init as startWriteWebp } from "@jsquash/webp/encode.js";

// Browsers have this, Node does not, and the codecs hand their pictures over in it.
globalThis.ImageData ??= class ImageData {
  constructor(data, width, height) {
    Object.assign(this, { data, width, height });
  }
};
const find = createRequire(import.meta.url).resolve;
const start = async (begin, file) => begin(await WebAssembly.compile(readFileSync(find(`@jsquash/${file}`))));
await Promise.all([
  start(startReadAvif, "avif/codec/dec/avif_dec.wasm"),
  start(startWriteAvif, "avif/codec/enc/avif_enc.wasm"),
  start(startReadJpeg, "jpeg/codec/dec/mozjpeg_dec.wasm"),
  start(startReadWebp, "webp/codec/dec/webp_dec.wasm"),
  start(startWriteWebp, "webp/codec/enc/webp_enc_simd.wasm"),
]);
const read = { ".avif": readAvif, ".jpg": readJpeg, ".jpeg": readJpeg, ".webp": readWebp };

const grey = ({ data }) => Float32Array.from({ length: data.length / 4 }, (_, i) => 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]);

/** Structural similarity in blocks of 8 by 8. The mean says how it looks overall, the worst twentieth where it breaks. */
function likeness(a, b, width, height) {
  const found = [];
  for (let y = 0; y + 8 <= height; y += 4) {
    for (let x = 0; x + 8 <= width; x += 4) {
      let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
      for (let j = 0; j < 8; j += 1) {
        for (let i = 0; i < 8; i += 1) {
          const p = a[(y + j) * width + x + i], q = b[(y + j) * width + x + i];
          sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q;
        }
      }
      const ma = sa / 64, mb = sb / 64, va = aa / 64 - ma * ma, vb = bb / 64 - mb * mb, both = ab / 64 - ma * mb;
      found.push(((2 * ma * mb + 6.5) * (2 * both + 58.5)) / ((ma * ma + mb * mb + 6.5) * (va + vb + 58.5)));
    }
  }
  found.sort((p, q) => p - q);
  return [found.reduce((sum, one) => sum + one, 0) / found.length, found[Math.floor(found.length / 20)]];
}

const file = process.argv[2];
if (!file || !read[extname(file).toLowerCase()]) throw new Error("Which picture? A .jpg, .webp or .avif, as large and as little compressed as you have it");
const bytes = readFileSync(file);
const picture = await read[extname(file).toLowerCase()](bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
const { width, height } = picture;
const before = grey(picture);
mkdirSync("results", { recursive: true });
console.log(`${basename(file)}, ${width} x ${height}, ${Math.round(bytes.length / 1024)} KB`);

async function attempt(format, quality) {
  const made = format === "avif" ? await writeAvif(picture, { quality, speed: 6 }) : await writeWebp(picture, { quality, method: 4, use_sharp_yuv: 1 });
  const [mean, worst] = likeness(before, grey(await read[`.${format}`](made)), width, height);
  writeFileSync(`results/${basename(file, extname(file))}-${quality}.${format}`, new Uint8Array(made));
  console.log(`${format.padEnd(5)}${String(quality).padStart(3)}  ${String(Math.round(made.byteLength / 1024)).padStart(5)} KB   ${mean.toFixed(4)}   worst ${worst.toFixed(4)}`);
}
for (const quality of [70, 80, 88]) await attempt("webp", quality);
for (const quality of [45, 55, 65, 75]) await attempt("avif", quality);
