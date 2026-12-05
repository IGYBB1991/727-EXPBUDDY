// Light, dark, or follow the phone or computer's setting. The choice is kept
// on this device. index.html applies it before the page draws, so there is no
// flash of the wrong theme; this module keeps it in step afterwards.
import { useSyncExternalStore } from "react";

import { readPref, writePref } from "@/lib/local-pref";

export type ThemeChoice = "system" | "light" | "dark";

const KEY = "theme";
const listeners = new Set<() => void>();

export function getThemeChoice(): ThemeChoice {
  const value = readPref(KEY);
  return value === "light" || value === "dark" ? value : "system";
}

function systemPrefersDark() {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function isDark(choice: ThemeChoice = getThemeChoice()) {
  return choice === "dark" || (choice === "system" && systemPrefersDark());
}

export function applyTheme(root: HTMLElement = document.documentElement) {
  const dark = isDark();
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#16181d" : "#0f766e");
}

export function setThemeChoice(choice: ThemeChoice) {
  writePref(KEY, choice === "system" ? null : choice);
  applyTheme();
  listeners.forEach((l) => l());
}

/** Applies the saved theme now and whenever the system setting changes. */
export function startTheme() {
  applyTheme();
  if (typeof window.matchMedia !== "function") return () => {};
  const query = window.matchMedia("(prefers-color-scheme: dark)");
  const onChange = () => applyTheme();
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getThemeChoice,
    () => "system",
  );
}
