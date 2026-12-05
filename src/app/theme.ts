// Follows the phone or computer's light/dark setting. A manual toggle is added
// in Phase 5 (Polish).
export function applySystemTheme(root: HTMLElement = document.documentElement) {
  const query = window.matchMedia("(prefers-color-scheme: dark)");
  const apply = () => root.classList.toggle("dark", query.matches);
  apply();
  query.addEventListener("change", apply);
  return () => query.removeEventListener("change", apply);
}
