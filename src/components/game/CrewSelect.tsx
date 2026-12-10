"use client";

import type { CrewSeat } from "@/camera/CockpitCamera";

export function CrewSelect({ onSelect }: { onSelect: (seat: CrewSeat) => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 bg-slate-950 text-white">
      <h1 className="text-2xl font-semibold tracking-wide">SELECT COCKPIT VIEW</h1>
      <div className="flex flex-wrap justify-center gap-4">
        <button
          onClick={() => onSelect("captain")}
          className="rounded-md bg-blue-600 px-8 py-3 font-mono tracking-widest hover:bg-blue-500"
        >
          CAPTAIN
        </button>
        <button
          onClick={() => onSelect("centre")}
          className="rounded-md bg-slate-700 px-8 py-3 font-mono tracking-widest hover:bg-slate-600"
        >
          CENTRE (DEV)
        </button>
        <button
          onClick={() => onSelect("fo")}
          className="rounded-md bg-blue-600 px-8 py-3 font-mono tracking-widest hover:bg-blue-500"
        >
          FIRST OFFICER
        </button>
      </div>
    </main>
  );
}
