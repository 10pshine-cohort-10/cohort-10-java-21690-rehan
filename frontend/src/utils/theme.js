const STORAGE_KEY = "cms-theme-mode";
const listeners = new Set();
const washListeners = new Set();
let washSeq = 0;

export function getThemeMode() {
  const attr = document.documentElement.getAttribute("data-mode");
  if (attr === "dark" || attr === "light") return attr;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    return "light";
  }
  return "light";
}

export function setThemeMode(mode, origin) {
  const next = mode === "dark" ? "dark" : "light";
  document.documentElement.setAttribute("data-mode", next);
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    void 0;
  }
  listeners.forEach((fn) => {
    try {
      fn(next);
    } catch (err) {
      console.error("Theme mode listener failed:", err);
    }
  });

  if (origin && washListeners.size > 0) {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      const payload = {
        id: ++washSeq,
        kind: next === "dark" ? "sunset" : "sunrise",
        x: typeof origin.x === "number" ? origin.x : 50,
        y: typeof origin.y === "number" ? origin.y : 50,
      };
      washListeners.forEach((fn) => {
        try {
          fn(payload);
        } catch (err) {
          console.error("Theme wash listener failed:", err);
        }
      });
    }
  }

  return next;
}

export function toggleThemeMode(origin) {
  return setThemeMode(getThemeMode() === "dark" ? "light" : "dark", origin);
}

export function subscribeThemeMode(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function subscribeThemeWash(fn) {
  washListeners.add(fn);
  return () => washListeners.delete(fn);
}
