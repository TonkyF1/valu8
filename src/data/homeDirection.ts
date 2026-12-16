/** Homepage design direction. Iteration builds can preview others with ?dir=a|b|c. */
export type HomeDirection = "a" | "b" | "c";
export const HOME_DIRECTION: HomeDirection = "a";
export function homeDirection(): HomeDirection {
  try {
    const d = new URLSearchParams(window.location.search).get("dir");
    if (d === "a" || d === "b" || d === "c") return d;
  } catch { /* ignore */ }
  return HOME_DIRECTION;
}
