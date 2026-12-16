// Minimal robots.txt reader (User-agent: * group; longest matching rule wins, Allow wins ties).
// Used by the fresh-listings collector so that EVERY url is checked against the live robots.txt before it is fetched.
export function parseRobots(text) {
  const rules = []; let inStar = false, sawRule = false;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^(user-agent|allow|disallow)\s*:\s*(.*)$/i);
    if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === "user-agent") { if (sawRule) { inStar = false; sawRule = false; } if (v === "*") inStar = true; continue; }
    sawRule = true;
    if (!inStar || !v) continue;
    const re = new RegExp("^" + v.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$|\$$/, "$"));
    rules.push({ allow: k === "allow", len: v.length, re });
  }
  return rules;
}

export function robotsAllows(rules, url) {
  const u = new URL(url), p = u.pathname + u.search;
  let best = null;
  for (const r of rules) if (r.re.test(p) && (!best || r.len > best.len || (r.len === best.len && r.allow))) best = r;
  return !best || best.allow;
}
