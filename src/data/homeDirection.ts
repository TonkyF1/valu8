/** Homepage design direction. Review builds can preview the others with ?dir=r1|r2|r3. */
export type HomeDirection = "r1" | "r2" | "r3";
export const HOME_DIRECTION: HomeDirection = "r1";
export function homeDirection(): HomeDirection {
  try {
    const d = new URLSearchParams(window.location.search).get("dir");
    if (d === "r1" || d === "r2" || d === "r3") return d;
  } catch { /* ignore */ }
  return HOME_DIRECTION;
}
