/** Reference/component/browser comparison; views are NOT measurement overlays. */
import sharp from 'sharp';
const out = 'assets/blender/inspection';
async function compare(name, images) {
  const tiles = await Promise.all(images.map(async ([file, crop]) => {
    let image = sharp(file);
    if (crop) image = image.extract(crop);
    return image.resize(600,600,{fit:'contain',background:'#202427'}).png().toBuffer();
  }));
  await sharp({create:{width:tiles.length*600,height:600,channels:3,background:'#202427'}})
    .composite(tiles.map((input,i)=>({input,left:i*600,top:0})))
    .png().toFile(`${out}/${name}.png`);
}
await compare('quadrant-reference-component-browser',[
  ['assets/references/centre-console/737-800-ata.jpg',{left:270,top:365,width:290,height:235}],
  [`${out}/quadrant-component-perspective.png`],
  [`${out}/quadrant-browser-perspective.png`,{left:580,top:360,width:410,height:280}],
]);
await compare('seat-reference-component-browser',[
  ['assets/references/centre-console/ipeco-seat-photo.jpg'],
  [`${out}/seat-component-perspective.png`],
  [`${out}/seat-browser-perspective.png`],
]);
console.log('Wrote quadrant and seat reference/component/browser comparisons');
