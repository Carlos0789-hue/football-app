// Prints small copies of the pictures into the log, so they can be looked at where downloads aren't possible.
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
const sharp = createRequire(import.meta.url)("sharp");
for (const f of readdirSync("shots").filter((n) => n.endsWith(".png"))) {
  const data = (await sharp(`shots/${f}`).resize({ width: 540 }).jpeg({ quality: 72 }).toBuffer()).toString("base64");
  for (let i = 0; i < data.length; i += 4000) console.log(`PIC ${f} ${data.slice(i, i + 4000)}`);
}
