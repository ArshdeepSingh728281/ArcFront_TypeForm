import "lenis/dist/lenis.css";
import "./globals.css";
import { SmoothScroll } from "./components/SmoothScroll";
export const metadata = {
  title: "Arcform | Form builder",
  icons: { icon: "/mark.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
          (function () {
            if (new URLSearchParams(location.search).has("f")) return;
            let mode;
            try { mode = localStorage.getItem("arcform-mode"); } catch {}
            document.documentElement.dataset.mode = mode === "dark" || mode === "light"
              ? mode : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
          })();
        `,
          }}
        />
      </head>
      <body>
        <SmoothScroll />
        {children}
      </body>
    </html>
  );
}
