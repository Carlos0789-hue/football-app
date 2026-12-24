// Countries offered for the country leaderboards (blocked launch countries left out).
export const COUNTRIES = "AR AT AU BE BG BR CA CH CL CO CZ DE DK EE ES FI FR GB GR HR HU IE IN IS IT JP KR LT LU LV MA MT MX NG NL NO NZ PE PL PT RO RS SE SI SK TR UA US UY ZA".split(" ");

export interface CountryName {
  code: string;
  name: string;
}

/** The countries with English names, sorted by name. */
export function countryList(): CountryName[] {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  return COUNTRIES.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name));
}
