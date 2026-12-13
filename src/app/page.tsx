import Link from "next/link";
import { Disclaimer, REPO_URL, ISSUES_URL } from "@/components/site/Disclaimer";
import { DesktopNotice } from "@/components/site/DesktopNotice";

/** Models the flight deck loads (see the useGLTF calls under src/cockpit).
 * Prefetched while the visitor is on this page, so pressing PLAY finds most
 * of the download already in the browser cache. */
const COCKPIT_MODELS = [
  'reference-overhead', 'fuel-pump-reference', 'front-panel', 'cockpit-shell',
  'overhead-systems', 'flight-controls', 'throttle-quadrant', 'centre-cdu',
] as const;

const SIMULATED = [
  "Electrical: battery, ground power, APU and engine generators, transfer buses, TR units, load shedding",
  "APU: 60-second start, fuel burn, EGT, protective shutdown",
  "Engines: ground start with starter, start levers and spool-up to idle",
  "Fuel: pumps, crossfeed and suction feed",
  "Bleed air and packs, hydraulics, oxygen, doors, calls and recorders",
  "Fire protection: detection loops, tests, fire handles, extinguisher bottles, fire bell",
  "IRS alignment timed by latitude, with position entry on the CDU",
  "Instructor station to inject fires, faults, door warnings and calls",
] as const;

const NOT_SIMULATED = [
  "No flight model: the aircraft stays parked at the gate (always on the ground)",
  "Autopilot and flight-director modes light up but do not fly the aircraft",
  "Radios and the transponder tune, but receive no signals or idents",
  "Some EFIS buttons, dimmers and test switches are visual only",
  "Sounds are synthesized, not recordings of the real aircraft",
  "Panel sizes come from home-cockpit builder measurements; some details are set by eye",
] as const;

const COLD_START = [
  "Battery on, ground power on",
  "IRS selectors to NAV",
  "APU start (about 60 s), then both APU generators on",
  "Ground power off, APU bleed on, packs off",
  "Engine 2 start switch to GRD, start lever to IDLE at about 20% N2",
  "Repeat for engine 1, generators 1 and 2 on, APU off",
] as const;

const CONTROLS = [
  ["Mouse", "Look around (hold Alt to keep the view still)"],
  ["Click / Shift-click", "Operate a control / step it back"],
  ["Wheel", "Zoom"],
  ["W S · A D · Q E", "Pitch · roll · rudder"],
  ["PgUp / PgDn", "Stabilizer trim"],
] as const;

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col bg-slate-950 text-slate-100">
      {COCKPIT_MODELS.map((name) => (
        <link key={name} rel="prefetch" href={`/models/${name}.glb`} as="fetch" crossOrigin="anonymous" />
      ))}

      <section className="relative isolate overflow-hidden">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-cover bg-center opacity-45"
          style={{ backgroundImage: "url(/images/loading-cockpit.jpg)" }}
        />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-slate-950/40 via-slate-950/60 to-slate-950" />
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-6 px-6 pb-20 pt-24 text-center">
          <p className="rounded-full border border-amber-400/40 bg-amber-400/10 px-3 py-1 font-mono text-xs tracking-widest text-amber-300">
            FREE · RUNS IN YOUR BROWSER · PUBLIC BETA
          </p>
          <h1 className="text-4xl font-semibold tracking-wide sm:text-6xl">737 Cockpit Simulator</h1>
          <p className="max-w-2xl text-lg text-slate-300">
            A fully interactive Boeing 737NG-style flight deck. Start from cold and dark: power up the
            aircraft, start the APU, align the IRS and bring both engines to idle. No install, no account.
          </p>
          <DesktopNotice />
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/play"
              className="rounded-md bg-blue-600 px-12 py-3 font-mono text-lg tracking-widest hover:bg-blue-500"
            >
              PLAY
            </Link>
            <a
              href={REPO_URL}
              className="rounded-md border border-slate-600 px-6 py-3 font-mono tracking-widest text-slate-300 hover:border-slate-400 hover:text-white"
            >
              SOURCE ON GITHUB
            </a>
          </div>
          <p className="text-sm text-slate-400">
            Best in Chrome or Edge on a desktop or laptop with a mouse and keyboard. The first visit downloads about 55 MB of 3D models.
          </p>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-5xl gap-6 px-6 py-10 md:grid-cols-2">
        <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-6">
          <h2 className="mb-3 font-mono text-sm tracking-widest text-emerald-400">WHAT&apos;S SIMULATED</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-300">
            {SIMULATED.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-6">
          <h2 className="mb-3 font-mono text-sm tracking-widest text-amber-400">NOT SIMULATED (YET)</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-300">
            {NOT_SIMULATED.map((item) => <li key={item}>{item}</li>)}
          </ul>
          <p className="mt-4 text-xs text-slate-400">
            This is a beta. Spotted something wrong? Corrections from pilots and engineers are very welcome:{" "}
            <a href={ISSUES_URL} className="text-blue-400 underline hover:text-blue-300">open an issue</a>.
          </p>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-6">
          <h2 className="mb-3 font-mono text-sm tracking-widest text-sky-400">COLD AND DARK TO ENGINES RUNNING</h2>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-300">
            {COLD_START.map((step) => <li key={step}>{step}</li>)}
          </ol>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-6">
          <h2 className="mb-3 font-mono text-sm tracking-widest text-sky-400">CONTROLS</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            {CONTROLS.map(([key, action]) => (
              <div key={key} className="contents">
                <dt className="font-mono text-slate-200">{key}</dt>
                <dd className="text-slate-400">{action}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs text-slate-400">
            Top-right buttons switch seat, time of day (day, dusk, night) and graphics quality.
            Use LOW graphics on slower machines. At night, click a ceiling dome light (OFF, DIM, BRIGHT)
            and use the pedestal FLOOD and PANEL knobs; they need battery power.
          </p>
        </div>
      </section>

      <footer className="mt-auto border-t border-slate-800 px-6 py-6">
        <Disclaimer className="mx-auto max-w-4xl text-center text-xs text-slate-500" />
      </footer>
    </main>
  );
}
