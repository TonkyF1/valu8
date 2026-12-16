// Exact-model renders for the homepage hero (public/cars/m/<id>.svg): one plain white, fully debadged studio render per
// model generation, same angle and framing as the body-type renders, shown in its original white finish.
// Matched on make + model + year; anything not listed (or outside a generation's years) keeps the body-type render.
// Iconic supercars and classics are deliberately not covered.

type Shape = "estate" | "open" | "coupe";
// shape: the body variant this render shows, if it is not the plain hatch/saloon/SUV. It only applies when the model name or the
// looked-up body style says so (sig overrides the default words), or always when the model only ever comes in that shape.
type Entry = { id: string; make: RegExp; model: RegExp; years: [number, number]; van?: boolean; coupe?: boolean; pickup?: boolean; shape?: Shape; always?: boolean; sig?: RegExp };

const NOW = 2100;
const FORD = /^ford\b/i, VW = /^(volkswagen|vw)\b/i, VAUX = /^(vauxhall|opel)\b/i, BMW = /^bmw\b/i, MB = /^mercedes/i;
const AUDI = /^audi\b/i, NISSAN = /^nissan\b/i, RENAULT = /^renault\b/i, TOYOTA = /^toyota\b/i, PEUGEOT = /^peugeot\b/i;
const CITROEN = /^citroen\b/i, KIA = /^kia\b/i, HYUNDAI = /^hyundai\b/i, SKODA = /^skoda\b/i, SEAT = /^seat\b/i;
const LR = /^land ?rover\b/i, MINI = /^(mini|bmw mini)\b/i, HONDA = /^honda\b/i;
const JAG = /^jaguar\b/i, VOLVO = /^volvo\b/i;

// Order matters: the first entry whose make, model and year all match wins.
export const MODEL_RENDERS: Entry[] = [
  { id: "fiesta-mk7", make: FORD, model: /^fiesta\b/i, years: [2008, 2017] },
  { id: "fiesta-mk8", make: FORD, model: /^fiesta\b/i, years: [2018, 2023] },
  { id: "focus-mk2", make: FORD, model: /^focus\b/i, years: [2005, 2010] },
  { id: "focus-mk3", make: FORD, model: /^focus\b/i, years: [2011, 2018] },
  { id: "focus-mk4", make: FORD, model: /^focus\b/i, years: [2019, NOW] },
  { id: "kuga-mk2", make: FORD, model: /^kuga\b/i, years: [2013, 2019] },
  { id: "puma-2", make: FORD, model: /^puma\b/i, years: [2020, NOW] },
  { id: "transit-custom", make: FORD, model: /^transit custom\b/i, years: [2013, 2023], van: true },
  { id: "transit-mk8", make: FORD, model: /^transit\b(?!.*\b(connect|courier|custom)\b)/i, years: [2014, NOW], van: true },
  { id: "golf-mk6", make: VW, model: /^golf\b(?!.*\b(plus|sv)\b)/i, years: [2009, 2012] },
  { id: "golf-mk7", make: VW, model: /^golf\b(?!.*\b(plus|sv)\b)/i, years: [2013, 2019] },
  { id: "golf-mk8", make: VW, model: /^golf\b(?!.*\b(plus|sv)\b)/i, years: [2020, NOW] },
  { id: "polo-mk5", make: VW, model: /^polo\b/i, years: [2009, 2017] },
  { id: "polo-mk6", make: VW, model: /^polo\b/i, years: [2018, NOW] },
  { id: "tiguan-mk2", make: VW, model: /^tiguan\b(?!.*allspace)/i, years: [2016, 2023] },
  { id: "up-1", make: VW, model: /^up\b/i, years: [2012, 2023] },
  { id: "corsa-d", make: VAUX, model: /^corsa\b/i, years: [2006, 2014] },
  { id: "corsa-e", make: VAUX, model: /^corsa\b/i, years: [2015, 2019] },
  { id: "corsa-f", make: VAUX, model: /^corsa\b/i, years: [2020, NOW] },
  { id: "astra-k", make: VAUX, model: /^astra\b/i, years: [2016, 2021] },
  { id: "mokka-1", make: VAUX, model: /^mokka\b(?![- ]?e\b)/i, years: [2012, 2020] },
  { id: "clio-3", make: RENAULT, model: /^clio\b/i, years: [2006, 2012] },
  { id: "clio-4", make: RENAULT, model: /^clio\b/i, years: [2013, 2019] },
  { id: "clio-5", make: RENAULT, model: /^clio\b/i, years: [2020, NOW] },
  { id: "captur-mk1", make: RENAULT, model: /^captur\b/i, years: [2013, 2019] },
  { id: "qashqai-j11", make: NISSAN, model: /^qashqai\b(?!\s*\+\s*2)/i, years: [2014, 2021] },
  { id: "qashqai-j12", make: NISSAN, model: /^qashqai\b/i, years: [2022, NOW] },
  { id: "juke-f15", make: NISSAN, model: /^juke\b(?!.*nismo)/i, years: [2010, 2019] },
  { id: "juke-f16", make: NISSAN, model: /^juke\b/i, years: [2020, NOW] },
  { id: "micra-k13", make: NISSAN, model: /^micra\b/i, years: [2011, 2017] },
  { id: "3series-f30", make: BMW, model: /^(3 series|3\d{2}[a-z]*)\b(?!.*(touring|gran|gt|convertible|coupe))/i, years: [2012, 2018] },
  { id: "3series-g20", make: BMW, model: /^(3 series|3\d{2}[a-z]*)\b(?!.*(touring|gran|gt|convertible|coupe))/i, years: [2019, NOW] },
  { id: "1series-f20", make: BMW, model: /^(1 series|1\d{2}[a-z]*)\b(?!.*(convertible|coupe))/i, years: [2012, 2019] },
  { id: "1series-f40", make: BMW, model: /^(1 series|1\d{2}[a-z]*)\b/i, years: [2020, NOW] },
  { id: "x1-f48", make: BMW, model: /^x1\b/i, years: [2015, 2022] },
  { id: "x3-g01", make: BMW, model: /^x3\b(?!.*\bm\b(?! ?sport))/i, years: [2018, NOW] },
  { id: "a1-8x", make: AUDI, model: /^(a1|s1)\b/i, years: [2011, 2018] },
  { id: "a3-8v", make: AUDI, model: /^(a3|s3|rs ?3)\b(?!.*(saloon|cabrio|convertible))/i, years: [2013, 2020] },
  { id: "a4-b9", make: AUDI, model: /^(a4|s4|rs ?4)\b(?!.*(avant|allroad|cabrio|convertible))/i, years: [2016, NOW] },
  { id: "q3-mk1", make: AUDI, model: /^q3\b(?!.*sportback)/i, years: [2012, 2018] },
  { id: "aclass-w176", make: MB, model: /^a[- ]?(class\b|\d{3}\b)/i, years: [2013, 2017] },
  { id: "aclass-w177", make: MB, model: /^a[- ]?(class\b|\d{3}\b)(?!.*saloon)/i, years: [2018, NOW] },
  { id: "cclass-w205", make: MB, model: /^c[- ]?(class\b|\d{3}\b)(?!.*(estate|coupe|cabrio|convertible))/i, years: [2014, 2021] },
  { id: "fiat500", make: /^fiat\b/i, model: /^500\b(?!\s*[lxc]\b)(?!.*(cabrio|convertible|abarth))/i, years: [2008, 2024] },
  { id: "yaris-xp130", make: TOYOTA, model: /^yaris\b(?!.*cross)/i, years: [2011, 2020] },
  { id: "aygo-mk2", make: TOYOTA, model: /^aygo\b(?!.*\bx\b)/i, years: [2014, 2022] },
  { id: "208-mk1", make: PEUGEOT, model: /^208\b/i, years: [2012, 2019] },
  { id: "2008-mk2", make: PEUGEOT, model: /^2008\b/i, years: [2020, NOW] },
  { id: "3008-mk2", make: PEUGEOT, model: /^3008\b/i, years: [2017, NOW] },
  { id: "c3-mk3", make: CITROEN, model: /^c3\b(?!.*(aircross|picasso))/i, years: [2017, NOW] },
  { id: "c1-2", make: CITROEN, model: /^c1\b/i, years: [2014, 2022] },
  { id: "sportage-ql", make: KIA, model: /^sportage\b/i, years: [2016, 2021] },
  { id: "picanto-3", make: KIA, model: /^picanto\b/i, years: [2017, NOW] },
  { id: "ceed-2", make: KIA, model: /^c'?ee'?d\b(?!.*(sw|estate|sportswagon|pro))/i, years: [2012, 2018] },
  { id: "tucson-3", make: HYUNDAI, model: /^tucson\b/i, years: [2015, 2020] },
  { id: "i10-2", make: HYUNDAI, model: /^i10\b/i, years: [2014, 2019] },
  { id: "i20-2", make: HYUNDAI, model: /^i20\b(?!.*(coupe|active))/i, years: [2015, 2020] },
  { id: "fabia-mk3", make: SKODA, model: /^fabia\b(?!.*estate)/i, years: [2015, 2021] },
  { id: "octavia-mk3", make: SKODA, model: /^octavia\b(?!.*estate)/i, years: [2013, 2020] },
  { id: "leon-mk3", make: SEAT, model: /^leon\b(?!.*(st\b|estate|sportstourer|x-?perience))/i, years: [2013, 2020] },
  { id: "ibiza-mk5", make: SEAT, model: /^ibiza\b/i, years: [2017, NOW] },
  { id: "evoque-mk1", make: LR, model: /^(range rover|r rover) evoque\b(?!.*convertible)/i, years: [2011, 2018] },
  { id: "rr-sport-l494", make: LR, model: /^(range rover|r rover) sport\b/i, years: [2013, 2022] },
  { id: "rangerover-l405", make: LR, model: /^(range rover|r rover)\b(?!.*\b(sport|evoque|velar)\b)/i, years: [2013, 2021] },
  { id: "disco-sport", make: LR, model: /^discovery sport\b/i, years: [2015, NOW] },
  { id: "countryman-f60", make: MINI, model: /^countryman\b|\bcountryman\b/i, years: [2017, 2023] },
  { id: "mini-f56", make: MINI, model: /^(cooper|one|mini|hatch)\b(?!.*(countryman|clubman|convertible|cabrio|paceman|coupe|roadster))/i, years: [2014, NOW] },
  { id: "civic-9", make: HONDA, model: /^civic\b(?!.*(type ?r|tourer))/i, years: [2012, 2016] },
  { id: "jazz-2", make: HONDA, model: /^jazz\b/i, years: [2008, 2015] },
  { id: "xc60-mk2", make: VOLVO, model: /^xc60\b/i, years: [2017, NOW] },
  { id: "swift-4", make: /^suzuki\b/i, model: /^swift\b/i, years: [2017, NOW] },
  { id: "cx5-mk2", make: /^mazda\b/i, model: /^cx-?5\b/i, years: [2017, NOW] },
  { id: "sandero-2", make: /^dacia\b/i, model: /^sandero\b/i, years: [2013, 2020] },
  // Batch 2
  { id: "kadjar-1", make: RENAULT, model: /^kadjar\b/i, years: [2015, 2022] },
  { id: "eclass-w212", make: MB, model: /^e[- ]?(class\b|\d{3}\b)(?!.*(estate|coupe|cabrio|convertible|all-?terrain))/i, years: [2009, 2015] },
  { id: "eclass-w213", make: MB, model: /^e[- ]?(class\b|\d{3}\b)(?!.*(estate|coupe|cabrio|convertible|all-?terrain))/i, years: [2016, 2023] },
  { id: "sprinter-3", make: MB, model: /^sprinter\b/i, years: [2018, NOW], van: true },
  { id: "xe-1", make: JAG, model: /^xe\b/i, years: [2015, NOW] },
  { id: "xf-x260", make: JAG, model: /^xf\b(?!.*sportbrake)/i, years: [2016, NOW] },
  { id: "fpace-1", make: JAG, model: /^f-?\s?pace\b/i, years: [2016, NOW] },
  { id: "v40-2", make: VOLVO, model: /^v40\b/i, years: [2012, 2019] },
  { id: "xc60-mk1", make: VOLVO, model: /^xc60\b/i, years: [2008, 2016] },
  { id: "xtrail-t32", make: NISSAN, model: /^x-?trail\b/i, years: [2014, 2022] },
  { id: "qashqai-j10", make: NISSAN, model: /^qashqai\b(?!\s*\+\s*2)/i, years: [2007, 2013] },
  { id: "berlingo-3", make: CITROEN, model: /^berlingo\b/i, years: [2018, NOW], van: true },
  { id: "berlingo-3", make: PEUGEOT, model: /^partner\b/i, years: [2019, NOW], van: true },
  { id: "berlingo-3", make: VAUX, model: /^combo\b/i, years: [2019, NOW], van: true },
  { id: "tconnect-2", make: FORD, model: /^transit connect\b/i, years: [2014, 2022], van: true },
  { id: "ecosport-2", make: FORD, model: /^eco ?sport\b/i, years: [2014, 2022] },
  { id: "tiguan-mk1", make: VW, model: /^tiguan\b/i, years: [2008, 2015] },
  { id: "troc-1", make: VW, model: /^t-?roc\b/i, years: [2017, NOW] },
  { id: "2008-mk1", make: PEUGEOT, model: /^2008\b/i, years: [2013, 2019] },
  { id: "308-t9", make: PEUGEOT, model: /^308\b(?!.*\b(sw|gti)\b)/i, years: [2014, 2021] },
  { id: "a3-8p", make: AUDI, model: /^(a3|s3|rs ?3)\b(?!.*(saloon|cabrio|convertible))/i, years: [2004, 2012] },
  { id: "crv-4", make: HONDA, model: /^cr-?v\b/i, years: [2012, 2018] },
  { id: "countryman-r60", make: MINI, model: /^countryman\b|\bcountryman\b/i, years: [2010, 2016] },
  { id: "kona-1", make: HYUNDAI, model: /^kona\b/i, years: [2017, 2023] },
  { id: "insignia-b", make: VAUX, model: /^insignia\b/i, years: [2017, 2022] },
  { id: "5series-g30", make: BMW, model: /^(5 series|5\d{2}[a-z]*)\b(?!.*(touring|gran|gt))/i, years: [2017, 2023] },
  // Additional model generations; keep estate and alternative body variants on their body-type fallback.
  { id: "astra-j", make: VAUX, model: /^astra\b(?!.*(gtc|vxr))/i, years: [2010, 2015] },
  { id: "kuga-mk3", make: FORD, model: /^kuga\b/i, years: [2020, NOW] },
  { id: "passat-b8", make: VW, model: /^passat\b(?!.*(estate|variant|alltrack|cc\b))/i, years: [2015, 2023] },
  { id: "chr-1", make: TOYOTA, model: /^c[- ]?hr\b/i, years: [2017, 2023] },
  { id: "crossland-x", make: VAUX, model: /^crossland\b/i, years: [2017, 2023] },
  { id: "grandland-x", make: VAUX, model: /^grandland\s*x\b/i, years: [2018, 2021] },
  { id: "tcross-1", make: VW, model: /^t[- ]?cross\b/i, years: [2019, NOW] },
  { id: "octavia-mk4", make: SKODA, model: /^octavia\b(?!.*estate)/i, years: [2021, NOW] },
  { id: "corolla-e210", make: TOYOTA, model: /^corolla\b(?!.*(saloon|touring|cross))/i, years: [2019, NOW] },
  { id: "yaris-xp210", make: TOYOTA, model: /^yaris\b(?!.*(cross|\bgr\b))/i, years: [2021, NOW] },
  { id: "sportage-nq5", make: KIA, model: /^sportage\b/i, years: [2022, NOW] },
  { id: "tucson-4", make: HYUNDAI, model: /^tucson\b/i, years: [2021, NOW] },
  // Audi range (S/RS share their A/Q model's render; estates, cabriolets and 2-door A5 coupes keep the body-type fallback).
  { id: "a1-gb", make: AUDI, model: /^a1\b(?!.*(citycarver|allstreet))/i, years: [2019, NOW] },
  { id: "a3-saloon-8y", make: AUDI, model: /^(a3|s3|rs ?3)\b.*\bsaloon\b/i, years: [2020, NOW] },
  { id: "a3-8y", make: AUDI, model: /^(a3|s3|rs ?3)\b(?!.*(saloon|cabrio|convertible))/i, years: [2021, NOW] },
  { id: "a4-b8", make: AUDI, model: /^(a4|s4)\b(?!.*(avant|allroad|cabrio|convertible))/i, years: [2008, 2015] },
  { id: "a5-sportback-f5", make: AUDI, model: /^(a5|s5|rs ?5)\b(?=.*sportback)(?!.*(cabrio|convertible))/i, years: [2017, 2024], coupe: true },
  { id: "a5-b10", make: AUDI, model: /^(a5|s5)\b(?!.*(avant|cabrio|convertible|coup))/i, years: [2025, NOW], coupe: true },
  { id: "a6-etron", make: AUDI, model: /^(a6|s6)\b.*e-?tron\b(?!.*avant)/i, years: [2024, NOW], coupe: true },
  { id: "a6-c7", make: AUDI, model: /^(a6|s6)\b(?!.*(avant|allroad|e-?tron))/i, years: [2011, 2018] },
  { id: "a6-c8", make: AUDI, model: /^(a6|s6)\b(?!.*(avant|allroad|e-?tron))/i, years: [2019, NOW] },
  { id: "a7-c8", make: AUDI, model: /^(a7|s7|rs ?7)\b/i, years: [2018, NOW], coupe: true },
  { id: "a8-d5", make: AUDI, model: /^(a8|s8)\b/i, years: [2018, NOW] },
  { id: "tt-8s", make: AUDI, model: /^tts?\b(?!.*(roadster|cabrio|convertible))/i, years: [2015, 2023], coupe: true },
  { id: "q2-1", make: AUDI, model: /^s?q2\b/i, years: [2016, NOW] },
  { id: "q3-sportback", make: AUDI, model: /^(q3|rs ?q3)\b.*sportback/i, years: [2020, NOW], coupe: true },
  { id: "q3-f3", make: AUDI, model: /^(q3|rs ?q3)\b(?!.*sportback)/i, years: [2019, 2024] },
  { id: "q4-sportback-etron", make: AUDI, model: /^q4\b.*sportback/i, years: [2021, NOW], coupe: true },
  { id: "q4-etron", make: AUDI, model: /^q4\b/i, years: [2021, NOW] },
  { id: "q5-sportback", make: AUDI, model: /^s?q5\b.*sportback/i, years: [2021, NOW], coupe: true },
  { id: "q5-8r", make: AUDI, model: /^s?q5\b(?!.*sportback)/i, years: [2009, 2016] },
  { id: "q5-fy", make: AUDI, model: /^s?q5\b(?!.*sportback)/i, years: [2017, 2024] },
  { id: "q6-etron", make: AUDI, model: /^s?q6\b(?!.*sportback)/i, years: [2024, NOW] },
  { id: "q7-4m", make: AUDI, model: /^s?q7\b/i, years: [2015, NOW] },
  { id: "etron-gt", make: AUDI, model: /^(rs |s )?e-?tron gt\b/i, years: [2021, NOW], coupe: true },
  { id: "etron-suv", make: AUDI, model: /^((s|sq8|q8) )?e-?tron\b(?!.*(\bgt\b|sportback))/i, years: [2019, NOW] },
  { id: "q8-1", make: AUDI, model: /^(q8|sq8|rs ?q8)\b(?!.*e-?tron)/i, years: [2018, NOW] },
  // Batch 3: more generations by how often they are valued and advertised (estates, cabriolets and other shapes still fall back).
  { id: "3series-e90", make: BMW, model: /^(3 series|3\d{2}[a-z]*)\b(?!.*(touring|gran|gt|convertible|coupe))/i, years: [2005, 2011] },
  { id: "ds3", make: /^(ds|citroen)\b/i, model: /^ds ?3\b(?!.*crossback)/i, years: [2010, 2019] },
  { id: "5series-f10", make: BMW, model: /^(5 series|5\d{2}[a-z]*)\b(?!.*(touring|gran|gt))/i, years: [2010, 2016] },
  { id: "1series-e87", make: BMW, model: /^(1 series|1\d{2}[a-z]*)\b(?!.*(convertible|coupe))/i, years: [2004, 2011] },
  { id: "cclass-w204", make: MB, model: /^c[- ]?(class\b|\d{3}\b)(?!.*(estate|coupe|cabrio|convertible))/i, years: [2007, 2013] },
  { id: "trafic-3", make: RENAULT, model: /^trafic\b/i, years: [2014, NOW], van: true },
  { id: "trafic-3", make: VAUX, model: /^vivaro\b/i, years: [2015, 2019], van: true },
  { id: "xf-x250", make: JAG, model: /^xf\b(?!.*sportbrake)/i, years: [2008, 2015] },
  { id: "cmax-2", make: FORD, model: /^c-?max\b/i, years: [2011, 2019] },
  { id: "ibiza-mk4", make: SEAT, model: /^ibiza\b(?!.*(st\b|estate))/i, years: [2008, 2016] },
  { id: "arona", make: SEAT, model: /^arona\b/i, years: [2017, NOW] },
  { id: "vitara-ly", make: /^suzuki\b/i, model: /^vitara\b/i, years: [2015, NOW] },
  { id: "ka-mk2", make: FORD, model: /^ka\b(?!\s*\+)(?!.*plus)/i, years: [2009, 2016] },
  { id: "freelander-2", make: LR, model: /^freelander\b/i, years: [2007, 2014] },
  { id: "stonic", make: KIA, model: /^stonic\b/i, years: [2017, NOW] },
  { id: "ateca", make: SEAT, model: /^ateca\b/i, years: [2016, NOW] },
  { id: "outlander-3", make: /^mitsubishi\b/i, model: /^outlander\b/i, years: [2013, 2021] },
  { id: "ranger-t6", make: FORD, model: /^ranger\b/i, years: [2012, 2022], pickup: true },
  { id: "108", make: PEUGEOT, model: /^108\b/i, years: [2014, 2021] },
  { id: "karoq", make: SKODA, model: /^karoq\b/i, years: [2018, NOW] },
  { id: "scirocco", make: VW, model: /^scirocco\b/i, years: [2008, 2017], coupe: true },
  { id: "insignia-a", make: VAUX, model: /^insignia\b(?!.*(sports tourer|country))/i, years: [2009, 2016] },
  { id: "mondeo-mk5", make: FORD, model: /^mondeo\b/i, years: [2015, 2022] },
  { id: "leaf-ze1", make: NISSAN, model: /^leaf\b/i, years: [2018, NOW] },
  { id: "tt-8j", make: AUDI, model: /^tts?\b(?!.*(roadster|cabrio|convertible))/i, years: [2007, 2014], coupe: true },
  { id: "c4picasso-2", make: CITROEN, model: /^(grand )?c4 (grand )?picasso\b/i, years: [2013, 2018] },
  { id: "velar", make: LR, model: /^(range rover|r rover) velar\b/i, years: [2017, NOW] },
  { id: "xc40", make: VOLVO, model: /^xc40\b/i, years: [2018, NOW] },
  { id: "dacia-duster2", make: /^dacia\b/i, model: /^duster\b/i, years: [2018, 2023] },
  { id: "xceed", make: KIA, model: /^xc'?ee'?d\b/i, years: [2019, NOW] },
  { id: "bayon", make: HYUNDAI, model: /^bayon\b/i, years: [2021, NOW] },
  { id: "swift-3", make: /^suzuki\b/i, model: /^swift\b/i, years: [2011, 2016] },
  { id: "107", make: PEUGEOT, model: /^107\b/i, years: [2005, 2014] },
  { id: "bclass-w246", make: MB, model: /^b[- ]?(class\b|\d{3}\b)/i, years: [2012, 2018] },
  { id: "5008-2", make: PEUGEOT, model: /^5008\b/i, years: [2017, NOW] },
  { id: "civic-8", make: HONDA, model: /^civic\b(?!.*(type ?r|tourer))/i, years: [2006, 2011] },
  { id: "renegade", make: /^jeep\b/i, model: /^renegade\b/i, years: [2015, NOW] },
  { id: "207", make: PEUGEOT, model: /^207\b(?!.*(sw|cc))/i, years: [2006, 2014] },
  { id: "mondeo-mk4", make: FORD, model: /^mondeo\b/i, years: [2007, 2014] },
  { id: "x3-f25", make: BMW, model: /^x3\b/i, years: [2010, 2017] },
  { id: "superb-3", make: SKODA, model: /^superb\b(?!.*estate)/i, years: [2016, 2023] },
  { id: "note-e12", make: NISSAN, model: /^note\b/i, years: [2014, 2020] },
  { id: "touareg-2", make: VW, model: /^touareg\b/i, years: [2010, 2018] },
  { id: "auris-e180", make: TOYOTA, model: /^auris\b(?!.*(touring|estate))/i, years: [2013, 2018] },
  { id: "kamiq", make: SKODA, model: /^kamiq\b/i, years: [2019, NOW] },
  { id: "model3", make: /^tesla\b/i, model: /^model ?3\b/i, years: [2018, NOW] },
  { id: "3008-1", make: PEUGEOT, model: /^3008\b/i, years: [2009, 2016] },
  { id: "venga", make: KIA, model: /^venga\b/i, years: [2010, 2019] },
  { id: "megane-3", make: RENAULT, model: /^megane\b(?!.*(sport tourer|estate|coupe|cabrio|convertible|grandtour))/i, years: [2009, 2015] },
  { id: "mazda6-gj", make: /^mazda\b/i, model: /^(mazda ?)?6\b/i, years: [2013, 2023] },
  { id: "ix35", make: HYUNDAI, model: /^ix-?35\b/i, years: [2010, 2015] },
  { id: "niro-1", make: KIA, model: /^niro\b(?!.*ev)/i, years: [2016, 2022] },
  { id: "kodiaq", make: SKODA, model: /^kodiaq\b/i, years: [2017, NOW] },
  { id: "rio-ub", make: KIA, model: /^rio\b/i, years: [2011, 2016] },
  { id: "ceed-3", make: KIA, model: /^c'?ee'?d\b(?!.*(sw|estate|sportswagon|pro|xceed))/i, years: [2019, NOW] },
  { id: "disco-4", make: LR, model: /^discovery\b(?!.*sport)/i, years: [2009, 2016] },
  { id: "civic-10", make: HONDA, model: /^civic\b(?!.*(type ?r|tourer))/i, years: [2017, 2021] },
  // Batch 4: estates, cabriolets, coupes and more hatch/SUV generations. Estates and open cars only match when the model name or
  // the looked-up body style says so (see shapeFits); SUV renders tolerate a body style of "ESTATE" (see SUV_IDS).
  { id: "3series-touring-f31", make: BMW, model: /^(3 series|3\d{2}[a-z]*)\b(?!.*(gran|gt\b|convertible|coupe))/i, years: [2012, 2018], shape: "estate" },
  { id: "3series-touring-g21", make: BMW, model: /^(3 series|3\d{2}[a-z]*)\b(?!.*(gran|gt\b|convertible|coupe))/i, years: [2019, NOW], shape: "estate" },
  { id: "a4-avant-b8", make: AUDI, model: /^(a4|s4|rs ?4)\b(?!.*(allroad|cabrio|convertible))/i, years: [2008, 2015], shape: "estate" },
  { id: "octavia-estate-mk3", make: SKODA, model: /^octavia\b(?!.*(scout|cross))/i, years: [2013, 2019], shape: "estate" },
  { id: "octavia-estate-mk4", make: SKODA, model: /^octavia\b(?!.*(scout|cross))/i, years: [2020, NOW], shape: "estate" },
  { id: "superb-estate-3", make: SKODA, model: /^superb\b(?!.*(scout|cross))/i, years: [2016, 2023], shape: "estate" },
  { id: "golf-estate-mk7", make: VW, model: /^golf\b(?!.*(plus|sv|alltrack))/i, years: [2013, 2020], shape: "estate" },
  { id: "focus-estate-mk3", make: FORD, model: /^focus\b/i, years: [2011, 2018], shape: "estate" },
  { id: "focus-estate-mk4", make: FORD, model: /^focus\b/i, years: [2019, NOW], shape: "estate" },
  { id: "mondeo-estate-mk4", make: FORD, model: /^mondeo\b/i, years: [2007, 2014], shape: "estate" },
  { id: "mondeo-estate-mk5", make: FORD, model: /^mondeo\b/i, years: [2015, 2022], shape: "estate" },
  { id: "cclass-estate-s204", make: MB, model: /^c[- ]?(class\b|\d{3}\b)(?!.*(coupe|cabrio|convertible|all-?terrain))/i, years: [2007, 2014], shape: "estate" },
  { id: "cclass-estate-s205", make: MB, model: /^c[- ]?(class\b|\d{3}\b)(?!.*(coupe|cabrio|convertible|all-?terrain))/i, years: [2015, 2021], shape: "estate" },
  { id: "passat-estate-b7", make: VW, model: /^passat\b(?!.*(alltrack|\bcc\b))/i, years: [2010, 2014], shape: "estate" },
  { id: "passat-estate-b8", make: VW, model: /^passat\b(?!.*(alltrack|\bcc\b))/i, years: [2015, 2023], shape: "estate" },
  { id: "astra-estate-k", make: VAUX, model: /^astra\b(?!.*(gtc|vxr))/i, years: [2016, 2021], shape: "estate" },
  { id: "insignia-estate-a", make: VAUX, model: /^insignia\b(?!.*country)/i, years: [2009, 2016], shape: "estate" },
  { id: "5series-touring-f11", make: BMW, model: /^(5 series|5\d{2}[a-z]*)\b(?!.*(gran|gt\b))/i, years: [2010, 2016], shape: "estate" },
  { id: "5series-touring-g31", make: BMW, model: /^(5 series|5\d{2}[a-z]*)\b(?!.*(gran|gt\b))/i, years: [2017, 2023], shape: "estate" },
  { id: "a6-avant-c7", make: AUDI, model: /^(a6|s6|rs ?6)\b(?!.*(allroad|e-?tron))/i, years: [2011, 2018], shape: "estate" },
  { id: "a6-avant-c8", make: AUDI, model: /^(a6|s6|rs ?6)\b(?!.*(allroad|e-?tron))/i, years: [2019, NOW], shape: "estate" },
  { id: "eclass-estate-s213", make: MB, model: /^e[- ]?(class\b|\d{3}\b)(?!.*(coupe|cabrio|convertible|all-?terrain))/i, years: [2016, 2023], shape: "estate" },
  { id: "leon-st-mk3", make: SEAT, model: /^leon\b(?!.*x-?perience)/i, years: [2014, 2020], shape: "estate", sig: /\bst\b|estate|sportstourer|sports tourer|wagon/i },
  { id: "308-sw-t9", make: PEUGEOT, model: /^308\b(?!.*gti)/i, years: [2014, 2021], shape: "estate" },
  { id: "ceed-sw-2", make: KIA, model: /^c'?ee'?d\b(?!.*(pro|xceed))/i, years: [2012, 2018], shape: "estate", sig: /\bsw\b|sportswagon|estate|wagon/i },
  { id: "v60-1", make: VOLVO, model: /^v60\b(?!.*cross)/i, years: [2011, 2018], shape: "estate", always: true },
  { id: "mx5-nd", make: /^mazda\b/i, model: /^mx-?5\b(?!.*\brf\b)/i, years: [2015, 2023], shape: "open", always: true },
  { id: "mx5-nc", make: /^mazda\b/i, model: /^mx-?5\b(?!.*\brf\b)/i, years: [2005, 2014], shape: "open", always: true },
  { id: "mini-convertible-f57", make: MINI, model: /^(cooper|one|mini|jcw|john cooper works)\b(?!.*(countryman|clubman|paceman|coupe|roadster))/i, years: [2016, NOW], shape: "open" },
  { id: "mini-convertible-r57", make: MINI, model: /^(cooper|one|mini|jcw|john cooper works)\b(?!.*(countryman|clubman|paceman|coupe|roadster))/i, years: [2009, 2015], shape: "open" },
  { id: "a3-cabriolet-8v", make: AUDI, model: /^(a3|s3|rs ?3)\b/i, years: [2014, 2020], shape: "open" },
  { id: "500c", make: /^fiat\b/i, model: /^500\s?c?\b(?!.*abarth)/i, years: [2009, 2024], shape: "open" },
  { id: "4series-f32", make: BMW, model: /^(4 series|4\d{2}[a-z]*)\b(?!.*gran)/i, years: [2013, 2020], shape: "coupe" },
  { id: "2series-f22", make: BMW, model: /^(2 series|2\d{2}[a-z]*)\b(?!.*(gran|tourer|active))/i, years: [2014, 2021], shape: "coupe" },
  { id: "a5-coupe-b8", make: AUDI, model: /^(a5|s5|rs ?5)\b(?!.*sportback)/i, years: [2008, 2016], shape: "coupe" },
  { id: "a5-coupe-b9", make: AUDI, model: /^(a5|s5|rs ?5)\b(?!.*sportback)/i, years: [2017, 2024], shape: "coupe" },
  { id: "mustang-s550", make: FORD, model: /^mustang\b(?!.*(mach|e\b))/i, years: [2015, 2023], shape: "coupe", always: true },
  { id: "jazz-3", make: HONDA, model: /^jazz\b/i, years: [2016, 2020] },
  { id: "hrv-2", make: HONDA, model: /^hr-?v\b/i, years: [2015, 2021] },
  { id: "micra-k14", make: NISSAN, model: /^micra\b/i, years: [2018, NOW] },
  { id: "panda-3", make: /^fiat\b/i, model: /^panda\b/i, years: [2012, NOW] },
  { id: "i30-pd", make: HYUNDAI, model: /^i30\b(?!.*(\bn\b|fastback))/i, years: [2017, 2023] },
  { id: "i30-gd", make: HYUNDAI, model: /^i30\b/i, years: [2012, 2016] },
  { id: "formentor", make: /^cupra\b/i, model: /^formentor\b/i, years: [2020, NOW] },
  { id: "x1-e84", make: BMW, model: /^x1\b/i, years: [2009, 2014] },
  { id: "x2-f39", make: BMW, model: /^x2\b/i, years: [2018, 2023] },
  { id: "rio-yb", make: KIA, model: /^rio\b/i, years: [2017, NOW] },
  { id: "captur-2", make: RENAULT, model: /^captur\b/i, years: [2020, NOW] },
  { id: "megane-4", make: RENAULT, model: /^megane\b(?!.*(sport tourer|estate|grandtour|coupe|cabrio|convertible))/i, years: [2016, 2023] },
  { id: "i10-3", make: HYUNDAI, model: /^i10\b/i, years: [2020, NOW] },
  { id: "i20-3", make: HYUNDAI, model: /^i20\b(?!.*(coupe|active))/i, years: [2021, NOW] },
  { id: "leon-mk4", make: SEAT, model: /^leon\b(?!.*(st\b|estate|sportstourer))/i, years: [2021, NOW] },
  { id: "prius-xw30", make: TOYOTA, model: /^prius\b(?!.*(\+|plug|phv|prime))/i, years: [2009, 2015] },
  { id: "prius-xw50", make: TOYOTA, model: /^prius\b(?!.*(\+|plug|phv|prime))/i, years: [2016, 2022] },
  { id: "yeti", make: SKODA, model: /^yeti\b/i, years: [2010, 2017] },
  { id: "citigo", make: SKODA, model: /^citigo\b/i, years: [2012, 2020] },
  { id: "ioniq-1", make: HYUNDAI, model: /^ioniq\b(?!\s*[56]\b)/i, years: [2016, 2022] },
];

const OTHER_SHAPES = "estate|wagon|touring|tourer|avant|allroad|convertible|cabrio|roadster|pick ?-?up|chassis|tipper|dropside|minibus|limousine";
const NOT_THIS_SHAPE = new RegExp(`${OTHER_SHAPES}|coup`, "i");
// Fastbacks, coupe-SUVs and the TT are coupes themselves, so a "coupe" model name or body style still matches them.
const NOT_THIS_COUPE = new RegExp(OTHER_SHAPES, "i");
// Lookups often report an SUV's body as "ESTATE" (it is a tall estate to DVLA and the data providers), so SUV renders must not
// treat estate-type words as "another shape". They still reject convertibles, coupes, pick-ups and vans.
const SUV_SHAPES = "convertible|cabrio|roadster|pick ?-?up|chassis|tipper|dropside|minibus|limousine";
const NOT_THIS_SUV = new RegExp(`${SUV_SHAPES}|coup`, "i");
const NOT_THIS_SUV_COUPE = new RegExp(SUV_SHAPES, "i");
const SUV_IDS = new Set([
  "kuga-mk2", "kuga-mk3", "puma-2", "ecosport-2", "tiguan-mk1", "tiguan-mk2", "troc-1", "tcross-1", "touareg-2", "mokka-1",
  "crossland-x", "grandland-x", "captur-mk1", "captur-2", "kadjar-1", "qashqai-j10", "qashqai-j11", "qashqai-j12", "juke-f15",
  "juke-f16", "xtrail-t32", "x1-f48", "x1-e84", "x2-f39", "x3-g01", "x3-f25", "q2-1", "q3-mk1", "q3-f3", "q3-sportback",
  "q4-etron", "q4-sportback-etron", "q5-8r", "q5-fy", "q5-sportback", "q6-etron", "q7-4m", "q8-1", "etron-suv", "2008-mk1",
  "2008-mk2", "3008-mk2", "3008-1", "5008-2", "sportage-ql", "sportage-nq5", "tucson-3", "tucson-4", "kona-1", "bayon", "ix35",
  "evoque-mk1", "rr-sport-l494", "rangerover-l405", "disco-sport", "disco-4", "freelander-2", "velar", "countryman-f60",
  "countryman-r60", "crv-4", "hrv-2", "xc60-mk1", "xc60-mk2", "xc40", "cx5-mk2", "vitara-ly", "outlander-3", "niro-1", "chr-1",
  "xceed", "stonic", "renegade", "fpace-1", "arona", "ateca", "karoq", "kodiaq", "kamiq", "dacia-duster2", "formentor", "yeti",
]);

const ESTATE_SIG = /estate|wagon|touring|tourer|avant|\bsw\b|sportswagon|variant|shooting ?brake|sportbrake/i;
const OPEN_SIG = /convertible|cabrio|roadster|spider|spyder|drophead|\bcc\b|\b500 ?c\b/i;
const COUPE_SIG = /coup/i;
const VAN_BODY = /van|panel|box|window|combi|kombi|lcv|light goods/;

/** Does this body-variant entry (estate / open / coupe) apply to this model name and body style? */
function shapeFits(e: Entry, model: string, body: string): boolean {
  const text = `${model} ${body}`;
  if (/\b(van|panel)\b|pick ?-?up/i.test(body)) return false;
  if (e.shape === "estate") {
    if (OPEN_SIG.test(text) || /coup|hatch|saloon|sedan/i.test(body)) return false;
    return e.always || (e.sig ?? ESTATE_SIG).test(text);
  }
  if (e.shape === "open") {
    if (/estate|wagon|hatch|saloon|sedan|suv|coupe\b(?!.*(cabrio|convertible))/i.test(body)) return false;
    return e.always || OPEN_SIG.test(text);
  }
  if (OPEN_SIG.test(text) || ESTATE_SIG.test(text) || /hatch|saloon|sedan|mpv|suv/i.test(body)) return false;
  return e.always || COUPE_SIG.test(text);
}

/** `/cars/m/<id>.svg` for a known make, model and generation, else null (caller falls back to the body-type render). */
export function renderFor(v: { make?: string | null; model?: string | null; year?: number | null; bodyStyle?: string | null }): string | null {
  const make = (v.make ?? "").trim();
  const model = (v.model ?? "").split("·")[0].trim();
  const year = Number(v.year) || 0;
  if (!make || !model || !year) return null;
  const body = (v.bodyStyle ?? "").toLowerCase();
  for (const e of MODEL_RENDERS) {
    if (!e.make.test(make) || !e.model.test(model) || year < e.years[0] || year > e.years[1]) continue;
    if (e.shape) {
      if (shapeFits(e, model, body)) return `/cars/m/${e.id}.svg`;
      continue;
    }
    const suv = SUV_IDS.has(e.id);
    const notShape = suv ? (e.coupe ? NOT_THIS_SUV_COUPE : NOT_THIS_SUV) : e.coupe ? NOT_THIS_COUPE : NOT_THIS_SHAPE;
    // A different body variant of this model may have its own entry further down, so move on rather than give up.
    if (!e.van && !e.pickup && notShape.test(model)) continue;
    if (body && (e.van ? !VAN_BODY.test(body) : e.pickup ? !/pick|truck|cab|utility/.test(body) : notShape.test(body) || /van|panel/.test(body))) continue;
    return `/cars/m/${e.id}.svg`;
  }
  return null;
}
