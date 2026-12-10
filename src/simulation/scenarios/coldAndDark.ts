import type { AircraftState } from "@/simulation/AircraftState";

export interface ChecklistStep {
  id: string;
  label: string;
  isComplete: (state: AircraftState) => boolean;
}

export const coldAndDarkChecklist: ChecklistStep[] = [
  { id: "battery-on", label: "BATTERY switch ON", isComplete: (s) => s.electrical.batteryOn },
  { id: "beacon-on", label: "BEACON light ON", isComplete: (s) => s.lighting.beaconOn },
  { id: "apu-start", label: "APU switch START", isComplete: (s) => s.electrical.apuSwitchOn },
  { id: "apu-online", label: "APU generator ONLINE", isComplete: (s) => s.electrical.apuGeneratorOn || s.electrical.apuGenerator2On },
];

export interface ChecklistProgress {
  completedCount: number;
  total: number;
  done: boolean;
}

export function checklistProgress(
  state: AircraftState,
  checklist: ChecklistStep[] = coldAndDarkChecklist,
): ChecklistProgress {
  const completedCount = checklist.filter((step) => step.isComplete(state)).length;
  return { completedCount, total: checklist.length, done: completedCount === checklist.length };
}
