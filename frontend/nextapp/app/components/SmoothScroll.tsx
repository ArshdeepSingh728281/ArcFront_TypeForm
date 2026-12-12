"use client";

import Lenis from "lenis";
import { useEffect } from "react";

export function SmoothScroll() {
  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let scroll: Lenis | undefined;

    function configure() {
      scroll?.destroy();
      scroll = undefined;
      if (reducedMotion.matches) return;

      scroll = new Lenis({
        autoRaf: true,
        // Read the current scroll range immediately after a resize or data load.
        naiveDimensions: true,
        lerp: 0.14,
        syncTouch: false,
        allowNestedScroll: "smooth",
        stopInertiaOnNavigate: true,
        prevent: (element) =>
          element.matches("textarea, select, input, dialog, .shade"),
      });
    }

    configure();
    reducedMotion.addEventListener("change", configure);
    return () => {
      reducedMotion.removeEventListener("change", configure);
      scroll?.destroy();
    };
  }, []);

  return null;
}
