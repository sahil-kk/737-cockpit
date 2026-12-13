export const REPO_URL = "https://github.com/sahil-kk/737-cockpit";
export const ISSUES_URL = `${REPO_URL}/issues`;

/** Trademark and training disclaimer, shown on the home page and seat select. */
export function Disclaimer({ className = "" }: { className?: string }) {
  return (
    <p className={className}>
      Independent fan project for entertainment and familiarisation. Not affiliated with, endorsed by or
      sponsored by The Boeing Company; &quot;Boeing&quot; and &quot;737&quot; are used only to describe the aircraft
      type that is modelled. Not for real-world flight training or operational use: always follow your
      approved manuals and procedures. ·{" "}
      <a href={REPO_URL} className="underline hover:text-slate-300">Source code</a> ·{" "}
      <a href={ISSUES_URL} className="underline hover:text-slate-300">Feedback and bug reports</a>
    </p>
  );
}
