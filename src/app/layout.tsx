import type { Metadata, Viewport } from "next";
import { Inter, Noto_Nastaliq_Urdu, Noto_Sans_Devanagari, Noto_Sans_Tamil } from "next/font/google";
import { Motion } from "@/components/ui/motion";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const devanagari = Noto_Sans_Devanagari({ variable: "--font-devanagari", subsets: ["devanagari"], weight: ["400", "500", "600", "700"], preload: false });
// Hindi, Tamil and Urdu fonts are not preloaded: the browser fetches one when a page has that script (each is 40-120 KB).
// Urdu books and chapter titles (Nastaliq script).
const urdu = Noto_Nastaliq_Urdu({ variable: "--font-urdu", subsets: ["arabic"], weight: ["400", "700"], preload: false });
const tamil = Noto_Sans_Tamil({ variable: "--font-tamil", subsets: ["tamil"], weight: ["400", "500", "600", "700"], preload: false });

export const metadata: Metadata = {
  title: "PeerED",
  description: "Teaching kits for CBSE Class 10 and 12 topics in English, Hindi and Tamil, grounded in the NCERT textbooks.",
};

export const viewport: Viewport = {
  viewportFit: "cover", // the tab bar pads itself for the home indicator
  themeColor: "#f4f6f9", // light; the theme toggle changes it with the page
};

/**
 * Applies the teacher's saved light/dark choice before the first paint, so the page never flashes the
 * wrong theme. With no saved choice the page is light, whatever the device setting.
 */
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("ptc-theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${devanagari.variable} ${tamil.variable} ${urdu.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        <Motion>{children}</Motion>
      </body>
    </html>
  );
}
