import { createRequire } from "module";
import fs from "fs";
import path from "path";

const require = createRequire(import.meta.url);
const sharp = require(
  require.resolve("sharp", {
    paths: ["d:/saas-whatsapp/node_modules/.pnpm/node_modules"],
  }),
);

const SRC = "d:/saas-whatsapp/logo-ws.webp";
const OUT = "d:/saas-whatsapp/apps/web/public/images/whatsapp";
fs.mkdirSync(OUT, { recursive: true });

// Keep aspect: trim → pad to square with transparent bg → never stretch content
const { data: trimmedBuf, info: tInfo } = await sharp(SRC)
  .ensureAlpha()
  .trim({ threshold: 5 })
  .toBuffer({ resolveWithObject: true });

const side = Math.max(tInfo.width, tInfo.height);
const squareBuf = await sharp(trimmedBuf)
  .resize({
    width: side,
    height: side,
    fit: "contain",
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  })
  .png()
  .toBuffer();

console.log("source trimmed", tInfo.width, tInfo.height, "→ square", side);

const sizes = [32, 64, 128, 256];
for (const s of sizes) {
  const png = await sharp(squareBuf)
    .resize(s, s, { fit: "fill", kernel: sharp.kernel.lanczos3 })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(path.join(OUT, `icon-${s}.png`));
  console.log("png", s, png.size);

  if (s <= 128) {
    const webp = await sharp(squareBuf)
      .resize(s, s, { fit: "fill", kernel: sharp.kernel.lanczos3 })
      .webp({ quality: 90, alphaQuality: 100, effort: 6 })
      .toFile(path.join(OUT, `icon-${s}.webp`));
    console.log("webp", s, webp.size);
  }
}

const rootPng = await sharp(squareBuf)
  .resize(256, 256, { fit: "fill", kernel: sharp.kernel.lanczos3 })
  .png({ compressionLevel: 9 })
  .toFile("d:/saas-whatsapp/iconws.png");
const rootWebp = await sharp(squareBuf)
  .resize(256, 256, { fit: "fill", kernel: sharp.kernel.lanczos3 })
  .webp({ quality: 90, alphaQuality: 100 })
  .toFile("d:/saas-whatsapp/iconws.webp");
console.log("root iconws.png", rootPng.size, "iconws.webp", rootWebp.size);

for (const s of sizes) {
  const m = await sharp(path.join(OUT, `icon-${s}.png`)).metadata();
  console.log("verify", s, `${m.width}x${m.height}`, "alpha", m.hasAlpha);
}
