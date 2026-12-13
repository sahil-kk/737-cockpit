import type { Metadata } from "next";
import "./globals.css";
import { bodyFont, dataFont, panelFont } from "./fonts";

const DESCRIPTION =
  "A fully interactive Boeing 737NG-style cockpit simulator that runs in your browser. Start from cold and dark: power up, start the APU, align the IRS and start both engines. Free, no install.";

export const metadata: Metadata = {
  metadataBase: new URL("https://737-cockpit.vercel.app"),
  title: "737 Cockpit Simulator",
  description: DESCRIPTION,
  applicationName: "737 Cockpit Simulator",
  keywords: ["737", "Boeing 737NG", "cockpit", "flight simulator", "browser", "cold and dark", "flight deck", "WebGL"],
  openGraph: {
    type: "website",
    url: "/",
    siteName: "737 Cockpit Simulator",
    title: "737 Cockpit Simulator: a 737 flight deck in your browser",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "737 Cockpit Simulator: a 737 flight deck in your browser",
    description: DESCRIPTION,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${bodyFont.variable} ${dataFont.variable} ${panelFont.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-ink text-paper">{children}</body>
    </html>
  );
}
