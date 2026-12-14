import { FlightControls } from "@/cockpit/FlightControls";
import { CockpitShell } from "@/cockpit/CockpitShell";
import { CockpitFurnishings } from "@/cockpit/CockpitFurnishings";
import { ReferenceOverhead } from "@/cockpit/panels/ReferenceOverhead";
import { SystemPanels } from '@/cockpit/panels/SystemPanels';
import { FrontPanel } from '@/cockpit/panels/FrontPanel';
import { CentreCdu } from '@/cockpit/panels/CentreCdu';
import { AftOverhead, AftOverheadTray } from '@/cockpit/panels/AftOverhead';
import { AftOxygen } from '@/cockpit/panels/AftOxygen';
import { useAircraftStore } from '@/store/aircraftStore';
import { CockpitEnvironment } from "@/cockpit/CockpitEnvironment";
import { useMemo } from "react";
import * as THREE from "three";
import { useTimeLighting } from '@/cockpit/timeOfDay';
import { usePedestalFlood } from '@/cockpit/deckLighting';
import { FRONT_POSITION, FRONT_SCALE, FLIGHT_CONTROL_POSITION, FLIGHT_CONTROL_SCALE } from './homebuilderPlacement';

/** Panel flood lights under the glareshield lip: narrow warm cones aimed down
 * at the main panel, so they light the instruments and not the roof. */
function GlareshieldFloods({ intensity }: { intensity: number }) {
  const targets = useMemo(() => [-.45, 0, .45].map(x => {
    const t = new THREE.Object3D(); t.position.set(x, .78, -.05); return t;
  }), []);
  return <>{targets.map((target, i) => <group key={i}>
    <primitive object={target} />
    <spotLight position={[target.position.x, 1.16, -.16]} target={target} angle={.75} penumbra={.8}
      distance={1.2} decay={2} intensity={intensity} color="#ffd9a6" />
  </group>)}</>;
}

/** Pedestal flood (PEDESTAL FLOOD knob): a wide warm spot from the overhead's
 * aft edge down onto the pedestal. Position and spread by eye. */
function PedestalFlood() {
  const level = usePedestalFlood();
  const target = useMemo(() => { const t = new THREE.Object3D(); t.position.set(0, .72, -.75); return t; }, []);
  if (level <= 0) return null;
  return <group>
    <primitive object={target} />
    <spotLight position={[0, 1.42, -.62]} target={target} angle={.62} penumbra={.7}
      distance={1.6} decay={2} intensity={level * 1.6} color="#ffe2b6" />
  </group>;
}

export function Cockpit() {
  const brightness = useAircraftStore((s) => s.instruments.panelBrightness);
  const { ambient, hemisphere, interiorFill: fill, darkness } = useTimeLighting();
  // Glareshield flood lights wash the main panel after dark (PANEL knob).
  const flood = darkness * (.2 + brightness * .008);
  return (
    <group>
      <CockpitEnvironment intensity={.18 * Math.max(.15, fill)} />
      {/* Sky fill is soft and cool; contrast comes from the sun and shadows.
          Fill levels follow the time of day (timeOfDay.ts). */}
      <ambientLight intensity={ambient} />
      <hemisphereLight args={[hemisphere.sky, hemisphere.ground, hemisphere.intensity]} />
      {/* The daylight key (sun) and its shadows live in CockpitGraphics. */}
      {/* Neutral bounced daylight on crew-facing instrument surfaces. The
          exterior-facing key alone left the MIP black despite grey paint. */}
      <directionalLight position={[0, 1.4, -1.2]} intensity={0.85 * fill} color="#fffaf2" />
      <pointLight position={[0, 3, 0]} intensity={0.8 * fill} decay={2} />
      <pointLight position={[0, 1.3, 0.9]} intensity={0.008 + brightness * .0004} decay={2} />
      {/* Fill from the crew-facing side, not behind the panel where nearby
          lights overexposed bevels while leaving the engraved faces dark. */}
      <pointLight position={[0, 1.22, 0.30]} intensity={0.12 * fill} decay={2} color="#fff8ee" />
      <pointLight position={[0.3, 1.25, 0.30]} intensity={0.05 * fill} decay={2} color="#fff8ee" />
      <pointLight position={[-0.3, 1.25, 0.30]} intensity={0.05 * fill} decay={2} color="#fff8ee" />
      {/* Daylight reaching the aft overhead from the side windows: without it the
          IRS/oxygen modules sat in near-black shade compared with the forward panel. */}
      <pointLight position={[0, 1.26, -0.98]} intensity={0.3 * fill} decay={2} color="#fff8ee" />
      {/* Bounced cabin daylight onto the glareshield panels (MCP, EFIS): the
          glareshield crown shades them from the sun, and without this fill they
          rendered at about a third of the reference render's brightness. */}
      <pointLight position={[0, 1.2, -0.42]} intensity={0.42 * fill} decay={2} color="#fff6ea" />
      {darkness > 0 && <GlareshieldFloods intensity={flood} />}
      <PedestalFlood />

      {/* No Suspense here: the models suspend the scene-level boundary, so the
          loading screen stays up until every panel is in place. */}
      <>
        <CockpitShell />
        <CockpitFurnishings />
        <AftOverheadTray />
        <AftOverhead />
        <AftOxygen />
        <group position={FLIGHT_CONTROL_POSITION} scale={FLIGHT_CONTROL_SCALE}><FlightControls /></group>
        <ReferenceOverhead />
        <SystemPanels />
        <group position={FRONT_POSITION} scale={FRONT_SCALE}><FrontPanel /></group>
        <CentreCdu />
      </>
    </group>
  );
}
