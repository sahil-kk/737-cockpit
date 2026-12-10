import { Suspense } from "react";
import { FlightControls } from "@/cockpit/FlightControls";
import { CockpitShell } from "@/cockpit/CockpitShell";
import { CockpitFurnishings } from "@/cockpit/CockpitFurnishings";
import { ReferenceOverhead } from "@/cockpit/panels/ReferenceOverhead";
import { SystemPanels } from '@/cockpit/panels/SystemPanels';
import { FrontPanel } from '@/cockpit/panels/FrontPanel';
import { CentreCdu } from '@/cockpit/panels/CentreCdu';
import { AftOverhead } from '@/cockpit/panels/AftOverhead';
import { AftOxygen } from '@/cockpit/panels/AftOxygen';
import { useAircraftStore } from '@/store/aircraftStore';
import { CockpitEnvironment } from "@/cockpit/CockpitEnvironment";
import { FRONT_POSITION, FRONT_SCALE, FLIGHT_CONTROL_POSITION, FLIGHT_CONTROL_SCALE } from './homebuilderPlacement';

export function Cockpit() {
  const brightness = useAircraftStore((s) => s.instruments.panelBrightness);
  return (
    <group>
      <CockpitEnvironment />
      <ambientLight intensity={0.4} />
      <hemisphereLight args={["#b9c8d4", "#2a2622", 0.45]} />
      {/* Daylight through the windshield: warm key from forward and above. */}
      <directionalLight position={[0.6, 2.2, 1.8]} intensity={1.7} color="#fff4e2" />
      {/* Neutral bounced daylight on crew-facing instrument surfaces. The
          exterior-facing key alone left the MIP black despite grey paint. */}
      <directionalLight position={[0, 1.4, -1.2]} intensity={0.85} color="#fffaf2" />
      <pointLight position={[0, 3, 0]} intensity={0.8} decay={2} />
      <pointLight position={[0, 1.3, 0.9]} intensity={0.008 + brightness * .0004} decay={2} />
      {/* Fill from the crew-facing side, not behind the panel where nearby
          lights overexposed bevels while leaving the engraved faces dark. */}
      <pointLight position={[0, 1.22, 0.30]} intensity={0.12} decay={2} color="#fff8ee" />
      <pointLight position={[0.3, 1.25, 0.30]} intensity={0.05} decay={2} color="#fff8ee" />
      <pointLight position={[-0.3, 1.25, 0.30]} intensity={0.05} decay={2} color="#fff8ee" />

      <Suspense fallback={null}>
        <CockpitShell />
        <CockpitFurnishings />
        <AftOverhead />
        <AftOxygen />
        <group position={FLIGHT_CONTROL_POSITION} scale={FLIGHT_CONTROL_SCALE}><FlightControls /></group>
        <ReferenceOverhead />
        <SystemPanels />
        <group position={FRONT_POSITION} scale={FRONT_SCALE}><FrontPanel /></group>
        <CentreCdu />
      </Suspense>
    </group>
  );
}
