"use client";

import type { CrewSeat } from "@/camera/CockpitCamera";
import { Disclaimer } from "@/components/site/Disclaimer";
import { DesktopNotice } from "@/components/site/DesktopNotice";

const SEATS = [
  ["captain", "CAPTAIN", "Left seat"],
  ["centre", "CENTRE", "Between the seats, best for the pedestal"],
  ["fo", "FIRST OFFICER", "Right seat"],
] as const;

export function CrewSelect({ onSelect }: { onSelect: (seat: CrewSeat) => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 bg-slate-950 px-6 text-white">
      <h1 className="text-2xl font-semibold tracking-wide">SELECT COCKPIT VIEW</h1>
      <DesktopNotice />
      <div className="flex flex-wrap justify-center gap-4">
        {SEATS.map(([seat, label, hint]) => (
          <button
            key={seat}
            onClick={() => onSelect(seat)}
            className="flex flex-col items-center gap-1 rounded-md bg-blue-600 px-8 py-3 hover:bg-blue-500"
          >
            <span className="font-mono tracking-widest">{label}</span>
            <span className="text-xs text-blue-100/80">{hint}</span>
          </button>
        ))}
      </div>
      <Disclaimer className="max-w-2xl text-center text-xs text-slate-500" />
    </main>
  );
}
