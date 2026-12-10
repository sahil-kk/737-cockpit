import sharp from 'sharp';

const dir = 'assets/blender/inspection/';
const rows = [
  [['Before — centre view, power off', dir+'front-panel-colour-before.png'],
   ['After — same camera, power off', dir+'front-panel-colour-after.png']],
  [['Real ATA 737-800 — photographed colour reference', 'assets/references/centre-console/737-800-ata.jpg'],
   ['Browser — revised paint with powered displays', dir+'front-panel-colour-powered.png']],
];
const layers = [];
for (let row = 0; row < rows.length; row++) for (let col = 0; col < 2; col++) {
  const [label, file] = rows[row][col];
  const input = await sharp(file).resize(800, 460, { fit: 'contain', background: '#202426' }).png().toBuffer();
  const caption = Buffer.from(`<svg width="800" height="40"><rect width="800" height="40" fill="#202426"/><text x="16" y="27" fill="white" font-size="17">${label}</text></svg>`);
  layers.push({ input: caption, left: col*800, top: row*500 }, { input, left: col*800, top: row*500+40 });
}
await sharp({ create: { width: 1600, height: 1000, channels: 3, background: '#202426' } })
  .composite(layers).png().toFile(dir+'front-panel-colour-comparison.png');
console.log('Wrote front-panel-colour-comparison.png');
