/** Shown only on touch-first or narrow screens (CSS media queries, so it is
 * right on the first paint with no client code): the cockpit is driven by a
 * mouse and keyboard and has no touch controls yet. */
export function DesktopNotice() {
  return (
    <p
      role="note"
      className="hidden max-w-xl rounded-md border border-amber-400/40 bg-amber-950/60 px-4 py-3 text-sm text-amber-200 max-md:block pointer-coarse:block"
    >
      Best on a desktop or laptop. The cockpit uses a mouse and keyboard and has no touch controls yet,
      so on a phone or tablet you will not be able to look around.
    </p>
  );
}
