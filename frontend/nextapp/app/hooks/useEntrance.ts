import { useLayoutEffect, useRef } from "react";
import { gsap } from "gsap";

type Entrance =
  "workspace" | "editor" | "card" | "forward" | "back" | "ending" | "popup";

// Revert inline styles when a view changes, including during rapid navigation.
export function useEntrance<T extends HTMLElement>(
  view: Entrance,
  key?: string | number,
) {
  const ref = useRef<T>(null);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const timeline = gsap.timeline({
        defaults: {
          opacity: 0,
          ease: "power3.out",
          duration: 0.35,
          clearProps: "opacity,transform",
        },
      });
      switch (view) {
        case "workspace":
          timeline.from(root.querySelectorAll("h1, form, h2"), {
            y: 12,
            stagger: 0.035,
          });
          if (root.querySelector(".entry")) {
            timeline.from(
              root.querySelectorAll(".entry"),
              {
                y: 18,
                stagger: { amount: 0.14 },
              },
              0.07,
            );
          }
          break;
        case "editor":
          timeline
            .from(root.querySelectorAll("header, .left, .right"), {
              y: 8,
              stagger: 0.04,
            })
            .from(root.querySelector(".paper"), { scale: 0.985, y: 12 }, 0.04);
          break;
        case "card":
          timeline.from(root.children, { y: 10, duration: 0.22 });
          break;
        case "forward":
        case "back":
          timeline.from(root.querySelector(".slide"), {
            y: view === "back" ? -42 : 42,
            duration: 0.4,
          });
          break;
        case "ending":
          timeline.from(root.querySelectorAll(".slide > *"), {
            y: 16,
            stagger: 0.07,
          });
          break;
        case "popup":
          timeline.from(root, { scale: 0.97, y: 12, duration: 0.24 });
          break;
      }
    });
    return () => media.revert();
  }, [view, key]);

  return ref;
}
