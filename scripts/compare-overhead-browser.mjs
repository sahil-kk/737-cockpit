/** Compare every overhead sub-panel with a real Chrome/WebGL capture.
 * Capture first with SMOKE_OVERHEAD_AUDIT=1 SMOKE_FRONT_POWER=1.
 * Usage: node scripts/compare-overhead-browser.mjs [browser-screenshot.png]
 */
import sharp from 'sharp';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const screenshot = process.argv[2] ?? 'assets/blender/inspection/overhead-browser-audit-after.png';
const { crop } = JSON.parse(await readFile(screenshot + '.json', 'utf8'));
const out = 'assets/blender/inspection/overhead-segments';
await mkdir(out, { recursive: true });
const target = 'assets/references/overhead/full-overhead-target.png';
const targetSize = await sharp(target).metadata();
const actual = await sharp(screenshot).extract(crop).png().toBuffer();
const regions = [
  ['flight-controls', 0, 0, .22, .31],
  ['standby-hyd-alternate-flaps', .13, 0, .22, .28],
  ['navigation', 0, .31, .22, .46],
  ['display-transfer', 0, .46, .22, .55],
  ['fuel-temperature-valves', 0, .55, .22, .66],
  ['fuel-crossfeed-centre-pumps', 0, .66, .22, .79],
  ['fuel-main-pumps', 0, .79, .22, .90],
  ['electrical-meter', .22, .088, .45, .254],
  ['electrical-selectors-battery', .22, .254, .45, .40],
  ['standby-power-disconnects', .22, .40, .45, .55],
  ['ground-power', .22, .55, .45, .64],
  ['bus-transfer-generators', .22, .64, .45, .78],
  ['apu-egt-left-wiper', .22, .78, .45, .90],
  ['panel-lighting-lavatory', .45, .145, .55, .385],
  ['equipment-cooling', .45, .385, .55, .490],
  ['emergency-exit-lights', .45, .490, .55, .590],
  ['passenger-signs-calls', .45, .590, .55, .745],
  ['right-wiper', .45, .745, .55, .90],
  ['window-heat', .55, 0, .78, .12],
  ['probe-heat', .55, .12, .78, .22],
  ['anti-ice', .55, .22, .78, .36],
  ['hydraulic-pumps', .55, .36, .78, .486],
  ['door-annunciators', .55, .486, .78, .576],
  ['voice-recorder', .55, .576, .78, .662],
  ['cabin-pressure-gauges-horn', .55, .662, .78, .90],
  ['air-temperature-trim-air', .78, 0, 1, .213],
  ['cabin-temperature-selectors', .78, .213, 1, .30],
  ['pneumatic-recirc-duct-pressure', .78, .30, 1, .435],
  ['packs-isolation-bleed', .78, .435, 1, .60],
  ['pressurization', .78, .60, 1, .90],
  ['landing-runway-taxi-apu', 0, .90, .429, 1],
  ['engine-start-ignition', .429, .90, .71, 1],
  ['exterior-lighting', .71, .90, 1, 1],
];

function rect(width, height, [u0, v0, u1, v1]) {
  const left = Math.floor(u0 * width), top = Math.floor(v0 * height);
  return { left, top, width: Math.floor(u1 * width) - left, height: Math.floor(v1 * height) - top };
}
const tiles = [];
for (const [name, ...bounds] of regions) {
  const original = await sharp(target).extract(rect(targetSize.width, targetSize.height, bounds))
    .resize(600, 600, { fit: 'contain', background: '#202426' }).png().toBuffer();
  const rendered = await sharp(actual).extract(rect(crop.width, crop.height, bounds))
    .resize(600, 600, { fit: 'contain', background: '#202426' }).png().toBuffer();
  const title = Buffer.from(`<svg width="1200" height="50"><rect width="1200" height="50" fill="#202426"/><text x="20" y="30" fill="white" font-size="20">Original — ${name}</text><text x="620" y="30" fill="white" font-size="20">Browser render</text></svg>`);
  const file = path.join(out, name + '.png');
  await sharp({ create: { width: 1200, height: 650, channels: 3, background: '#202426' } })
    .composite([{ input: original, left: 0, top: 50 }, { input: rendered, left: 600, top: 50 },
      { input: title, left: 0, top: 0 }]).png().toFile(file);
  tiles.push(await sharp(file).resize(480, 260).png().toBuffer());
}
const rows = Math.ceil(tiles.length / 3);
await sharp({ create: { width: 1440, height: rows * 260, channels: 3, background: '#202426' } })
  .composite(tiles.map((input, i) => ({ input, left: (i % 3) * 480, top: Math.floor(i / 3) * 260 })))
  .png().toFile(path.join(out, 'all-segments.png'));
await sharp(actual).resize(900, 900, { fit: 'fill' }).png().toFile(path.join(out, 'browser-panel.png'));
await writeFile(path.join(out, 'regions.json'), JSON.stringify({ screenshot, crop, regions }, null, 2));
console.log(`Wrote ${regions.length} original/browser comparisons to ${out}`);
