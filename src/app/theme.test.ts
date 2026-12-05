import { getThemeChoice, isDark, setThemeChoice } from "./theme";

describe("theme", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.className = "";
  });

  it("follows the system by default", () => {
    expect(getThemeChoice()).toBe("system");
  });

  it("remembers a manual choice and applies it", () => {
    setThemeChoice("dark");
    expect(getThemeChoice()).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    setThemeChoice("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(isDark("dark")).toBe(true);
    setThemeChoice("system");
    expect(window.localStorage.getItem("expbuddy:theme")).toBeNull();
  });
});
