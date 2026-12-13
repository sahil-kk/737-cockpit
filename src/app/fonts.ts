import { Jost } from "next/font/google";

/** Futura-style lettering for canvas-drawn panel faces: the real 737 lightplate
 * legends use a Futura-like geometric sans. */
export const panelFont = Jost({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-panel" });
