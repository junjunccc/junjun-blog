import React, { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useBlog } from "../../context/BlogContext";

/**
 * Sleek 2px gold hairline sweeping cleanly across the top viewport edge on
 * route navigation. Restraint + precision, zero visual obstruction.
 */
export const RouteProgressLine: React.FC = () => {
  const location = useLocation();
  const { fxEnabled } = useBlog();
  const prevPathRef = useRef(location.pathname);
  const [runKey, setRunKey] = useState(0);

  useEffect(() => {
    if (prevPathRef.current === location.pathname) return;
    prevPathRef.current = location.pathname;
    if (!fxEnabled) return;

    setRunKey((k) => k + 1);
    const timer = window.setTimeout(() => setRunKey(0), 340);
    return () => window.clearTimeout(timer);
  }, [location.pathname, fxEnabled]);

  if (!runKey) return null;

  return <div key={runKey} className="zato-route-line" aria-hidden="true" />;
};
