/** Side-by-side evidence from real browser captures; run after browser-smoke. */
import sharp from 'sharp';

const dir = 'assets/blender/inspection/';
async function comparison(rows, output) {
  const composites = [];
  for (let row = 0; row < rows.length; row++) {
    for (let col = 0; col < 2; col++) {
      const [label, file] = rows[row][col];
      const image = await sharp(file).resize(800, 460, { fit: 'contain', background: '#202426' }).png().toBuffer();
      const caption = Buffer.from(`<svg width="800" height="40"><rect width="800" height="40" fill="#202426"/><text x="18" y="27" fill="white" font-size="18">${label}</text></svg>`);
      composites.push({ input: caption, left: col*800, top: row*500 });
      composites.push({ input: image, left: col*800, top: row*500+40 });
    }
  }
  await sharp({ create: { width: 1600, height: rows.length*500, channels: 3, background: '#202426' } })
    .composite(composites).png().toFile(dir+output);
}
await comparison([
  [['Old enclosure — captain camera', dir+'shell-before-captain-forward.png'],
   ['Rebuilt enclosure — same captain camera', dir+'shell-after-captain-forward.png']],
], 'shell-before-after.png');
await comparison([
  [['Real 737-700 forward window — my737NG', 'assets/references/airframe/737-700-forward-window.jpg'],
   ['Browser — rebuilt windshield and joined sill', dir+'shell-after-captain-forward.png']],
  [['Real 737-700 roof — my737NG', 'assets/references/airframe/737-700-roof-sidewall.jpg'],
   ['Browser — roof/escape-rope/speaker inspection', dir+'shell-roof-detail.png']],
], 'shell-reference-comparison.png');
console.log('Wrote shell-before-after.png and shell-reference-comparison.png (different photographic viewpoints, not dimensional proofs)');
