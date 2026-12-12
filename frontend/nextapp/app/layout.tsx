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
            const params = new URLSearchParams(location.search);
            if (params.has("f") || params.has("edit")) {
              document.documentElement.dataset.formLoading = "true";
            }
            if (params.has("f")) return;
            let mode;
            try { mode = localStorage.getItem("arcform-mode"); } catch {}
            document.documentElement.dataset.mode = mode === "dark" ? "dark" : "light";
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
