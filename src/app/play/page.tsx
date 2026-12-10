"use client";

import { useState } from "react";
import { CrewSelect } from "@/components/game/CrewSelect";
import { CockpitScene } from "@/cockpit/CockpitScene";
import type { CrewSeat } from "@/camera/CockpitCamera";

export default function PlayPage() {
  const [seat, setSeat] = useState<CrewSeat | null>(null);

  if (!seat) {
    return <CrewSelect onSelect={setSeat} />;
  }

  return <CockpitScene seat={seat} onSelectView={setSeat} />;
}
