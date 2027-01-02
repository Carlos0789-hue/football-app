import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import type { CardFace } from "@/components/card/PlayerCard";
import { LOGO_PATHS } from "@/components/card/logos";
import { RANKS } from "@/lib/card/ranks";
import { jerseyOf } from "@/lib/card/shop";
import { CARD_DESIGNS } from "@/lib/gems/catalog";
import type { Inviter } from "./server";

/** The app's pictures are WebP, which the image renderer can't read. */
async function picture(path: string, width: number): Promise<string> {
  const png = await sharp(await readFile(join(process.cwd(), "public", path))).resize({ width }).png().toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

/** The front of a card, with the same measures as components/card/CardFrame. */
async function Card({ face, effect, width, tilt }: { face: CardFace; effect: string | null; width: number; tilt: number }) {
  const rank = RANKS[face.rank];
  const { art, light } = (effect && CARD_DESIGNS[effect]) || rank;
  const wreath = art === rank.art && rank.wreath;
  const w = (n: number) => (width * n) / 100;
  const jersey = jerseyOf(face.jersey);
  const shirt = w(wreath ? 60 : 71);
  const name = face.shirtName.toUpperCase();
  const [frame, cloth] = await Promise.all([picture(`cards/${art}.webp`, Math.round(width)), picture(`jerseys/${jersey.id}.webp`, Math.round(shirt))]);
  const centred = { position: "absolute", left: 0, width: "100%", display: "flex", justifyContent: "center", lineHeight: 1 } as const;
  return (
    <div style={{ position: "relative", display: "flex", width, height: (width * 4) / 3, transform: `rotate(${tilt}deg)`, color: "#fff" }}>
      {/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text -- drawn into a picture, not a page */}
      <img src={frame} width={width} height={(width * 4) / 3} style={{ position: "absolute", top: 0, left: 0 }} />
      <div style={{ position: "absolute", display: "flex", left: (width - shirt) / 2, top: w(wreath ? 28.8 : 27.2), width: shirt, height: (shirt * 845) / 800, color: jersey.ink }}>
        <img src={cloth} width={shirt} height={(shirt * 845) / 800} style={{ position: "absolute", top: 0, left: 0 }} />
        {/* eslint-enable @next/next/no-img-element, jsx-a11y/alt-text */}
        <div style={{ ...centred, top: shirt * 0.19, fontSize: shirt * Math.min(0.095, 0.95 / Math.max(1, name.length)) }}>{name}</div>
        <div style={{ ...centred, top: shirt * 0.29, fontSize: shirt * 0.37 }}>{face.shirtNumber}</div>
      </div>
      <svg viewBox="0 0 24 24" width={w(15.8)} height={w(15.8)} style={{ position: "absolute", left: w(13.7), top: w(19.1) }}>
        <path d={LOGO_PATHS[face.logo] ?? LOGO_PATHS.futero} fill="#fff" fillRule="evenodd" />
      </svg>
      <div style={{ position: "absolute", display: "flex", right: w(15), top: w(19), fontSize: w(16), lineHeight: 1 }}>{face.number}</div>
      <div style={{ ...centred, top: w(wreath ? 113 : 106.5), fontSize: w(wreath ? 6 : 7.5), letterSpacing: w(0.5), textShadow: `0 0 ${w(3)}px #000, 0 0 ${w(1)}px ${light}` }}>{rank.name.toUpperCase()}</div>
    </div>
  );
}

/** Rough width of a line in letters; W and M take far more room than the rest. */
const widthOf = (line: string) => [...line].reduce((n, c) => n + (c === "W" || c === "M" ? 1.5 : 1), 0);

export const LINK_SIZE = { width: 1200, height: 630 };
/** Portrait, the shape that fills most of a chat or a story. */
export const STORY_SIZE = { width: 1080, height: 1350 };

/** The inviter's card against an open place, as a JPEG small enough for every chat app to show. */
export async function invitePicture({ username, face, effect }: Inviter, size: typeof LINK_SIZE): Promise<Response> {
  const story = size.height > size.width;
  const card = story ? 480 : 330;
  const [font, stadium, mine, yours] = await Promise.all([
    readFile(join(process.cwd(), "src/assets/Barlow-ExtraBoldItalic.ttf")),
    picture("home/blue-hero.webp", 1200),
    Card({ face, effect, width: card, tilt: -5 }),
    Card({ face: { rank: 0, number: RANKS[0].number, shirtName: "You", shirtNumber: 10, jersey: "white", logo: "futero" }, effect: null, width: card, tilt: 5 }),
  ]);
  const who = (username ?? "Your friend").toUpperCase();
  const lines = story ? [who, "WANTS TO BEAT YOU"] : [`${who} WANTS TO BEAT YOU`];
  const big = Math.min(story ? 104 : 68, (story ? 1_800 : 2_050) / Math.max(...lines.map(widthOf)));
  const logo = (width: number) => (
    <div style={{ display: "flex", alignItems: "center", gap: width * 0.2, fontSize: width * 0.65, letterSpacing: 2 }}>
      <svg viewBox="3 3.8 19.8 12.9" width={width} height={width * 0.65}><path d={LOGO_PATHS.futero} fill="#fff" fillRule="evenodd" /></svg>
      FUTERO
    </div>
  );
  const drawn = new ImageResponse(
    (
      <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", width: "100%", height: "100%", padding: story ? "64px 50px 60px" : "26px 40px 28px", background: "#050c1c", color: "#fff", fontFamily: "Barlow", fontStyle: "italic" }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- drawn into a picture, not a page */}
        <img src={stadium} width={story ? 1620 : 1200} height={story ? 1043 : 773} style={{ position: "absolute", top: story ? 60 : -60, left: story ? -270 : 0 }} />
        <div style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%", display: "flex", backgroundImage: story ? "linear-gradient(#050c1c 5%, #050c1c00 22%, #050c1c00 55%, #050c1c 80%)" : "linear-gradient(#050c1c00 45%, #050c1c 88%)" }} />
        {story && logo(92)}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          {mine}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", margin: story ? "0 -8px" : "0 14px" }}>
            {!story && logo(54)}
            <div style={{ display: "flex", fontSize: story ? 84 : 96, marginTop: story ? 0 : 54, marginBottom: story ? 0 : 88, textShadow: "0 4px 20px #000" }}>VS</div>
          </div>
          {yours}
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          {lines.map((l) => (
            <div key={l} style={{ display: "flex", fontSize: big, lineHeight: 1.02 }}>{l}</div>
          ))}
          <div style={{ display: "flex", marginTop: story ? 18 : 8, fontSize: story ? 36 : 28, color: "#b4c0d8" }}>Football bets for coins. No real money. 18+</div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Barlow", data: font, weight: 800, style: "italic" }] },
  );
  const jpeg = await sharp(Buffer.from(await drawn.arrayBuffer())).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  // An hour, because the card changes with the player's rank and jersey.
  return new Response(new Uint8Array(jpeg), { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=300, s-maxage=3600" } });
}
