import { IBM_Plex_Mono, IBM_Plex_Sans, Jost } from "next/font/google";

/** Futura-style lettering: the real 737 lightplate legends use a Futura-like
 * geometric sans. Used for canvas panel faces and site headings. */
export const panelFont = Jost({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-panel" });

/** Site body text and instrument-style data (ui-ux-pro-max "Developer Mono"
 * pairing: technical, precise, high legibility). */
export const bodyFont = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-body" });
export const dataFont = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-data" });
