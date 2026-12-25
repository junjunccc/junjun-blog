import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useBlog } from "../../context/BlogContext";

/**
 * Brief 240ms film-gate vertical divider slip (inspired by mm_extra1.png)
 * triggered when navigating between sections and articles.
 */
export const FilmSpliceTransition: React.FC = () => {
  const location = useLocation();
  const { fxEnabled } = useBlog();
  const prevPathRef = useRef(location.pathname);
  const [spliceKey, setSpliceKey] = useState(0);

  useEffect(() => {
    if (prevPathRef.current === location.pathname) return;
    prevPathRef.current = location.pathname;
    if (!fxEnabled) return;

    setSpliceKey((k) => k + 1);
    const timer = window.setTimeout(() => {
      setSpliceKey(0);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [location.pathname, fxEnabled]);

  if (!spliceKey) return null;

  return (
    <div key={spliceKey} className="zato-splice-bar" aria-hidden="true">
      <div className="font-zato-mono flex h-full items-center justify-between px-6 text-[10px] tracking-[0.2em] text-[#888888]">
        <span>FRAME_SPLICE // {location.pathname || "/"}</span>
        <span className="text-[#c94040]">● GATE_SHIFT</span>
      </div>
    </div>
  );
};
