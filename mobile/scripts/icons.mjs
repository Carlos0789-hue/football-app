// Draws every icon and splash picture from one F. Run: node scripts/icons.mjs
// To use the final logo, replace the path below (24 x 24 grid) and run it again.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const F = "M7.9 7.6C8.9 5.3 9.7 4 12 4H22.6L21.2 6.1Q20.7 7 19.8 7H11.4L10.9 7.5ZM3.2 16.5L6.3 10.7Q7.2 8.9 9.1 8.9H18.5L17 10.7Q15.9 11.8 14.7 11.8H9.3L7.2 15.1Q6.2 16.4 3.2 16.5Z";
// The F's middle is at (12.9, 10.25) and it is 19.4 wide. `width` is its share of the picture.
const mark = (width) => {
  const s = (width * 100) / 19.4;
  return `<path transform="translate(${50 - 12.9 * s} ${50 - 10.25 * s}) scale(${s})" d="${F}" fill="url(#m)" fill-rule="evenodd"/>`;
};
const defs = `<defs><linearGradient id="m" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#d3dcee"/></linearGradient>
<linearGradient id="b" x2=".7" y2="1"><stop stop-color="#1a5fe8"/><stop offset=".5" stop-color="#0b2f86"/><stop offset="1" stop-color="#050c1c"/></linearGradient></defs>`;
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${defs}${body}</svg>`;
const square = (w) => svg(`<rect width="100" height="100" fill="url(#b)"/>${mark(w)}`);
const round = svg(`<circle cx="50" cy="50" r="48" fill="url(#b)"/>${mark(0.6)}`);
const soft = svg(`<rect x="4" y="4" width="92" height="92" rx="20" fill="url(#b)"/>${mark(0.62)}`);
const front = svg(mark(0.4)); // Android cuts the outer third away.
const back = svg(`<rect width="100" height="100" fill="url(#b)"/>`);
const splash = svg(`<rect width="100" height="100" fill="#050c1c"/>${mark(0.12)}`);

const res = "android/app/src/main/res", ios = "ios/App/App/Assets.xcassets", web = "../public/icons", store = "store/pictures";
const files = [
  [square(0.66), 1024, `${ios}/AppIcon.appiconset/AppIcon-512@2x.png`],
  ...["", "-1", "-2"].map((n) => [splash, 2732, `${ios}/Splash.imageset/splash-2732x2732${n}.png`]),
  ...Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 }).flatMap(([d, k]) => [
    [soft, 48 * k, `${res}/mipmap-${d}/ic_launcher.png`],
    [round, 48 * k, `${res}/mipmap-${d}/ic_launcher_round.png`],
    [front, 108 * k, `${res}/mipmap-${d}/ic_launcher_foreground.png`],
    [back, 108 * k, `${res}/mipmap-${d}/ic_launcher_background.png`],
  ]),
  [square(0.66), 192, `${web}/icon-192.png`],
  [square(0.66), 512, `${web}/icon-512.png`],
  [square(0.5), 512, `${web}/icon-maskable-512.png`],
  [square(0.66), 512, `${store}/google-play-icon.png`],
];
process.chdir(new URL("..", import.meta.url).pathname);
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [art, size, path] of files) {
  mkdirSync(path.slice(0, path.lastIndexOf("/")), { recursive: true });
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px}</style>${art}`);
  // Store icons must not have a see-through layer; the others need one.
  await page.screenshot({ path, omitBackground: true });
}
await browser.close();
console.log(files.length, "pictures drawn");
