import { useEffect, useState } from "react";
import { getThemeMode, subscribeThemeMode, toggleThemeMode } from "../utils/theme";

function ThemeToggle({ className = "" }) {
  const [mode, setMode] = useState(getThemeMode);

  useEffect(() => {
    return subscribeThemeMode(setMode);
  }, []);

  const isDark = mode === "dark";

  const handleToggle = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x =
      window.innerWidth > 0
        ? ((rect.left + rect.width / 2) / window.innerWidth) * 100
        : 50;
    const y =
      window.innerHeight > 0
        ? ((rect.top + rect.height / 2) / window.innerHeight) * 100
        : 50;
    toggleThemeMode({ x, y });
  };

  return (
    <button
      type="button"
      className={`horizon-toggle ${isDark ? "is-dark" : ""} ${className}`.trim()}
      onClick={handleToggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      aria-pressed={isDark}
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      <span className="ht-sky" aria-hidden="true">
        <span className="ht-star ht-star-1" />
        <span className="ht-star ht-star-2" />
        <span className="ht-star ht-star-3" />

        <svg className="ht-sun" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="4.5" fill="currentColor" />
          <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="12" y1="2.2" x2="12" y2="4.6" />
            <line x1="12" y1="19.4" x2="12" y2="21.8" />
            <line x1="2.2" y1="12" x2="4.6" y2="12" />
            <line x1="19.4" y1="12" x2="21.8" y2="12" />
            <line x1="5.07" y1="5.07" x2="6.77" y2="6.77" />
            <line x1="17.23" y1="17.23" x2="18.93" y2="18.93" />
            <line x1="5.07" y1="18.93" x2="6.77" y2="17.23" />
            <line x1="17.23" y1="6.77" x2="18.93" y2="5.07" />
          </g>
        </svg>

        <svg className="ht-moon" viewBox="0 0 24 24" fill="none">
          <path
            d="M20.354 15.354A9 9 0 0 1 8.646 3.646 9.003 9.003 0 0 0 12 21a9.003 9.003 0 0 0 8.354-5.646Z"
            fill="currentColor"
          />
        </svg>
      </span>

      <span className="ht-ground" aria-hidden="true">
        <span className="ht-horizon-shimmer" />
      </span>
    </button>
  );
}

export default ThemeToggle;
