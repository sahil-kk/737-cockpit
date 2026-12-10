"use client";

import { useEffect } from "react";
import { useAircraftStore } from "@/store/aircraftStore";
import { keyboardPilotInputs, PILOT_KEYS } from "./pilotKeyBindings";

export function PilotKeyboard() {
  const setPilotInputs = useAircraftStore((state) => state.setPilotInputs);
  const setYokeTrim = useAircraftStore((state) => state.setYokeTrim);

  useEffect(() => {
    const pressed = new Set<string>();
    let trim = 0;
    const update = () => {
      setPilotInputs(keyboardPilotInputs(pressed));
      // PgUp/PgDn is the captain's thumb moving both split trim switches together.
      const next = Number(pressed.has('PageUp')) - Number(pressed.has('PageDown'));
      if (next === trim) return;
      trim = next;
      setYokeTrim('captain', 0, next); setYokeTrim('captain', 1, next);
    };
    const down = (event: KeyboardEvent) => {
      if (!(PILOT_KEYS.has(event.code) || ['PageUp', 'PageDown'].includes(event.code)) || event.altKey || event.ctrlKey || event.metaKey ||
          event.target instanceof HTMLElement && event.target.closest("input, textarea, [contenteditable]")) return;
      event.preventDefault();
      pressed.add(event.code);
      update();
    };
    const up = (event: KeyboardEvent) => {
      if (!pressed.delete(event.code)) return;
      event.preventDefault();
      update();
    };
    const clear = () => { pressed.clear(); update(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", clear);
    return () => {
      clear();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
    };
  }, [setPilotInputs, setYokeTrim]);
  return null;
}
