"use client";

import { useState } from "react";
import { CrewSelect } from "@/components/game/CrewSelect";
import { CockpitScene } from "@/cockpit/CockpitScene";
import { WebGLGate } from "@/components/site/WebGLGate";
import type { CrewSeat } from "@/camera/CockpitCamera";

export default function PlayPage() {
  const [seat, setSeat] = useState<CrewSeat | null>(null);

  return (
    <WebGLGate>
      {seat ? <CockpitScene seat={seat} onSelectView={setSeat} /> : <CrewSelect onSelect={setSeat} />}
    </WebGLGate>
  );
}
