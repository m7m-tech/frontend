import React, { useLayoutEffect, useRef, useState } from "react";

/**
 * Keeps its content inside the available height without ever scrolling:
 * when the natural height doesn't fit (short laptop screens, landscape
 * phones, an error message appearing), the content is scaled down
 * proportionally instead. The auth screens rely on this for their
 * "no scrollbars, ever" rule.
 */
const MIN_SCALE = 0.6;

const FitToViewport = ({ children, className = "", align = "center" }) => {
  const outerRef = useRef(null);
  const innerRef = useRef(null);
  const [fit, setFit] = useState({ scale: 1, height: null });

  useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return undefined;

    const update = () => {
      const available = outer.clientHeight;
      const needed = inner.offsetHeight; // unaffected by the transform
      const scale = needed > available ? Math.max(MIN_SCALE, available / needed) : 1;
      setFit((prev) => (Math.abs(prev.scale - scale) < 0.005 && prev.height === needed ? prev : { scale, height: needed }));
    };

    const observer = new ResizeObserver(update);
    observer.observe(outer);
    observer.observe(inner);
    update();
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={outerRef}
      className={`flex h-full w-full overflow-hidden ${align === "center" ? "items-center" : "items-start"} justify-center ${className}`}
    >
      <div style={{ height: fit.height ? fit.height * fit.scale : undefined }} className="w-full">
        <div ref={innerRef} style={{ transform: fit.scale < 1 ? `scale(${fit.scale})` : undefined, transformOrigin: "top center" }}>
          {children}
        </div>
      </div>
    </div>
  );
};

export default FitToViewport;
