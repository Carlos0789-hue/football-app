import { CLUBS, LEAGUE_CLUBS } from "../data/clubs";
import { rng } from "../data/simulate";
import { coinPrice } from "./config";

/**
 * Footballers for team mode. These are made-up people with made-up values, used
 * until three things are in place: the data feed (squads, positions), a licensed
 * source of market values, and legal clearance for real player names.
 *
 * To switch, build the same Footballer list from the feed in allFootballers().
 * Nothing else in team mode knows where the list comes from.
 */
export type Position = "GK" | "DEF" | "MID" | "FWD";
export const POSITIONS: Position[] = ["GK", "DEF", "MID", "FWD"];

export interface Footballer {
  id: string;
  name: string;
  /** Short name for the pitch. */
  shortName: string;
  shirtNumber: number;
  position: Position;
  clubId: string;
  leagueId: string;
  /** ISO country code. */
  nation: string;
  age: number;
  /** 1–100. */
  rating: number;
  /** Market value in euros. Never shown; the coin price comes from it. */
  marketValue: number;
  price: number;
}

export type Tier = "bronze" | "silver" | "gold";
export function tierOf(rating: number): Tier {
  return rating >= 80 ? "gold" : rating >= 70 ? "silver" : "bronze";
}

interface Names {
  first: string[];
  /** Surnames are put together from these, so they don't belong to real footballers. */
  a: string[];
  b: string[];
}
const w = (s: string) => s.split(" ");

const SPANISH: Pick<Names, "a" | "b"> = {
  a: w("Albo Bera Cordu Dalma Erri Fonta Garma Ilda Larra Navi Orda Pera Quinta Robla Salce Torri Urda Valca Zaba"),
  b: w("vedo ñares cejo lanes drosa guera mendi bejo ndiz rreta"),
};
const NAMES: Record<string, Names> = {
  ES: { first: w("Adrián Aitor Bruno Dani Eloy Gorka Hugo Iker Izan Joel Lucas Marcos Nico Óscar Pau Rubén Saúl Unai Víctor Yeray"), ...SPANISH },
  AR: { first: w("Agustín Bautista Ciro Emiliano Facundo Gastón Ignacio Lautaro Matías Nahuel Ramiro Santino Tobías Valentín"), ...SPANISH },
  GB: {
    first: w("Alfie Ben Callum Declan Ellis Finley George Harvey Isaac Jude Kieran Lewis Mason Nathan Ollie Reece Sam Theo Toby Will"),
    a: w("Brack Cald Dun Elder Fen Hather Kel Lang Marl Nether Oak Pem Rad Thorn Wex Yar"),
    b: w("by combe den leigh mere ridge stock wick worth"),
  },
  DE: {
    first: w("Anton Ben Emil Fabian Felix Hannes Jannik Jonas Kilian Lennart Linus Luca Maxi Moritz Niklas Paul Tim Tom Yannick"),
    a: w("Alten Brams Dorn Eichen Falken Grün Hagen Kessel Linden Morgen Nieder Rauen Tannen Walden Winter"),
    b: w("bach berger brandt feld hofer kamp rath thal"),
  },
  IT: {
    first: w("Alessio Andrea Cristian Davide Edoardo Elia Filippo Gabriele Giacomo Jacopo Lorenzo Luca Mattia Nicolò Pietro Riccardo Samuele Tommaso"),
    a: w("Bara Cala Dolfi Ferra Grava Landi Novi Orsa Pella Rosta Salva Tere Vigna Zuca"),
    b: w("ghini lotti nesi telli velli zzano dori mondi"),
  },
  FR: {
    first: w("Adrien Alexis Axel Baptiste Clément Enzo Gaël Hugo Jules Léo Loïc Mathis Maxence Noé Quentin Rayan Théo Yanis"),
    a: w("Beau Char Cour Dau Fleu Gran Lar Mar Per Quin Rou Sau Val Ver"),
    b: w("champ court gny lier nac reuil velle vigne"),
  },
  PT: {
    first: w("Afonso Diogo Duarte Gonçalo Guilherme Martim Miguel Nuno Rafael Renato Rodrigo Simão Tiago Tomás"),
    a: w("Abran Bel Cam Dour Far Gouv Lir Mour Nogu Quint Tav Val"),
    b: w("ães ado eiro elos osa inho"),
  },
  BR: {
    first: w("Caio Danilo Éder Gustavo Igor João Kauã Léo Luan Matheus Murilo Pedro Ryan Thiago Vitor Wesley"),
    a: w("Abran Bel Cam Dour Far Gouv Lir Mour Nogu Quint Tav Val"),
    b: w("ães ado eiro elos osa inho"),
  },
  NL: {
    first: w("Bram Daan Jesse Joep Jurre Lars Luuk Mees Milan Ruben Sem Stijn Teun Thijs"),
    a: w("Breuk Duin Haver Klooster Linde Molen Ooster Riet Stroom Water Zand"),
    b: w("hoven kate woud dorp berg huysen wijk"),
  },
  NO: {
    first: w("Anders Eirik Henrik Isak Jonas Kasper Lasse Magnus Mikkel Oskar Sander Sindre Tobias Viktor"),
    a: w("Ask Dal Fjell Grøn Hav Lund Sand Skog Vest"),
    b: w("vik stad sund holm gaard nes moen"),
  },
  SN: { first: w("Abdou Aliou Babacar Cheikh Demba Ibrahima Lamine Mamadou Ousmane Pape"), a: w("Ndoum Diagou Sarra Fayé Toumbé Guéya Samboula"), b: w("bé rou né kou ré né yane") },
  NG: { first: w("Chidi David Emeka Femi Ikenna Kelechi Samuel Tobi Tunde Uche"), a: w("Adeyo Okondu Ezen Baloru Chukwu Ogunye Nwaka"), b: w("kun ru kwu nde dera mira") },
  MA: { first: w("Achraf Amine Ayoub Bilal Hamza Ilias Nabil Sofiane Yassine Zakaria"), a: w("Benha Khaou Lamra Ouazzi Tahri Zerha Boukha"), b: w("dri ari bti rine oui ni riti") },
};

const HOME: Record<string, string> = { laliga: "ES", epl: "GB", bundesliga: "DE", seriea: "IT", ligue1: "FR" };
const ABROAD = Object.keys(NAMES);
const LEAGUE_LIFT: Record<string, number> = { epl: 2, laliga: 1, seriea: 0, bundesliga: 0, ligue1: -1 };
/** Twenty footballers per club: how many in each position, best first. */
const SHAPE: [Position, number][] = [
  ["GK", 2],
  ["DEF", 7],
  ["MID", 7],
  ["FWD", 4],
];
const STARTERS: Record<Position, number> = { GK: 1, DEF: 4, MID: 3, FWD: 3 };
const POSITION_VALUE: Record<Position, number> = { GK: 0.65, DEF: 0.85, MID: 1, FWD: 1.05 };

function twoFigures(n: number) {
  const unit = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return Math.round(n / unit) * unit;
}

/** Sample market value: about €4M at 70, €20M at 80, €100M at 90 and €200M for the very best. */
function sampleValue(rating: number, age: number, position: Position): number {
  const byAge = age <= 21 ? 1.25 : age <= 28 ? 1 : age <= 30 ? 0.8 : age <= 33 ? 0.5 : 0.3;
  return twoFigures(Math.min(200_000_000, 4_000_000 * Math.exp(0.163 * (rating - 70)) * byAge * POSITION_VALUE[position]));
}

function build(): Footballer[] {
  const out: Footballer[] = [];
  const taken = new Set<string>();
  for (const [leagueId, clubs] of Object.entries(LEAGUE_CLUBS)) {
    for (const club of clubs) {
      const r = rng(`squad:${club.id}`);
      const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)];
      // Recover the club's 0–1 strength from its attack value (see clubs.ts).
      const strength = (club.attack - 0.74) / 0.82;
      let n = 0;
      for (const [position, count] of SHAPE) {
        for (let i = 0; i < count; i++) {
          n++;
          const nation = r() < 0.5 ? HOME[leagueId] : pick(ABROAD);
          const names = NAMES[nation];
          let first: string;
          let last: string;
          do {
            first = pick(names.first);
            last = pick(names.a) + pick(names.b);
          } while (taken.has(`${first} ${last}`));
          taken.add(`${first} ${last}`);
          const depth = i < STARTERS[position] ? 3 - i * 1.2 : -4 - (i - STARTERS[position]) * 1.6;
          const spread = (r() + r() + r() - 1.5) * 8;
          const rating = Math.round(Math.max(48, Math.min(95, 64 + 20 * strength + LEAGUE_LIFT[leagueId] + depth + spread)));
          const age = 17 + Math.floor((r() + r()) * 9.5);
          const marketValue = sampleValue(rating, age, position);
          out.push({
            id: `${club.id}-${n}`,
            name: `${first} ${last}`,
            shortName: last,
            shirtNumber: n,
            position,
            clubId: club.id,
            leagueId,
            nation,
            age,
            rating,
            marketValue,
            price: coinPrice(marketValue),
          });
        }
      }
    }
  }
  return out;
}

let cache: { list: Footballer[]; byId: Map<string, Footballer>; byClub: Map<string, Footballer[]> } | null = null;
function data() {
  if (cache) return cache;
  const list = build();
  const byClub = new Map<string, Footballer[]>(Object.keys(CLUBS).map((id) => [id, []]));
  for (const p of list) byClub.get(p.clubId)!.push(p);
  cache = { list, byId: new Map(list.map((p) => [p.id, p])), byClub };
  return cache;
}

export const allFootballers = () => data().list;
export const footballerById = (id: string) => data().byId.get(id);
export const clubFootballers = (clubId: string) => data().byClub.get(clubId) ?? [];
