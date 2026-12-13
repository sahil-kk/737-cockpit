"use client";

import Link from "next/link";
import type { CrewSeat } from "@/camera/CockpitCamera";
import { Disclaimer } from "@/components/site/Disclaimer";
import { DesktopNotice } from "@/components/site/DesktopNotice";

/** Each seat card shows the part of the deck that seat faces (a crop of the
 * same live render used on the home page). */
const SEATS: { seat: CrewSeat; code: string; label: string; hint: string; crop: string }[] = [
  { seat: "captain", code: "CPT", label: "Captain", hint: "Left seat. Overhead, main panel, captain's instruments.", crop: "4% 62%" },
  { seat: "centre", code: "CTR", label: "Centre", hint: "Between the seats. Best for the pedestal and the overhead.", crop: "50% 78%" },
  { seat: "fo", code: "F/O", label: "First officer", hint: "Right seat. Overhead air panels and the F/O instruments.", crop: "96% 62%" },
];

export function CrewSelect({ onSelect }: { onSelect: (seat: CrewSeat) => void }) {
  return (
    <main className="flex flex-1 flex-col bg-ink text-paper">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <Link href="/" className="whitespace-nowrap font-display text-lg tracking-wide hover:text-amber">
          737<span className="mx-2 text-rule">/</span>FLIGHT DECK
        </Link>
        <Link href="/" className="text-sm text-muted hover:text-paper">Back</Link>
      </header>
      <section className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 pb-10">
        <h1 className="font-display text-4xl tracking-tight sm:text-5xl">Choose your seat.</h1>
        <p className="mt-3 max-w-xl text-muted">You can switch seats at any time from the top bar without losing the aircraft&apos;s state.</p>
        <div className="mt-4"><DesktopNotice /></div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {SEATS.map(({ seat, code, label, hint, crop }) => (
            <button key={seat} type="button" onClick={() => onSelect(seat)}
              className="group flex flex-col overflow-hidden rounded-xl border border-rule bg-panel text-left transition-colors hover:border-amber/70 focus-visible:border-amber">
              <span aria-hidden className="block aspect-[4/3] bg-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                style={{ backgroundImage: "url(/images/loading-cockpit.jpg)", backgroundPosition: crop, backgroundSize: "auto 175%" }} />
              <span className="flex items-start justify-between gap-3 border-t border-rule p-4">
                <span>
                  <span className="block font-display text-xl">{label}</span>
                  <span className="mt-1 block text-sm leading-snug text-muted">{hint}</span>
                </span>
                <span className="rounded border border-rule px-2 py-0.5 font-mono text-xs text-muted group-hover:border-amber/60 group-hover:text-amber">{code}</span>
              </span>
            </button>
          ))}
        </div>
      </section>
      <footer className="border-t border-rule px-6 py-6">
        <Disclaimer className="mx-auto max-w-4xl text-center text-xs leading-relaxed text-muted" />
      </footer>
    </main>
  );
}
