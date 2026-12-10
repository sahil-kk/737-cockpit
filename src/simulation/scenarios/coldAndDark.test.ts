import { describe, it, expect } from "vitest";
import { checklistProgress, coldAndDarkChecklist } from "./coldAndDark";
import { initialAircraftState } from "@/simulation/AircraftState";

describe("checklistProgress", () => {
  it("reports nothing complete for the cold & dark initial state", () => {
    const progress = checklistProgress(initialAircraftState);
    expect(progress).toEqual({ completedCount: 0, total: coldAndDarkChecklist.length, done: false });
  });

  it("counts completed steps as electrical state comes online", () => {
    const state = {
      ...initialAircraftState,
      electrical: { ...initialAircraftState.electrical, batteryOn: true, apuSwitchOn: true },
    };
    const progress = checklistProgress(state);
    expect(progress.completedCount).toBe(2);
    expect(progress.done).toBe(false);
  });

  it("is done once every step is satisfied", () => {
    const state = {
      ...initialAircraftState,
      electrical: {
        ...initialAircraftState.electrical,
        batteryOn: true,
        apuSwitchOn: true,
        apuGeneratorOn: true,
      },
      lighting: { ...initialAircraftState.lighting, beaconOn: true },
    };
    expect(checklistProgress(state).done).toBe(true);
  });
});
