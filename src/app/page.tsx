import Link from "next/link";

const MENU_ITEMS = [
  { label: "PLAY", href: "/play", enabled: true },
  { label: "SCENARIOS", href: "#", enabled: false },
  { label: "SETTINGS", href: "#", enabled: false },
  { label: "ABOUT", href: "#", enabled: false },
] as const;

/** Models the flight deck loads (see the useGLTF calls under src/cockpit).
 * Prefetched while the visitor is on this page, so pressing PLAY finds most
 * of the download already in the browser cache. */
const COCKPIT_MODELS = [
  'reference-overhead', 'fuel-pump-reference', 'front-panel', 'cockpit-shell',
  'overhead-systems', 'flight-controls', 'throttle-quadrant', 'centre-cdu',
] as const;

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 bg-slate-950 text-white">
      {COCKPIT_MODELS.map((name) => (
        <link key={name} rel="prefetch" href={`/models/${name}.glb`} as="fetch" crossOrigin="anonymous" />
      ))}
      <h1 className="text-4xl font-semibold tracking-wide">737 COCKPIT</h1>
      <nav className="flex flex-col gap-3">
        {MENU_ITEMS.map((item) =>
          item.enabled ? (
            <Link
              key={item.label}
              href={item.href}
              className="rounded-md bg-blue-600 px-10 py-3 text-center font-mono tracking-widest hover:bg-blue-500"
            >
              {item.label}
            </Link>
          ) : (
            <span
              key={item.label}
              className="cursor-not-allowed rounded-md bg-slate-800 px-10 py-3 text-center font-mono tracking-widest text-slate-500"
            >
              {item.label}
            </span>
          ),
        )}
      </nav>
    </main>
  );
}
