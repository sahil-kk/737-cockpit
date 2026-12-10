import sharp from 'sharp';
import { readdir } from 'node:fs/promises';
const reference='assets/references/centre-console/Seat';
const output='assets/blender/inspection/seat-airframe';
const files=(await readdir(reference)).filter(f=>f.endsWith('.png')).sort();
const views=['front-left','front','front-right','side','rear','rear-right'];
for (const [i,view] of views.entries()) {
  const tiles=await Promise.all([`${reference}/${files[i]}`,`${output}/seat-${view}.png`]
    .map(file=>sharp(file).resize(650,850,{fit:'contain',background:'#20343e'}).png().toBuffer()));
  const title=Buffer.from(`<svg width="1300" height="45"><rect width="1300" height="45" fill="#152027"/><text x="25" y="29" fill="white" font-size="19">USER REFERENCE — ${view}</text><text x="675" y="29" fill="white" font-size="19">AUTHORED SEAT — proportions inferred</text></svg>`);
  await sharp({create:{width:1300,height:895,channels:3,background:'#20343e'}})
    .composite([{input:title,left:0,top:0},...tiles.map((input,j)=>({input,left:j*650,top:45}))])
    .png().toFile(`${output}/compare-seat-${view}.png`);
}
console.log('Wrote six user-reference seat comparisons');
