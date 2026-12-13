import type { Metadata, Viewport } from "next";
import { Albert_Sans, DM_Mono, Newsreader } from "next/font/google";
import { site } from "@/content/copy";
import "./globals.css";

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: "variable",
  axes: ["opsz"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});

const albertSans = Albert_Sans({
  subsets: ["latin"],
  weight: "variable",
  style: ["normal", "italic"],
  variable: "--font-albert-sans",
  display: "swap",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  style: ["normal", "italic"],
  variable: "--font-dm-mono",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: site.title,
  description: site.description,
  authors: [{ name: site.author }],
  openGraph: {
    title: site.title,
    description: site.description,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: site.title,
    description: site.description,
  },
};

export const viewport: Viewport = {
  themeColor: "#080C15",
  width: "device-width",
  initialScale: 1,
};

/**
 * Synchronous pre-paint boot script:
 * - marks JS enabled before first paint (zero scrollbar width jump)
 * - sets initial `data-surface="sky"` & `data-atmosphere="sky"`
 * - classifies local hour (or ?t=<ISO>) into dawn / day / dusk / night for zero-FOUC sky fallback
 * - restores repeat-visit preloader skip flag (`langit:seen`) and QA flags (?debug=1, ?offline=1)
 */
const bootScript = `(function(){var d=document.documentElement,s=location.search;d.setAttribute('data-js','');d.setAttribute('data-surface','sky');d.setAttribute('data-atmosphere','sky');var n=new Date(),tm=/[?&]t=([^&]+)/.exec(s),lt=false;if(tm){var p=Date.parse(decodeURIComponent(tm[1]));if(!isNaN(p)){n=new Date(p);lt=true}}var h=n.getHours()+n.getMinutes()/60;d.setAttribute('data-daypart',h<5.5?'night':h<7.2?'dawn':h<17.4?'day':h<19?'dusk':'night');if(lt)d.setAttribute('data-qa-time','1');if(lt||/[?&]offline=1(?:&|$)/.test(s))d.setAttribute('data-offline','1');if(/[?&]debug=1(?:&|$)/.test(s))d.setAttribute('data-debug','1');if(/[?&]motion=reduce(?:&|$)/.test(s)||window.matchMedia('(prefers-reduced-motion: reduce)').matches)d.setAttribute('data-motion','reduce');try{if(sessionStorage.getItem('langit:seen'))d.setAttribute('data-seen','1')}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${newsreader.variable} ${albertSans.variable} ${dmMono.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
