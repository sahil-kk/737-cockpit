import Image from "next/image";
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

/** Annunciator panel: lit = simulated, dark = not yet. */
const SYSTEMS: { name: string; detail: string; lit: boolean }[] = [
  { name: "ELEC", detail: "Battery, ground power, APU and engine generators, buses, TRUs, load shedding", lit: true },
  { name: "APU", detail: "60 s start, fuel burn, EGT, protective shutdown", lit: true },
  { name: "ENGINES", detail: "Ground start, start levers, N1 / N2 / EGT spool-up", lit: true },
  { name: "FUEL", detail: "Pumps, crossfeed, suction feed", lit: true },
  { name: "BLEED / PACKS", detail: "Bleeds, isolation valve, packs, duct pressure", lit: true },
  { name: "HYDRAULICS", detail: "Engine and electric pumps, systems A and B", lit: true },
  { name: "FIRE PROT", detail: "Detection loops, tests, fire handles, bottles, bell", lit: true },
  { name: "IRS", detail: "Latitude-timed alignment, position entry on the CDU", lit: true },
  { name: "OXYGEN", detail: "Crew bottle and masks, passenger generators", lit: true },
  { name: "INSTRUCTOR", detail: "Inject fires, faults, door warnings, calls", lit: true },
  { name: "FLIGHT MODEL", detail: "Parked at the gate: always on the ground", lit: false },
  { name: "AUTOFLIGHT", detail: "Modes light up but do not fly the aircraft", lit: false },
  { name: "RADIO NAV", detail: "Radios tune; no signals, idents or bearings", lit: false },
  { name: "AUDIO", detail: "Synthesized, not recordings of the aircraft", lit: false },
];

/** Cold-and-dark flow as verified in the simulator (project.md, section 3). */
const CHECKLIST: [string, string][] = [
  ["BATTERY", "ON"],
  ["GROUND POWER", "ON"],
  ["IRS MODE SELECTORS", "NAV"],
  ["APU", "START (≈60 s)"],
  ["APU GEN 1 AND 2", "ON"],
  ["GROUND POWER", "OFF"],
  ["APU BLEED", "ON"],
  ["PACKS", "OFF"],
  ["ENGINE 2 START SWITCH", "GRD"],
  ["START LEVER 2 (20% N2)", "IDLE"],
  ["ENGINE 1", "REPEAT"],
  ["GEN 1 AND 2", "ON"],
  ["APU", "OFF"],
];

const KEYS: { keys: string[]; join?: string; action: string }[] = [
  { keys: ["Mouse"], action: "Look around" },
  { keys: ["Alt"], action: "Hold to keep the view still" },
  { keys: ["Click"], action: "Operate a control" },
  { keys: ["Shift", "Click"], join: "+", action: "Step it back" },
  { keys: ["Wheel"], action: "Zoom" },
  { keys: ["W", "S"], action: "Pitch" },
  { keys: ["A", "D"], action: "Roll" },
  { keys: ["Q", "E"], action: "Rudder" },
  { keys: ["PgUp", "PgDn"], action: "Stabilizer trim" },
];

function Kbd({ children }: { children: string }) {
  return <kbd className="inline-flex min-w-7 items-center justify-center rounded-md border border-b-[3px] border-rule bg-panel-2 px-2 py-0.5 font-mono text-xs text-paper">{children}</kbd>;
}

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col bg-ink text-paper">
      {COCKPIT_MODELS.map((name) => (
        <link key={name} rel="prefetch" href={`/models/${name}.glb`} as="fetch" crossOrigin="anonymous" />
      ))}

      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <span className="whitespace-nowrap font-display text-lg tracking-wide">737<span className="mx-2 text-rule">/</span>FLIGHT DECK</span>
        <nav aria-label="Site" className="flex items-center gap-5 text-sm text-muted">
          <a href={REPO_URL} className="hover:text-paper">GitHub</a>
          <a href={ISSUES_URL} className="hidden hover:text-paper sm:inline">Report an issue</a>
          <span className="rounded border border-amber/40 px-2 py-0.5 font-mono text-[11px] tracking-widest text-amber">BETA</span>
        </nav>
      </header>

      <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-6 pb-16 pt-8 lg:grid-cols-[1.05fr_1fr] lg:pt-14">
        <div>
          <p className="mb-4 font-mono text-xs tracking-[0.2em] text-amber">BOEING 737NG · COLD AND DARK</p>
          <h1 className="font-display text-5xl leading-[1.04] tracking-tight sm:text-6xl">
            A working 737 flight deck, in your browser.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
            Power up a dark cockpit the way crews do: battery, APU, IRS alignment, engine start.
            Every switch you click drives a simulated aircraft system.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/play"
              className="group inline-flex items-center gap-3 rounded-lg bg-amber px-6 py-3.5 font-medium text-[#1a1204] transition-colors hover:bg-[#ffc24d]">
              Enter the flight deck
              <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                className="transition-transform group-hover:translate-x-0.5"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </Link>
            <a href={REPO_URL}
              className="inline-flex items-center rounded-lg border border-rule px-5 py-3.5 text-muted transition-colors hover:border-muted hover:text-paper">
              View source
            </a>
          </div>
          <p className="mt-5 font-mono text-xs text-muted">Free · desktop Chrome or Edge · ≈55 MB first load</p>
          <div className="mt-6"><DesktopNotice /></div>
        </div>
        <figure>
          <div className="overflow-hidden rounded-xl border border-rule bg-panel shadow-[0_30px_80px_-30px_rgba(0,0,0,.9)]">
            <Image src="/images/loading-cockpit.jpg" alt="The simulated 737 flight deck at the gate: overhead panel, main instrument panel and pedestal"
              width={1600} height={850} priority className="h-auto w-full" />
          </div>
          <figcaption className="mt-3 font-mono text-xs text-muted">Live render from the centre seat.</figcaption>
        </figure>
      </section>

      <section aria-labelledby="systems" className="border-t border-rule bg-panel/40">
        <div className="mx-auto w-full max-w-6xl px-6 py-16">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="systems" className="font-display text-3xl tracking-tight">What&apos;s lit is simulated.</h2>
              <p className="mt-2 max-w-xl text-muted">Read it like an annunciator panel. Dark lights are on the list, not in the sim yet.</p>
            </div>
            <p className="flex items-center gap-4 font-mono text-xs text-muted">
              <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm bg-lit shadow-[0_0_8px_var(--color-lit)]" />Simulated</span>
              <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm border border-rule bg-[#1d1f20]" />Not yet</span>
            </p>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {SYSTEMS.map(({ name, detail, lit }) => (
              <li key={name} className="rounded-md border border-[#202326] bg-[#08090a] p-1">
                <div className={`flex h-12 items-center justify-center rounded-[4px] border font-display text-sm tracking-[0.12em] ${lit
                  ? 'border-lit/60 text-lit [text-shadow:0_0_10px_rgb(125_255_160/.55)]'
                  : 'border-[#2a2d30] text-[#6e6a63]'}`}>{name}</div>
                <p className={`px-2 pb-2 pt-2.5 text-[13px] leading-snug ${lit ? 'text-muted' : 'text-[#8a867e]'}`}>{detail}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-6xl gap-12 px-6 py-16 lg:grid-cols-2">
        <div>
          <h2 className="font-display text-3xl tracking-tight">First time? Start cold and dark.</h2>
          <p className="mt-2 max-w-md text-muted">
            The aircraft starts with everything off. This flow brings both engines to idle in about five minutes.
          </p>
          <div className="mt-6 rounded-lg bg-paper p-5 font-mono text-[13px] text-[#16181a] shadow-[0_20px_50px_-25px_rgba(0,0,0,.9)]">
            <p className="mb-3 border-b-2 border-[#16181a] pb-2 font-display text-sm tracking-[0.12em]">COLD AND DARK · ENGINE START</p>
            <ol aria-label="Cold and dark to engines running">
              {CHECKLIST.map(([item, action], i) => (
                <li key={i} className="flex items-baseline gap-2 py-[3px]">
                  <span className="w-5 text-right text-[#6b6861]">{i + 1}</span>
                  <span>{item}</span>
                  <span aria-hidden className="mb-1 flex-1 border-b border-dotted border-[#8a867d]" />
                  <span className="font-medium">{action}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div>
          <h2 className="font-display text-3xl tracking-tight">Controls</h2>
          <p className="mt-2 max-w-md text-muted">Mouse and keyboard. The pointer changes over anything you can operate.</p>
          <dl className="mt-6 divide-y divide-rule rounded-lg border border-rule">
            {KEYS.map(({ keys, join = "/", action }) => (
              <div key={action} className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="flex items-center gap-1.5">{keys.map((k, i) => <span key={k} className="flex items-center gap-1.5">
                  {i > 0 && <span className="text-xs text-muted">{join}</span>}<Kbd>{k}</Kbd></span>)}</dt>
                <dd className="text-sm text-muted">{action}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-muted">
            In the cockpit, the top bar switches seat, time of day and graphics. At night, click a ceiling dome
            light and use the pedestal FLOOD and PANEL knobs (battery on).
          </p>
        </div>
      </section>

      <section className="border-t border-rule">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-6 px-6 py-12">
          <div>
            <h2 className="font-display text-2xl tracking-tight">Pilots and engineers: tell us what&apos;s wrong.</h2>
            <p className="mt-1 text-muted">It&apos;s a beta. Corrections to switch positions, legends and system logic help most.</p>
          </div>
          <a href={ISSUES_URL} className="rounded-lg border border-amber/50 px-5 py-3 text-amber transition-colors hover:bg-amber/10">Open an issue</a>
        </div>
      </section>

      <footer className="mt-auto border-t border-rule px-6 py-8">
        <Disclaimer className="mx-auto max-w-4xl text-center text-xs leading-relaxed text-muted" />
      </footer>
    </main>
  );
}
