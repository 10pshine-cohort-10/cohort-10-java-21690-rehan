import { useEffect, useState } from "react";
import { subscribeThemeWash } from "../utils/theme";

function ThemeWash() {
  const [wash, setWash] = useState(null);

  useEffect(() => {
    return subscribeThemeWash(setWash);
  }, []);

  useEffect(() => {
    if (!wash) return;
    const timer = window.setTimeout(() => {
      setWash((current) => (current && current.id === wash.id ? null : current));
    }, 760);
    return () => window.clearTimeout(timer);
  }, [wash]);

  if (!wash) {
    return <div className="ambient-wash" aria-hidden="true" />;
  }

  return (
    <div
      key={wash.id}
      className={`ambient-wash ${wash.kind}`}
      style={{
        "--wx": `${wash.x.toFixed(2)}%`,
        "--wy": `${wash.y.toFixed(2)}%`,
      }}
      onAnimationEnd={() =>
        setWash((current) => (current && current.id === wash.id ? null : current))
      }
      aria-hidden="true"
    />
  );
}

export default ThemeWash;
