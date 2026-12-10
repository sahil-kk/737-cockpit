import type { PilotInputs } from "@/simulation/systems/flightControls";

export const PILOT_KEYS = new Set(["KeyW", "KeyS", "KeyA", "KeyD", "KeyQ", "KeyE", "KeyZ", "KeyX"]);

/** Opposed keys cancel; releasing a key returns that input to neutral. */
export function keyboardPilotInputs(keys: ReadonlySet<string>): PilotInputs {
  const axis = (positive: string, negative: string) => Number(keys.has(positive)) - Number(keys.has(negative));
  return {
    pitch: axis("KeyS", "KeyW"),
    roll: axis("KeyD", "KeyA"),
    rudder: axis("KeyE", "KeyQ"),
    brakes: [Number(keys.has("KeyZ")), Number(keys.has("KeyX"))],
  };
}
