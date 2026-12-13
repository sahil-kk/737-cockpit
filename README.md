<div align="center">

# ✈️ 737 Cockpit

**A Boeing 737NG-style flight deck you can power up from cold and dark, entirely in your browser.**

Hundreds of working switches, lights and displays, backed by real aircraft-system logic.

![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)
![React Three Fiber](https://img.shields.io/badge/React_Three_Fiber-9-61dafb?logo=react&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-0.185-049ef4?logo=threedotjs)
![Blender](https://img.shields.io/badge/Models-Blender-e87d0d?logo=blender&logoColor=white)
![Tests](https://img.shields.io/badge/tests-406_passing-2ea44f)

### [▶ Try it live — 737-cockpit.vercel.app](https://737-cockpit.vercel.app)

<img src="docs/images/cockpit-centre.jpg" alt="The flight deck at the gate: overhead panel, glareshield, main panel, yokes and pedestal" width="900">

</div>

## What it is

A cockpit and systems trainer rather than a flight simulator: the aircraft sits at the
gate and everything happens on the flight deck. Every panel is modelled in Blender,
and every switch you click drives a simulated system.

| | |
|---|---|
| ⚡ **Electrical** | Battery, ground power, APU and engine generators, transfer buses, TR units, load shedding |
| ⛽ **Fuel & engines** | Pumps, crossfeed, APU fuel burn, starter-driven engine start, realistic spool-up |
| 🔥 **Fire protection** | Detection loops, overheat and fault tests, locked handles, two-shot extinguishers, fire bell |
| 🧭 **Navigation** | Latitude-dependent IRS alignment with CDU position entry, MCP, EFIS, radios, transponder |
| 🛫 **Flight controls** | Yokes, rudder pedals, split stab-trim switches, autopilot trim and disconnect |
| 🚪 **Cabin** | Door sensors, flight-deck door lock with emergency access, cabin/ground calls, oxygen, recorders |
| 🎓 **Instructor station** | Inject fires, faults, open doors and incoming calls, or set the aircraft's position |

<p align="center">
  <img src="assets/blender/inspection/front-captain-powered.png" alt="Captain's view of the powered main panel" width="49%">
  <img src="assets/blender/inspection/captain-overhead-after.png" alt="Overhead panel" width="49%">
</p>

## Quick start

```bash
npm ci
npm run dev
```

Open <http://localhost:3000>, press **Play** and pick a seat.

| Input | Action |
|---|---|
| Mouse | Look around · hold **Alt** to keep the view still |
| Click / Shift-click | Operate a control / step it back |
| Wheel | Zoom |
| W S · A D · Q E | Pitch · roll · rudder |
| PgUp / PgDn | Stabilizer trim |
| **GRAPHICS** button (top right) | HIGH: sun shadows, ambient occlusion, glow · LOW: faster, for slower machines |
| **TIME** button (top right) | DAY · DUSK · NIGHT (panel backlighting follows the PANEL knob) |
| Crew oxygen masks | Click the mask box on your side wall to don / stow; the aft overhead OXYGEN gauge shows bottle pressure |
| Dome light (ceiling, behind the seats) | Click: OFF · DIM · BRIGHT. Pedestal FLOOD and PANEL knobs light the pedestal. All need battery power; NIGHT starts with dome DIM and flood 4/10 |

### Cold-and-dark to engines running

1. **BAT** on → APU switch to **START** → after about 60 s, click **both APU GEN** switches to ON (one per bus). Like GEN 1/2 they spring back to neutral; Shift-click commands OFF.
2. **APU BLEED** on → engine start switch to **GRD**.
3. At 20 % N2, start lever to **IDLE** → the engine reaches idle in about 45 s.
4. **IRS** selectors to **NAV**, type `N4727W12218` into the CDU and press **INIT REF**.

## Project layout

```
src/simulation/   pure aircraft-system models (electrical, fuel, fire, IRS, …)
src/store/        zustand store and the simulation tick
src/cockpit/      React Three Fiber scene, panels and control bindings
scripts/blender/  Python that builds the GLB models in public/models/
docs/             design notes, audits and the detailed operating guide
```

## Testing

```bash
npm run check                    # unit tests, sequences, typecheck, lint, build
npm run test:browser-sequences   # live click-through audit (needs npm run dev)
```

## Status: public beta

A ground-operations trainer: the aircraft stays parked at the gate.

**Not simulated yet**
- No flight model, navigation database or FMC guidance (always on the ground)
- Autopilot and flight-director modes light up but do not fly the aircraft
- Radios and the transponder tune, but receive no signals or idents
- Some EFIS buttons, dimmers and test switches are visual only
- Sounds are synthesized, not recordings of the real aircraft
- Panel sizes come from home-cockpit builder measurements; some details are set by eye

Corrections from pilots and engineers are welcome: please
[open an issue](https://github.com/sahil-kk/737-cockpit/issues). Desktop browsers only
for now (mouse and keyboard; no touch controls). See
[`docs/operating-guide.md`](docs/operating-guide.md) and
[`docs/systems-realism-pass.md`](docs/systems-realism-pass.md) for the details.

## Disclaimer

Independent fan project for entertainment and familiarisation. Not affiliated with,
endorsed by or sponsored by The Boeing Company; "Boeing" and "737" are used only to
describe the aircraft type that is modelled. **Not for real-world flight training or
operational use.** Model credits: [`public/models/ATTRIBUTION.md`](public/models/ATTRIBUTION.md).
