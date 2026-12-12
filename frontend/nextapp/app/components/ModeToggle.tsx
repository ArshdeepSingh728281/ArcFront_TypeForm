import { Moon, Sun } from "lucide-react";

export function ModeToggle() {
  function toggle() {
    const root = document.documentElement;
    const mode = root.dataset.mode === "dark" ? "light" : "dark";
    root.dataset.mode = mode;
    try {
      localStorage.setItem("arcform-mode", mode);
    } catch {
      // Storage may be disabled. The current page still switches immediately.
    }
  }

  return (
    <button type="button" className="modeToggle" onClick={toggle}>
      <span className="toDark" title="Switch to dark mode">
        <Moon />
        <span>Switch to dark mode</span>
      </span>
      <span className="toLight" title="Switch to light mode">
        <Sun />
        <span>Switch to light mode</span>
      </span>
    </button>
  );
}
