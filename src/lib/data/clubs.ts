import type { Club } from "./competitions";

/**
 * Sample club list for building and testing, until the live data feed
 * (Sportmonks) supplies the real 2026/27 line-ups of each league.
 * Clubs show by name, a 3-letter code and a plain shirt in club colours;
 * no crests or real kit designs (licensing).
 *
 * rating: 0 (weakest) .. 1 (strongest) inside its league.
 */
type Row = [id: string, name: string, code: string, primary: string, secondary: string, rating: number, rivals?: string[]];

const LALIGA: Row[] = [
  ["real-madrid", "Real Madrid", "RMA", "#f4f4f2", "#1f2a6b", 0.97, ["barcelona", "atletico"]],
  ["barcelona", "Barcelona", "BAR", "#a50044", "#004d98", 0.95, ["real-madrid", "espanyol"]],
  ["atletico", "Atlético Madrid", "ATM", "#cb3524", "#f4f4f2", 0.85, ["real-madrid"]],
  ["athletic", "Athletic Club", "ATH", "#ee2523", "#f4f4f2", 0.7, ["real-sociedad"]],
  ["villarreal", "Villarreal", "VIL", "#ffe667", "#005187", 0.7],
  ["real-sociedad", "Real Sociedad", "RSO", "#0067b1", "#f4f4f2", 0.62, ["athletic"]],
  ["betis", "Real Betis", "BET", "#00954c", "#f4f4f2", 0.62, ["sevilla"]],
  ["sevilla", "Sevilla", "SEV", "#f4f4f2", "#d4021d", 0.52, ["betis"]],
  ["girona", "Girona", "GIR", "#cd2534", "#f4f4f2", 0.5],
  ["valencia", "Valencia", "VAL", "#f4f4f2", "#1a1a1a", 0.48],
  ["celta", "Celta Vigo", "CEL", "#8ac3ee", "#f4f4f2", 0.48],
  ["osasuna", "Osasuna", "OSA", "#d91a21", "#0a346f", 0.42],
  ["mallorca", "Mallorca", "MLL", "#e20613", "#1a1a1a", 0.4],
  ["rayo", "Rayo Vallecano", "RAY", "#f4f4f2", "#e53027", 0.4],
  ["getafe", "Getafe", "GET", "#005999", "#f4f4f2", 0.36],
  ["espanyol", "Espanyol", "ESP", "#007fc8", "#f4f4f2", 0.34, ["barcelona"]],
  ["alaves", "Alavés", "ALA", "#0761af", "#f4f4f2", 0.32],
  ["levante", "Levante", "LEV", "#b4053f", "#005ca9", 0.25],
  ["elche", "Elche", "ELC", "#f4f4f2", "#05642c", 0.24],
  ["oviedo", "Real Oviedo", "OVI", "#0033a0", "#f4f4f2", 0.2],
];

const EPL: Row[] = [
  ["liverpool", "Liverpool", "LIV", "#c8102e", "#f4f4f2", 0.95, ["everton", "man-utd"]],
  ["arsenal", "Arsenal", "ARS", "#ef0107", "#f4f4f2", 0.95, ["tottenham", "chelsea"]],
  ["man-city", "Manchester City", "MCI", "#6cabdd", "#f4f4f2", 0.93, ["man-utd"]],
  ["chelsea", "Chelsea", "CHE", "#034694", "#f4f4f2", 0.85, ["arsenal", "tottenham"]],
  ["newcastle", "Newcastle United", "NEW", "#1a1a1a", "#f4f4f2", 0.78],
  ["aston-villa", "Aston Villa", "AVL", "#670e36", "#95bfe5", 0.74],
  ["man-utd", "Manchester United", "MUN", "#da291c", "#f4f4f2", 0.72, ["man-city", "liverpool"]],
  ["tottenham", "Tottenham Hotspur", "TOT", "#f4f4f2", "#132257", 0.7, ["arsenal", "chelsea"]],
  ["brighton", "Brighton", "BHA", "#0057b8", "#f4f4f2", 0.62],
  ["forest", "Nottingham Forest", "NFO", "#dd0000", "#f4f4f2", 0.58],
  ["bournemouth", "Bournemouth", "BOU", "#da291c", "#1a1a1a", 0.56],
  ["brentford", "Brentford", "BRE", "#e30613", "#f4f4f2", 0.52],
  ["crystal-palace", "Crystal Palace", "CRY", "#1b458f", "#c4122e", 0.52],
  ["fulham", "Fulham", "FUL", "#f4f4f2", "#1a1a1a", 0.48],
  ["everton", "Everton", "EVE", "#003399", "#f4f4f2", 0.42, ["liverpool"]],
  ["west-ham", "West Ham United", "WHU", "#7a263a", "#1bb1e7", 0.42],
  ["wolves", "Wolverhampton", "WOL", "#fdb913", "#1a1a1a", 0.36],
  ["leeds", "Leeds United", "LEE", "#f4f4f2", "#1d428a", 0.32],
  ["sunderland", "Sunderland", "SUN", "#eb172b", "#f4f4f2", 0.28],
  ["burnley", "Burnley", "BUR", "#6c1d45", "#99d6ea", 0.22],
];

const BUNDESLIGA: Row[] = [
  ["bayern", "Bayern Munich", "FCB", "#dc052d", "#f4f4f2", 0.98, ["dortmund"]],
  ["leverkusen", "Bayer Leverkusen", "B04", "#e32221", "#1a1a1a", 0.82],
  ["dortmund", "Borussia Dortmund", "BVB", "#fde100", "#1a1a1a", 0.82, ["bayern"]],
  ["leipzig", "RB Leipzig", "RBL", "#f4f4f2", "#dd0741", 0.74],
  ["frankfurt", "Eintracht Frankfurt", "SGE", "#1a1a1a", "#e1000f", 0.66],
  ["stuttgart", "VfB Stuttgart", "VFB", "#f4f4f2", "#e32219", 0.64],
  ["freiburg", "SC Freiburg", "SCF", "#1a1a1a", "#e2001a", 0.56],
  ["mainz", "Mainz 05", "M05", "#ed1c24", "#f4f4f2", 0.5],
  ["wolfsburg", "VfL Wolfsburg", "WOB", "#65b32e", "#f4f4f2", 0.48],
  ["gladbach", "Borussia Mönchengladbach", "BMG", "#f4f4f2", "#1a1a1a", 0.46, ["koln"]],
  ["union", "Union Berlin", "FCU", "#eb1923", "#f4f4f2", 0.44],
  ["hoffenheim", "Hoffenheim", "TSG", "#1961b5", "#f4f4f2", 0.44],
  ["werder", "Werder Bremen", "SVW", "#1d9053", "#f4f4f2", 0.42, ["hamburg"]],
  ["augsburg", "FC Augsburg", "FCA", "#f4f4f2", "#ba3733", 0.36],
  ["koln", "1. FC Köln", "KOE", "#f4f4f2", "#ed1c24", 0.34, ["gladbach"]],
  ["hamburg", "Hamburger SV", "HSV", "#f4f4f2", "#0a3f86", 0.34, ["werder"]],
  ["heidenheim", "Heidenheim", "FCH", "#e30613", "#003b79", 0.26],
  ["st-pauli", "St. Pauli", "STP", "#5f3b2b", "#f4f4f2", 0.24],
];

const SERIEA: Row[] = [
  ["inter", "Inter", "INT", "#0068a8", "#1a1a1a", 0.94, ["milan", "juventus"]],
  ["napoli", "Napoli", "NAP", "#12a0d7", "#f4f4f2", 0.88],
  ["juventus", "Juventus", "JUV", "#f4f4f2", "#1a1a1a", 0.84, ["inter", "torino"]],
  ["milan", "AC Milan", "MIL", "#fb090b", "#1a1a1a", 0.82, ["inter"]],
  ["atalanta", "Atalanta", "ATA", "#1e71b8", "#1a1a1a", 0.8],
  ["roma", "Roma", "ROM", "#8e1f2f", "#f0bc42", 0.74, ["lazio"]],
  ["como", "Como", "COM", "#0b2f6b", "#f4f4f2", 0.66],
  ["lazio", "Lazio", "LAZ", "#87d8f7", "#f4f4f2", 0.64, ["roma"]],
  ["bologna", "Bologna", "BOL", "#a21c26", "#1a2f48", 0.62],
  ["fiorentina", "Fiorentina", "FIO", "#482e92", "#f4f4f2", 0.58],
  ["torino", "Torino", "TOR", "#8a1e03", "#f4f4f2", 0.46, ["juventus"]],
  ["udinese", "Udinese", "UDI", "#f4f4f2", "#1a1a1a", 0.42],
  ["genoa", "Genoa", "GEN", "#a51d2d", "#002d62", 0.38],
  ["sassuolo", "Sassuolo", "SAS", "#00a752", "#1a1a1a", 0.36],
  ["cagliari", "Cagliari", "CAG", "#a2102f", "#002350", 0.34],
  ["lecce", "Lecce", "LEC", "#ffd700", "#d71920", 0.3],
  ["parma", "Parma", "PAR", "#ffd200", "#1f3d7a", 0.3],
  ["cremonese", "Cremonese", "CRE", "#d9202d", "#8a8d8f", 0.26],
  ["verona", "Hellas Verona", "VER", "#00306b", "#ffd700", 0.26],
  ["pisa", "Pisa", "PIS", "#1a1a1a", "#0057a8", 0.22],
];

const LIGUE1: Row[] = [
  ["psg", "Paris Saint-Germain", "PSG", "#004170", "#da291c", 0.98, ["marseille"]],
  ["marseille", "Marseille", "OM", "#f4f4f2", "#2faee0", 0.78, ["psg", "lyon"]],
  ["monaco", "Monaco", "ASM", "#e51b22", "#f4f4f2", 0.74],
  ["lille", "Lille", "LIL", "#e01e13", "#20325f", 0.7],
  ["lyon", "Lyon", "OL", "#f4f4f2", "#14387f", 0.68, ["marseille", "saint-etienne"]],
  ["nice", "Nice", "NIC", "#c8102e", "#1a1a1a", 0.6],
  ["lens", "Lens", "RCL", "#fff200", "#ed1c24", 0.6],
  ["rennes", "Rennes", "REN", "#e13327", "#1a1a1a", 0.56],
  ["strasbourg", "Strasbourg", "RCS", "#009fe3", "#f4f4f2", 0.54],
  ["toulouse", "Toulouse", "TFC", "#5a2d82", "#f4f4f2", 0.46],
  ["brest", "Brest", "SB29", "#e30613", "#f4f4f2", 0.44],
  ["nantes", "Nantes", "FCN", "#fcd405", "#00a650", 0.38],
  ["auxerre", "Auxerre", "AJA", "#f4f4f2", "#004b93", 0.34],
  ["angers", "Angers", "SCO", "#1a1a1a", "#f4f4f2", 0.3],
  ["le-havre", "Le Havre", "HAC", "#7ab3e0", "#0d2c54", 0.3],
  ["lorient", "Lorient", "FCL", "#f58025", "#1a1a1a", 0.28],
  ["paris-fc", "Paris FC", "PFC", "#1a2a4f", "#f4f4f2", 0.3],
  ["saint-etienne", "Saint-Étienne", "ASSE", "#009639", "#f4f4f2", 0.26, ["lyon"]],
];

function toClubs(rows: Row[]): Club[] {
  return rows.map(([id, name, code, primary, secondary, rating, rivals]) => ({
    id,
    name,
    // Codes are 3 letters on screen; trim the few longer ones.
    code: code.slice(0, 3),
    colors: [primary, secondary],
    attack: Number((0.74 + 0.82 * rating).toFixed(3)),
    defence: Number((1.3 - 0.66 * rating).toFixed(3)),
    rivals,
  }));
}

export const LEAGUE_CLUBS: Record<string, Club[]> = {
  laliga: toClubs(LALIGA),
  epl: toClubs(EPL),
  bundesliga: toClubs(BUNDESLIGA),
  seriea: toClubs(SERIEA),
  ligue1: toClubs(LIGUE1),
};

export const CLUBS: Record<string, Club> = Object.fromEntries(
  Object.values(LEAGUE_CLUBS)
    .flat()
    .map((c) => [c.id, c]),
);
