import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MODEL_RENDERS, renderFor } from "@/components/tesla/modelRenders";

const r = (make: string, model: string, year: number, bodyStyle?: string) => renderFor({ make, model, year, bodyStyle });

describe("renderFor", () => {
  it("picks the right generation by year", () => {
    expect(r("FORD", "FIESTA", 2016)).toBe("/cars/m/fiesta-mk7.svg");
    expect(r("FORD", "FIESTA", 2019)).toBe("/cars/m/fiesta-mk8.svg");
    expect(r("VOLKSWAGEN", "GOLF", 2011)).toBe("/cars/m/golf-mk6.svg");
    expect(r("VOLKSWAGEN", "GOLF GT TSI BMT S-A · GT TSI", 2016)).toBe("/cars/m/golf-mk7.svg");
    expect(r("VOLKSWAGEN", "GOLF", 2021)).toBe("/cars/m/golf-mk8.svg");
    expect(r("RENAULT", "CLIO", 2010)).toBe("/cars/m/clio-3.svg");
    expect(r("RENAULT", "CLIO", 2017)).toBe("/cars/m/clio-4.svg");
    expect(r("VAUXHALL", "CORSA", 2009)).toBe("/cars/m/corsa-d.svg");
    expect(r("VAUXHALL", "CORSA", 2016)).toBe("/cars/m/corsa-e.svg");
    expect(r("VAUXHALL", "CORSA ELITE", 2021)).toBe("/cars/m/corsa-f.svg");
  });
  it("understands DVSA model spellings", () => {
    expect(r("BMW", "330E M SPORT AUTO", 2020)).toBe("/cars/m/3series-g20.svg");
    expect(r("BMW", "320", 2018)).toBe("/cars/m/3series-f30.svg");
    expect(r("BMW", "X3 · M40I", 2019)).toBe("/cars/m/x3-g01.svg");
    expect(r("MERCEDES-BENZ", "A 180 AMG LINE EXECUTIVE D A", 2018)).toBe("/cars/m/aclass-w177.svg");
    expect(r("MERCEDES-BENZ", "C220 AMG LINE", 2016)).toBe("/cars/m/cclass-w205.svg");
    expect(r("LAND ROVER", "RANGE ROVER SPORT", 2014)).toBe("/cars/m/rr-sport-l494.svg");
    expect(r("LAND ROVER", "RANGE ROVER VOGUE SE SDV6 AUTO", 2019)).toBe("/cars/m/rangerover-l405.svg");
    expect(r("LAND ROVER", "R ROVER EVOQUE DYN SE D MHEV A", 2016)).toBe("/cars/m/evoque-mk1.svg");
    expect(r("MINI", "COOPER · COOPER 5DR", 2017)).toBe("/cars/m/mini-f56.svg");
    expect(r("MINI", "COUNTRYMAN COOPER SD ALL4", 2019)).toBe("/cars/m/countryman-f60.svg");
    expect(r("FORD", "TRANSIT CUSTOM 300LIMITD EBLUE", 2019, "PANEL VAN")).toBe("/cars/m/transit-custom.svg");
    expect(r("FORD", "TRANSIT 350 L3 H2", 2018)).toBe("/cars/m/transit-mk8.svg");
    expect(r("VAUXHALL", "MOKKA X SE", 2017)).toBe("/cars/m/mokka-1.svg");
    expect(r("MERCEDES-BENZ", "E220 D AMG LINE", 2014)).toBe("/cars/m/eclass-w212.svg");
    expect(r("MERCEDES-BENZ", "E CLASS", 2019)).toBe("/cars/m/eclass-w213.svg");
    expect(r("MERCEDES-BENZ", "E220 D AMG LINE ESTATE", 2019)).toBe("/cars/m/eclass-estate-s213.svg");
    expect(r("PEUGEOT", "PARTNER", 2020, "PANEL VAN")).toBe("/cars/m/berlingo-3.svg");
    expect(r("FORD", "TRANSIT CONNECT", 2018)).toBe("/cars/m/tconnect-2.svg");
    expect(r("NISSAN", "QASHQAI", 2010)).toBe("/cars/m/qashqai-j10.svg");
    expect(r("VOLKSWAGEN", "TIGUAN", 2015)).toBe("/cars/m/tiguan-mk1.svg");
    expect(r("JAGUAR", "F-PACE", 2018)).toBe("/cars/m/fpace-1.svg");
    expect(r("JAGUAR", "XF SPORTBRAKE", 2018)).toBeNull();
    expect(r("BMW", "520D M SPORT", 2019)).toBe("/cars/m/5series-g30.svg");
    expect(r("PEUGEOT", "308 SW", 2017)).toBe("/cars/m/308-sw-t9.svg");
    expect(r("HONDA", "CR-V", 2016)).toBe("/cars/m/crv-4.svg");
  });
  it("falls back for other generations, other shapes, supercars and unknowns", () => {
    expect(r("LAND ROVER", "R ROVER EVOQUE DYN SE D MHEV A", 2024)).toBeNull();
    expect(r("MINI", "COUNTRYMAN COOPER SD ALL4", 2009)).toBeNull();
    expect(r("VOLKSWAGEN", "GOLF", 1998)).toBeNull();
    expect(r("VOLKSWAGEN", "GOLF", 2016, "ESTATE")).toBe("/cars/m/golf-estate-mk7.svg");
    expect(r("BMW", "3 SERIES TOURING", 2016)).toBe("/cars/m/3series-touring-f31.svg");
    expect(r("BMW", "M3 COMPETITION M XDRIVE AUTO", 2023)).toBeNull();
    expect(r("MERCEDES-BENZ", "CLA", 2015)).toBeNull();
    expect(r("FORD", "TRANSIT COURIER", 2018)).toBeNull();
    expect(r("FORD", "FIESTA", 2016, "PANEL VAN")).toBeNull();
    expect(r("FERRARI", "LAFERRARI", 2016)).toBeNull();
    expect(r("FORD", "FIESTA", 0)).toBeNull();
    expect(renderFor({})).toBeNull();
  });
  it.each([
    ["BMW", "320D SE", 2009, "3series-e90"],
    ["BMW", "3 SERIES", 2012, "3series-f30"],
    ["BMW", "520D SE", 2012, "5series-f10"],
    ["BMW", "118D SPORT", 2008, "1series-e87"],
    ["BMW", "X3 XDRIVE20D SE", 2014, "x3-f25"],
    ["MERCEDES-BENZ", "C220 CDI SPORT", 2010, "cclass-w204"],
    ["MERCEDES-BENZ", "B180 SPORT", 2015, "bclass-w246"],
    ["JAGUAR", "XF LUXURY", 2011, "xf-x250"],
    ["FORD", "MONDEO ZETEC", 2011, "mondeo-mk4"],
    ["FORD", "MONDEO TITANIUM", 2017, "mondeo-mk5"],
    ["FORD", "C-MAX TITANIUM", 2014, "cmax-2"],
    ["FORD", "KA", 2012, "ka-mk2"],
    ["HONDA", "CIVIC", 2009, "civic-8"],
    ["HONDA", "CIVIC", 2014, "civic-9"],
    ["HONDA", "CIVIC", 2018, "civic-10"],
    ["TOYOTA", "AURIS", 2015, "auris-e180"],
    ["HYUNDAI", "IX35", 2012, "ix35"],
    ["KIA", "RIO", 2013, "rio-ub"],
    ["KIA", "CEED", 2020, "ceed-3"],
    ["KIA", "XCEED", 2021, "xceed"],
    ["KIA", "STONIC", 2019, "stonic"],
    ["KIA", "NIRO", 2018, "niro-1"],
    ["KIA", "VENGA", 2012, "venga"],
    ["SEAT", "IBIZA", 2012, "ibiza-mk4"],
    ["SEAT", "ARONA", 2019, "arona"],
    ["SEAT", "ATECA", 2018, "ateca"],
    ["SKODA", "SUPERB", 2018, "superb-3"],
    ["SKODA", "KAROQ", 2019, "karoq"],
    ["SKODA", "KODIAQ", 2020, "kodiaq"],
    ["SKODA", "KAMIQ", 2021, "kamiq"],
    ["VOLKSWAGEN", "SCIROCCO", 2012, "scirocco"],
    ["VOLKSWAGEN", "TOUAREG", 2014, "touareg-2"],
    ["RENAULT", "MEGANE", 2012, "megane-3"],
    ["CITROEN", "DS3", 2013, "ds3"],
    ["DS", "DS 3", 2017, "ds3"],
    ["CITROEN", "C4 GRAND PICASSO", 2016, "c4picasso-2"],
    ["PEUGEOT", "107", 2010, "107"],
    ["PEUGEOT", "108", 2017, "108"],
    ["PEUGEOT", "207", 2010, "207"],
    ["PEUGEOT", "3008", 2013, "3008-1"],
    ["PEUGEOT", "5008", 2019, "5008-2"],
    ["NISSAN", "NOTE", 2016, "note-e12"],
    ["NISSAN", "LEAF", 2019, "leaf-ze1"],
    ["SUZUKI", "VITARA", 2018, "vitara-ly"],
    ["SUZUKI", "SWIFT", 2013, "swift-3"],
    ["MAZDA", "6", 2016, "mazda6-gj"],
    ["JEEP", "RENEGADE", 2018, "renegade"],
    ["MITSUBISHI", "OUTLANDER PHEV", 2017, "outlander-3"],
    ["LAND ROVER", "FREELANDER", 2011, "freelander-2"],
    ["LAND ROVER", "DISCOVERY", 2013, "disco-4"],
    ["LAND ROVER", "RANGE ROVER VELAR", 2019, "velar"],
    ["VOLVO", "XC40", 2020, "xc40"],
    ["DACIA", "DUSTER", 2020, "dacia-duster2"],
    ["AUDI", "TT", 2010, "tt-8j"],
    ["VAUXHALL", "INSIGNIA SRI", 2013, "insignia-a"],
    ["TESLA", "MODEL 3", 2021, "model3"],
    ["HYUNDAI", "BAYON", 2022, "bayon"],
  ])("selects batch 3 model %s %s (%s)", (make, model, year, id) => {
    expect(r(make as string, model as string, year as number)).toBe("/cars/m/" + id + ".svg");
  });
  it("batch 3: vans and pick-ups only match their own body style", () => {
    expect(r("RENAULT", "TRAFIC LL29 DCI", 2017, "PANEL VAN")).toBe("/cars/m/trafic-3.svg");
    expect(r("VAUXHALL", "VIVARO 2900", 2017, "PANEL VAN")).toBe("/cars/m/trafic-3.svg");
    expect(r("RENAULT", "TRAFIC", 2017, "HATCHBACK")).toBeNull();
    expect(r("FORD", "RANGER WILDTRAK", 2019, "PICKUP")).toBe("/cars/m/ranger-t6.svg");
    expect(r("FORD", "RANGER LIMITED", 2016)).toBe("/cars/m/ranger-t6.svg");
    expect(r("FORD", "RANGER", 2016, "PANEL VAN")).toBeNull();
  });
  it("batch 3: other generations, estates and other shapes keep the body-type render", () => {
    expect(r("BMW", "320D TOURING", 2009)).toBeNull();
    expect(r("BMW", "330I CONVERTIBLE", 2010)).toBeNull();
    expect(r("SKODA", "SUPERB", 2018, "ESTATE")).toBe("/cars/m/superb-estate-3.svg");
    expect(r("MAZDA", "6", 2016, "ESTATE")).toBeNull();
    expect(r("FORD", "MONDEO", 2016, "ESTATE")).toBe("/cars/m/mondeo-estate-mk5.svg");
    expect(r("FORD", "GRAND C-MAX", 2016)).toBeNull();
    expect(r("CITROEN", "DS3 CABRIO", 2014)).toBeNull();
    expect(r("DS", "DS 3 CROSSBACK", 2020)).toBeNull();
    expect(r("AUDI", "TT ROADSTER", 2010)).toBeNull();
    expect(r("MITSUBISHI", "OUTLANDER", 2023)).toBeNull();
    expect(r("DACIA", "DUSTER", 2012)).toBeNull();
    expect(r("TESLA", "MODEL S", 2016)).toBeNull();
    expect(r("HONDA", "CIVIC TYPE R", 2018)).toBeNull();
  });
  it("batch 3 renders are the same size and format as the earlier ones", () => {
    const ids = ["3series-e90", "ds3", "5series-f10", "1series-e87", "cclass-w204", "trafic-3", "xf-x250", "cmax-2", "ibiza-mk4", "arona", "vitara-ly", "ka-mk2", "freelander-2", "stonic", "ateca", "outlander-3", "ranger-t6", "108", "karoq", "scirocco", "insignia-a", "mondeo-mk5", "leaf-ze1", "tt-8j", "c4picasso-2", "velar", "xc40", "dacia-duster2", "xceed", "bayon", "swift-3", "107", "bclass-w246", "5008-2", "civic-8", "renegade", "207", "mondeo-mk4", "x3-f25", "superb-3", "note-e12", "touareg-2", "auris-e180", "kamiq", "model3", "3008-1", "venga", "megane-3", "mazda6-gj", "ix35", "niro-1", "kodiaq", "rio-ub", "ceed-3", "disco-4", "civic-10"];
    for (const id of ids) {
      expect(MODEL_RENDERS.some((e) => e.id === id), id).toBe(true);
      const svg = readFileSync("public/cars/m/" + id + ".svg", "utf8");
      expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" width="960" height="540"><image width="960" height="540" href="data:image/webp;base64,'), id).toBe(true);
      expect(svg.length, id).toBeLessThan(90000);
    }
  });
  it("every listed render ships", () => {
    const keys = MODEL_RENDERS.map((e) => `${e.id}|${e.make.source}`);
    expect(new Set(keys).size).toBe(keys.length);
    const ids = [...new Set(MODEL_RENDERS.map((e) => e.id))];
    for (const id of ids) expect(existsSync(`public/cars/m/${id}.svg`), id).toBe(true);
  });
  it.each([
    ["VAUXHALL", "ASTRA", 2012, "astra-j"],
    ["FORD", "KUGA", 2021, "kuga-mk3"],
    ["VOLKSWAGEN", "PASSAT", 2017, "passat-b8"],
    ["TOYOTA", "C-HR", 2019, "chr-1"],
    ["VAUXHALL", "CROSSLAND X", 2019, "crossland-x"],
    ["VAUXHALL", "GRANDLAND X", 2019, "grandland-x"],
    ["VOLKSWAGEN", "T-CROSS", 2020, "tcross-1"],
    ["SKODA", "OCTAVIA", 2021, "octavia-mk4"],
    ["TOYOTA", "COROLLA", 2020, "corolla-e210"],
    ["TOYOTA", "YARIS", 2021, "yaris-xp210"],
    ["KIA", "SPORTAGE", 2023, "sportage-nq5"],
    ["HYUNDAI", "TUCSON", 2022, "tucson-4"],
  ])("selects additional model %s %s (%s)", (make, model, year, id) => {
    expect(r(make as string, model as string, year as number)).toBe(`/cars/m/${id}.svg`);
  });
  it.each([
    ["AUDI", "A1 SPORTBACK S LINE", 2020, "a1-gb"],
    ["AUDI", "A3 SPORTBACK", 2022, "a3-8y"],
    ["AUDI", "S3 SALOON", 2022, "a3-saloon-8y"],
    ["AUDI", "RS3", 2018, "a3-8v"],
    ["AUDI", "A4", 2012, "a4-b8"],
    ["AUDI", "A5 SPORTBACK", 2019, "a5-sportback-f5"],
    ["AUDI", "A5", 2025, "a5-b10"],
    ["AUDI", "A6", 2016, "a6-c7"],
    ["AUDI", "A6", 2021, "a6-c8"],
    ["AUDI", "A6 SPORTBACK E-TRON", 2025, "a6-etron"],
    ["AUDI", "A7 SPORTBACK", 2020, "a7-c8"],
    ["AUDI", "A8 L", 2019, "a8-d5"],
    ["AUDI", "TT", 2017, "tt-8s"],
    ["AUDI", "Q2", 2018, "q2-1"],
    ["AUDI", "Q3", 2020, "q3-f3"],
    ["AUDI", "Q3 SPORTBACK", 2021, "q3-sportback"],
    ["AUDI", "Q4 E-TRON", 2022, "q4-etron"],
    ["AUDI", "Q4 SPORTBACK E-TRON", 2022, "q4-sportback-etron"],
    ["AUDI", "Q5", 2014, "q5-8r"],
    ["AUDI", "SQ5", 2019, "q5-fy"],
    ["AUDI", "Q5 SPORTBACK", 2022, "q5-sportback"],
    ["AUDI", "Q6 E-TRON", 2025, "q6-etron"],
    ["AUDI", "Q7", 2020, "q7-4m"],
    ["AUDI", "RS Q8", 2021, "q8-1"],
    ["AUDI", "E-TRON", 2020, "etron-suv"],
    ["AUDI", "Q8 E-TRON", 2023, "etron-suv"],
    ["AUDI", "E-TRON GT", 2022, "etron-gt"],
    ["AUDI", "RS E-TRON GT", 2022, "etron-gt"],
  ])("selects Audi %s %s (%s)", (make, model, year, id) => {
    expect(r(make as string, model as string, year as number)).toBe(`/cars/m/${id}.svg`);
  });
  it("keeps Audi allroads, cabriolets and sportbacks on the body-type fallback", () => {
    expect(r("AUDI", "A6 AVANT", 2021)).toBe("/cars/m/a6-avant-c8.svg");
    expect(r("AUDI", "RS6 AVANT", 2021)).toBe("/cars/m/a6-avant-c8.svg");
    expect(r("AUDI", "A4 ALLROAD", 2019)).toBeNull();
    expect(r("AUDI", "A5 CABRIOLET", 2019)).toBeNull();
    expect(r("AUDI", "A5 COUPE", 2019)).toBe("/cars/m/a5-coupe-b9.svg");
    expect(r("AUDI", "TT ROADSTER", 2017)).toBeNull();
    expect(r("AUDI", "E-TRON SPORTBACK", 2021)).toBeNull();
    expect(r("AUDI", "TT", 2017, "COUPE")).toBe("/cars/m/tt-8s.svg");
  });
  it("does not substitute a hatchback or saloon for other new body variants", () => {
    expect(r("TOYOTA", "COROLLA TOURING SPORTS", 2021)).toBeNull();
    expect(r("VOLKSWAGEN", "PASSAT", 2020, "ESTATE")).toBe("/cars/m/passat-estate-b8.svg");
    expect(r("TOYOTA", "YARIS CROSS", 2022)).toBeNull();
    expect(r("VAUXHALL", "ASTRA GTC", 2013)).toBeNull();
  });
});

describe("renderFor batch 4: estates, open cars, coupes and SUVs recorded as estates", () => {
  it.each([
    ["BMW", "320D TOURING", 2014, undefined, "3series-touring-f31"],
    ["BMW", "3 SERIES", 2021, "ESTATE", "3series-touring-g21"],
    ["AUDI", "A4 AVANT", 2012, undefined, "a4-avant-b8"],
    ["SKODA", "OCTAVIA", 2016, "ESTATE", "octavia-estate-mk3"],
    ["SKODA", "OCTAVIA", 2022, "ESTATE", "octavia-estate-mk4"],
    ["VOLKSWAGEN", "GOLF", 2018, "ESTATE", "golf-estate-mk7"],
    ["FORD", "FOCUS", 2013, "ESTATE", "focus-estate-mk3"],
    ["FORD", "FOCUS ST-LINE X ESTATE", 2020, undefined, "focus-estate-mk4"],
    ["FORD", "MONDEO", 2012, "ESTATE", "mondeo-estate-mk4"],
    ["MERCEDES-BENZ", "C220 D SPORT ESTATE", 2017, undefined, "cclass-estate-s205"],
    ["VOLKSWAGEN", "PASSAT", 2012, "ESTATE", "passat-estate-b7"],
    ["VAUXHALL", "ASTRA SPORTS TOURER", 2018, undefined, "astra-estate-k"],
    ["VAUXHALL", "INSIGNIA", 2013, "ESTATE", "insignia-estate-a"],
    ["BMW", "520D TOURING", 2013, undefined, "5series-touring-f11"],
    ["BMW", "520D", 2019, "ESTATE", "5series-touring-g31"],
    ["AUDI", "A6", 2014, "ESTATE", "a6-avant-c7"],
    ["SEAT", "LEON ST FR", 2016, undefined, "leon-st-mk3"],
    ["PEUGEOT", "308 SW", 2016, undefined, "308-sw-t9"],
    ["KIA", "CEED SW", 2015, undefined, "ceed-sw-2"],
    ["KIA", "CEE'D", 2014, "ESTATE", "ceed-sw-2"],
    ["VOLVO", "V60", 2015, undefined, "v60-1"],
    ["MAZDA", "MX-5", 2017, undefined, "mx5-nd"],
    ["MAZDA", "MX-5", 2010, "CONVERTIBLE", "mx5-nc"],
    ["MINI", "COOPER CONVERTIBLE", 2018, undefined, "mini-convertible-f57"],
    ["MINI", "COOPER S", 2012, "CONVERTIBLE", "mini-convertible-r57"],
    ["AUDI", "A3 CABRIOLET", 2017, undefined, "a3-cabriolet-8v"],
    ["FIAT", "500C", 2016, undefined, "500c"],
    ["BMW", "420D M SPORT", 2016, "COUPE", "4series-f32"],
    ["BMW", "218I SPORT COUPE", 2016, undefined, "2series-f22"],
    ["AUDI", "A5", 2010, "COUPE", "a5-coupe-b8"],
    ["FORD", "MUSTANG", 2019, undefined, "mustang-s550"],
  ])("estate, open and coupe variants: %s %s %s %s", (make, model, year, body, id) => {
    expect(r(make as string, model as string, year as number, body as string | undefined)).toBe(`/cars/m/${id}.svg`);
  });
  it("keeps the plain hatch or saloon render when nothing says the car is an estate, convertible or coupe", () => {
    expect(r("FORD", "FOCUS ST-LINE", 2016)).toBe("/cars/m/focus-mk3.svg");
    expect(r("FORD", "FOCUS ST-LINE", 2016, "HATCHBACK")).toBe("/cars/m/focus-mk3.svg");
    expect(r("SKODA", "OCTAVIA", 2016, "HATCHBACK")).toBe("/cars/m/octavia-mk3.svg");
    expect(r("SEAT", "LEON FR", 2016)).toBe("/cars/m/leon-mk3.svg");
    expect(r("BMW", "320D", 2016)).toBe("/cars/m/3series-f30.svg");
    expect(r("MINI", "COOPER", 2018)).toBe("/cars/m/mini-f56.svg");
    expect(r("FIAT", "500", 2016)).toBe("/cars/m/fiat500.svg");
    expect(r("AUDI", "A3", 2016, "HATCHBACK")).toBe("/cars/m/a3-8v.svg");
    expect(r("AUDI", "A5", 2012)).toBeNull();
    expect(r("BMW", "218I", 2016)).toBeNull();
    expect(r("BMW", "420D", 2016)).toBeNull();
  });
  it("does not use an estate, open or coupe render for the wrong variant", () => {
    expect(r("BMW", "420D GRAN COUPE", 2016, "COUPE")).toBeNull();
    expect(r("BMW", "218D ACTIVE TOURER", 2016, "MPV")).toBeNull();
    expect(r("BMW", "218I GRAN TOURER", 2016, "MPV")).toBeNull();
    expect(r("MAZDA", "MX-5 RF", 2018, "COUPE")).toBeNull();
    expect(r("MAZDA", "MX-5", 2018, "COUPE")).toBeNull();
    expect(r("FORD", "MUSTANG MACH-E", 2022)).toBeNull();
    expect(r("FORD", "MUSTANG", 2019, "CONVERTIBLE")).toBeNull();
    expect(r("VOLKSWAGEN", "GOLF ALLTRACK", 2018, "ESTATE")).toBeNull();
    expect(r("VOLKSWAGEN", "PASSAT ALLTRACK", 2018, "ESTATE")).toBeNull();
    expect(r("SKODA", "OCTAVIA SCOUT", 2018, "ESTATE")).toBeNull();
    expect(r("AUDI", "A4 ALLROAD", 2018, "ESTATE")).toBeNull();
    expect(r("AUDI", "A6 ALLROAD", 2018, "ESTATE")).toBeNull();
    expect(r("VOLVO", "V60 CROSS COUNTRY", 2018)).toBeNull();
    expect(r("SEAT", "LEON X-PERIENCE", 2016, "ESTATE")).toBeNull();
    expect(r("MINI", "COOPER CLUBMAN", 2018, "ESTATE")).toBeNull();
    expect(r("MINI", "COOPER CONVERTIBLE", 2018, "HATCHBACK")).toBeNull();
    expect(r("FORD", "FOCUS", 2016, "ESTATE")).toBe("/cars/m/focus-estate-mk3.svg");
    expect(r("FORD", "FOCUS", 2016, "PANEL VAN")).toBeNull();
    expect(r("FORD", "FOCUS ST-LINE", 2016, "CONVERTIBLE")).toBeNull();
  });
  it.each([
    ["FORD", "KUGA", 2016, "kuga-mk2"],
    ["NISSAN", "QASHQAI", 2018, "qashqai-j11"],
    ["NISSAN", "JUKE", 2015, "juke-f15"],
    ["BMW", "X1", 2017, "x1-f48"],
    ["BMW", "X1", 2012, "x1-e84"],
    ["BMW", "X2", 2020, "x2-f39"],
    ["BMW", "X3", 2020, "x3-g01"],
    ["AUDI", "Q5", 2019, "q5-fy"],
    ["AUDI", "Q3", 2015, "q3-mk1"],
    ["VOLKSWAGEN", "TIGUAN", 2019, "tiguan-mk2"],
    ["VOLKSWAGEN", "T-ROC", 2020, "troc-1"],
    ["LAND ROVER", "RANGE ROVER EVOQUE", 2015, "evoque-mk1"],
    ["LAND ROVER", "DISCOVERY SPORT", 2018, "disco-sport"],
    ["HONDA", "CR-V", 2015, "crv-4"],
    ["HONDA", "HR-V", 2018, "hrv-2"],
    ["KIA", "SPORTAGE", 2018, "sportage-ql"],
    ["HYUNDAI", "TUCSON", 2018, "tucson-3"],
    ["HYUNDAI", "KONA", 2019, "kona-1"],
    ["MAZDA", "CX-5", 2019, "cx5-mk2"],
    ["VOLVO", "XC60", 2019, "xc60-mk2"],
    ["SKODA", "KODIAQ", 2019, "kodiaq"],
    ["SKODA", "YETI", 2014, "yeti"],
    ["RENAULT", "CAPTUR", 2021, "captur-2"],
    ["CUPRA", "FORMENTOR", 2022, "formentor"],
    ["PEUGEOT", "3008", 2019, "3008-mk2"],
    ["SUZUKI", "VITARA", 2018, "vitara-ly"],
    ["TOYOTA", "C-HR", 2019, "chr-1"],
    ["JAGUAR", "F-PACE", 2019, "fpace-1"],
    ["AUDI", "Q7", 2018, "q7-4m"],
    ["AUDI", "Q3 SPORTBACK", 2021, "q3-sportback"],
  ])("an SUV that the lookup reports as an ESTATE still gets its own render: %s %s %s", (make, model, year, id) => {
    expect(r(make, model, year, "ESTATE")).toBe(`/cars/m/${id}.svg`);
    expect(r(make, model, year, "SUV")).toBe(`/cars/m/${id}.svg`);
    expect(r(make, model, year, "4X4")).toBe(`/cars/m/${id}.svg`);
    expect(r(make, model, year, "WAGON")).toBe(`/cars/m/${id}.svg`);
    expect(r(make, model, year)).toBe(`/cars/m/${id}.svg`);
  });
  it("an SUV reported as an estate is still refused for a convertible, pick-up or van", () => {
    expect(r("LAND ROVER", "RANGE ROVER EVOQUE", 2015, "CONVERTIBLE")).toBeNull();
    expect(r("FORD", "KUGA", 2016, "PANEL VAN")).toBeNull();
    expect(r("MITSUBISHI", "OUTLANDER", 2016, "PICKUP")).toBeNull();
  });
  it("hatchbacks recorded as an estate do not borrow a hatchback render", () => {
    expect(r("HONDA", "JAZZ", 2018, "ESTATE")).toBeNull();
    expect(r("NISSAN", "MICRA", 2019, "ESTATE")).toBeNull();
  });
  it.each([
    ["HONDA", "JAZZ", 2018, "jazz-3"], ["NISSAN", "MICRA", 2019, "micra-k14"], ["FIAT", "PANDA", 2016, "panda-3"],
    ["HYUNDAI", "I30", 2019, "i30-pd"], ["HYUNDAI", "I30", 2014, "i30-gd"], ["KIA", "RIO", 2019, "rio-yb"],
    ["RENAULT", "MEGANE", 2019, "megane-4"], ["HYUNDAI", "I10", 2021, "i10-3"], ["HYUNDAI", "I20", 2022, "i20-3"],
    ["SEAT", "LEON", 2022, "leon-mk4"], ["TOYOTA", "PRIUS", 2012, "prius-xw30"], ["TOYOTA", "PRIUS", 2018, "prius-xw50"],
    ["SKODA", "CITIGO", 2016, "citigo"], ["HYUNDAI", "IONIQ", 2019, "ioniq-1"], ["HYUNDAI", "IONIQ ELECTRIC", 2019, "ioniq-1"],
  ])("batch 4 hatchbacks: %s %s %s", (make, model, year, id) => {
    expect(r(make, model, year)).toBe(`/cars/m/${id}.svg`);
    expect(r(make, model, year, "HATCHBACK")).toBe(`/cars/m/${id}.svg`);
  });
  it("batch 4 does not catch other generations or other cars", () => {
    expect(r("HYUNDAI", "IONIQ 5", 2022)).toBeNull();
    expect(r("TOYOTA", "PRIUS PLUG-IN", 2018)).toBeNull();
    expect(r("TOYOTA", "PRIUS+", 2015)).toBeNull();
    expect(r("HONDA", "JAZZ", 2022)).toBeNull();
    expect(r("SEAT", "LEON", 2012)).toBeNull();
    expect(r("RENAULT", "MEGANE", 2012, "ESTATE")).toBeNull();
    expect(r("BMW", "X1", 2008)).toBeNull();
  });
  it("batch 4 renders are the same size and format as the earlier ones", () => {
    const ids = ["3series-touring-f31","focus-estate-mk3","astra-estate-k","a6-avant-c7","308-sw-t9","mx5-nc","500c","a5-coupe-b8","hrv-2","i30-gd","rio-yb","yeti","octavia-estate-mk4","focus-estate-mk4","a6-avant-c8","ceed-sw-2","mini-convertible-f57","a5-coupe-b9","micra-k14","captur-2","leon-mk4","citigo","a4-avant-b8","mondeo-estate-mk4","passat-estate-b8","5series-touring-f11","v60-1","mini-convertible-r57","mustang-s550","panda-3","x1-e84","prius-xw30","ioniq-1","golf-estate-mk7","mondeo-estate-mk5","passat-estate-b7","leon-st-mk3","mx5-nd","2series-f22","jazz-3","i30-pd","x2-f39","i10-3","prius-xw50","octavia-estate-mk3","4series-f32","cclass-estate-s205","cclass-estate-s204","insignia-estate-a","superb-estate-3","a3-cabriolet-8v","megane-4","i20-3","5series-touring-g31","eclass-estate-s213","3series-touring-g21","formentor"];
    for (const id of ids) {
      expect(MODEL_RENDERS.some((e) => e.id === id), id).toBe(true);
      const svg = readFileSync("public/cars/m/" + id + ".svg", "utf8");
      expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" width="960" height="540"><image width="960" height="540" href="data:image/webp;base64,'), id).toBe(true);
      expect(svg.length, id).toBeLessThan(90000);
    }
  });
});
