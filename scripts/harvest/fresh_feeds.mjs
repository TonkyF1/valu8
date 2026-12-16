// The Gumtree "newest ads" feeds the fresh collector cycles through. Only robots.txt-friendly URLs:
// /cars-vans-motorbikes/{cars|vans}/<make>[/<model>][/uk/<town>]?seller_type=<x>  (page 1 only, a single query param).
import { GT_MODELS, GT_MODELS_EXTRA, GT_VANS } from "./collect.mjs";

export const HOST = "https://www.gumtree.com";
const slug = (s) => s.replace(/ /g, "-");
export const DEFAULT_TOWNS = "london,manchester,birmingham,leeds,glasgow,liverpool,bristol,sheffield,edinburgh,cardiff,leicester,nottingham,newcastle,belfast,southampton,coventry,bradford,hull,plymouth,norwich".split(",");

// Targeted feeds for rare / performance / JDM-import models so like-for-like variant comps build up (unknown slugs 404 and park).
export const GT_RARE = [
  ["honda", ["integra", "s2000", "nsx", "prelude", "civic type r"]], ["nissan", ["skyline", "gt-r", "350z", "370z", "200sx", "silvia"]],
  ["toyota", ["supra", "mr2", "celica", "gt86", "gr86", "gr yaris"]], ["mazda", ["rx-7", "rx-8"]], ["mitsubishi", ["lancer", "lancer evolution"]],
  ["subaru", ["wrx sti", "brz", "impreza"]], ["audi", ["rs3", "rs4", "rs5", "rs6", "s3", "r8"]], ["bmw", ["m2", "m3", "m4", "m5", "z4"]],
  ["mercedes-benz", ["amg gt", "sl class", "slk class"]], ["porsche", ["cayman", "boxster", "911"]], ["lotus", ["elise", "exige", "evora"]],
  ["ford", ["focus rs", "fiesta st", "focus st"]], ["volkswagen", ["golf r", "golf gti"]], ["renault", ["megane rs", "clio rs"]],
  ["hyundai", ["i30 n", "i20 n"]], ["alfa romeo", ["giulia", "4c"]], ["vauxhall", ["astra vxr", "corsa vxr"]],
];

export function buildFeeds({ towns = DEFAULT_TOWNS, townFeeds = true } = {}) {
  const models = [...new Map([...GT_MODELS, ...GT_MODELS_EXTRA].flatMap(([mk, ms]) => ms.map((m) => [`${mk}|${m}`, [mk, m]]))).values()];
  const makes = [...new Set([...GT_MODELS, ...GT_MODELS_EXTRA].map(([mk]) => mk))];
  const feeds = [];
  const add = (tier, cat, mk, m, s, town) => feeds.push({
    key: [cat, mk, m || "*", s, town || "uk"].join("|"), tier,
    url: `${HOST}/cars-vans-motorbikes/${cat}/${slug(mk)}${m ? "/" + slug(m) : ""}${town ? "/uk/" + town : ""}?seller_type=${s}`,
  });
  for (const s of ["private", "trade"]) {
    for (const mk of makes) add("A", "cars", mk, "", s);
    for (const [mk, m] of models) add("A", "cars", mk, m, s);
    for (const [mk, ms] of GT_VANS) for (const m of ms) add("A", "vans", mk, m, s);
  }
  const known = new Set(feeds.map((f) => f.key));
  for (const s of ["private", "trade"]) for (const [mk, ms] of GT_RARE) for (const m of ms) {
    const k = ["cars", mk, m, s, "uk"].join("|");
    if (!known.has(k)) add("A", "cars", mk, m, s);
  }
  if (townFeeds) for (const mk of makes) for (const t of towns) add("B", "cars", mk, "", "private", t);
  return feeds;
}
