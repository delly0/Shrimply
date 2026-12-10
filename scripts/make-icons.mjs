// Draws the app icons from the mascot SVG. Usage: node scripts/make-icons.mjs /path/to/shrimp.svg
import sharp from "sharp";
import { readFileSync, mkdirSync } from "node:fs";

const mascot = readFileSync(process.argv[2], "utf8");
const inner = mascot.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
const BG = "#e9e6d7";

// `scale` is how much of the square the shrimp may fill; maskable icons keep to the safe middle.
const icon = (scale, rounded) => {
  const w = 1000 * scale;
  const h = w * (60 / 96);
  const x = (1000 - w) / 2;
  const y = (1000 - h) / 2;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
      <rect width="1000" height="1000" ${rounded ? 'rx="220"' : ""} fill="${BG}"/>
      <circle cx="500" cy="500" r="${380 * (scale / 0.7)}" fill="#b7c9b1" fill-opacity="0.55"/>
      <svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 96 60">${inner}</svg>
    </svg>`,
  );
};

mkdirSync("public/icons", { recursive: true });
const out = [
  ["icon-192.png", 192, 0.7, true],
  ["icon-512.png", 512, 0.7, true],
  ["maskable-512.png", 512, 0.52, false],
  ["apple-touch-icon.png", 180, 0.62, false],
];
for (const [name, size, scale, rounded] of out)
  await sharp(icon(scale, rounded)).resize(size, size).png().toFile(`public/icons/${name}`);
