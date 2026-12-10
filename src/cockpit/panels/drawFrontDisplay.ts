import type { FrontPanelData } from './frontPanelData';

const WHITE = '#dce3df', GREEN = '#6ce88c', AMBER = '#ffc04d', MAGENTA = '#e775e5';

/** Procedural instrument graphics. Canvas coordinates are a 768-square DU. */
export function drawFrontDisplay(ctx: CanvasRenderingContext2D, name: string, d: FrontPanelData) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#010304'; ctx.fillRect(0, 0, w, h);
  const powered = name === 'standby' ? d.standbyPowered : name.startsWith('clock') ? d.clockPowered
    : /^(pfd|nd)/.test(name) ? name.endsWith('Right') ? d.foPowered : d.captainPowered : d.powered;
  if (!powered) return;
  ctx.save(); ctx.scale(w / 768, h / 768);
  ctx.textBaseline = 'middle'; ctx.lineWidth = 2;
  const text = (s: string, x: number, y: number, size = 23, color = WHITE, align: CanvasTextAlign = 'center') => {
    ctx.fillStyle = color; ctx.font = `${size}px monospace`; ctx.textAlign = align; ctx.fillText(s, x, y);
  };
  const line = (x1: number, y1: number, x2: number, y2: number, color = WHITE) => {
    ctx.strokeStyle = color; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  };
  const rect = (x: number, y: number, width: number, height: number, color = WHITE) => {
    ctx.strokeStyle = color; ctx.strokeRect(x, y, width, height);
  };
  const flag = (s: string, x: number, y: number, width = 115) => {
    rect(x-width/2,y-20,width,40,AMBER); text(s,x,y,24,AMBER);
  };
  const dial = (x: number, y: number, label: string, value: number | null, max: number) => {
    const r = 77;
    ctx.strokeStyle = value === null ? '#53605f' : WHITE;
    ctx.beginPath(); ctx.arc(x,y,r,-Math.PI*.9,Math.PI*.65); ctx.stroke();
    for(let i=0;i<=8;i++) {
      const a=-Math.PI*.9+i*Math.PI*1.55/8;
      line(x+Math.cos(a)*(r-9),y+Math.sin(a)*(r-9),x+Math.cos(a)*r,y+Math.sin(a)*r);
    }
    if(value!==null) {
      const a=-Math.PI*.9+Math.min(value/max,1)*Math.PI*1.55;
      line(x,y,x+Math.cos(a)*(r-12),y+Math.sin(a)*(r-12));
    }
    rect(x+6,y-12,96,39);
    text(value===null?'---':value.toFixed(1),x+53,y+8,29);
    text(label,x,y+100,24);
  };
  if(name.startsWith('clock')) {
    const now = new Date();
    text('UTC',384,190,90);
    text(now.toISOString().slice(11,16),384,380,145);
    text(now.toISOString().slice(17,19),384,570,85);
  } else if(name==='flaps') {
    text('SELECTED',384,170,67);
    text(String(d.flapSelection),384,410,190);
    text('DEG',384,640,66);
  } else if(name==='yawDamper') {
    text('Y/D',384,190,110);
    text(d.outputs.yawDamper?'ON':'OFF',384,460,155,d.outputs.yawDamper?GREEN:AMBER);
  } else if(name.startsWith('mcp_')) {
    const id=name.slice(4);
    const values: Record<string,string> = {
      selectedSpeed:String(d.controls.selectedSpeed), selectedHeading:String(d.controls.selectedHeading).padStart(3,'0'),
      selectedAltitude:String(d.controls.selectedAltitude).padStart(5,'0'), // The V/S window is blank until V/S mode is engaged.
      verticalSpeed:d.outputs.vs?String(d.controls.verticalSpeed):'',
      courseLeft:String(d.controls.courseLeft).padStart(3,'0'),
      courseRight:String(d.controls.courseRight).padStart(3,'0'),
    };
    const value = values[id] ?? '---';
    if (value) text(value,384,405,value.length > 3 ? 210 : 300,WHITE);
  } else if(name==='engine') {
    text('1',220,38,24); text('2',520,38,24);
    dial(200,155,'N1 %',d.n1[0],110); dial(500,155,'N1 %',d.n1[1],110);
    dial(200,383,'EGT °C',d.egt[0],1000); dial(500,383,'EGT °C',d.egt[1],1000);
    for(let i=0;i<2;i++) {
      text(d.n2[i].toFixed(1),230+i*300,545,35);
      text(`FF ${Math.round(d.fuelFlow[i])} PPH`,230+i*300,580,20);
      if(!d.outputs[i===0?'engine1':'engine2']) flag('ENG OFF',230+i*300,615,145);
      if(d.outputs[i===0?'engineIce1':'engineIce2']) text('TAI',230+i*300,72,23,GREEN);
    }
    text('N2 %',384,510,22);
    text('FUEL KG',384,670,22);
    for(const [i,kg] of [d.fuel.LEFT,d.fuel.CENTER,d.fuel.RIGHT].entries()) {
      rect(80+i*223,695,166,46); text(String(Math.round(kg)),163+i*223,720,30);
    }
  } else if(name==='systems') {
    text('SYSTEMS',384,34,28);
    text('HYDRAULIC',384,87,24); text('A',220,125); text('B',550,125);
    text('PRESS PSI',384,174,20);
    text(String(d.outputs.hydPressureA),220,174,31); text(String(d.outputs.hydPressureB),550,174,31);
    line(60,213,708,213,'#53605f');
    text('PNEUMATIC',384,242,24);
    text(`${d.outputs.ductPressure} PSI`,384,281,29);
    const status=(label:string,on:boolean,x:number,y:number)=>text(`${label} ${on?'ON':'OFF'}`,x,y,22,on?GREEN:WHITE);
    status('PACK L',d.outputs.pack1,215,325); status('PACK R',d.outputs.pack2,550,325);
    status('TRIM',d.outputs.trimAir,215,365); text(`ISOL ${d.controls.isolation?'OPEN':'CLOSED'}`,550,365,22);
    text(`CAB ${d.outputs.cabinTemperatureC.toFixed(1)} °C`,215,410,23);
    text(`ALT ${Math.round(d.outputs.cabinAltitudeFt)} FT`,550,410,23,d.outputs.cabinWarning?AMBER:WHITE);
    text(`${d.controls.pressMode?'MAN':'AUTO'}   LAND ${d.controls.landingAltitude} FT`,384,455,22);
    line(60,486,708,486,'#53605f'); text('FUEL PUMPS',384,514,23);
    for(const [i,pump] of d.pumps.entries()) {
      const x=155+(i%3)*225, y=556+Math.floor(i/3)*67;
      text(pump.id.replace('_',' '),x,y,18);
      text(pump.pressure?'PRESS':pump.selected?'LOW PRESS':'OFF',x,y+26,20,pump.pressure?GREEN:pump.selected?AMBER:WHITE);
    }
    text(`GEAR SEL ${d.gearSelection}  |  AUTO BRAKE SEL ${d.autobrakeSelection}`,384,691,21);
    text(`TOTAL FUEL ${Math.round(d.totalFuel)} KG`,384,733,23);
  } else if(name.startsWith('pfd') || name==='standby') {
    const right=name.endsWith('Right');
    // Retain the PFD's instrument regions; no artificial horizon or flight values.
    rect(24,24,720,61,'#63716f');
    // Top mode annunciators
    const modes = [];
    const guided = d.outputs.autopilot || (right ? d.outputs.flightDirectorFo : d.outputs.flightDirector);
    if (d.outputs.autothrottle) modes.push('A/T');
    if (d.outputs.autopilot) modes.push('CMD');
    else if (right ? d.outputs.flightDirectorFo : d.outputs.flightDirector) modes.push('FD');
    if (guided && d.outputs.hdgSel) modes.push('HDG SEL');
    if (guided && d.outputs.levelChange) modes.push('LVL CHG');
    if (guided && d.outputs.lnav) modes.push('LNAV');
    if (guided && d.outputs.vnav) modes.push('VNAV');
    if (guided && d.outputs.altHld) modes.push('ALT HLD');
    for (let i = 0; i < modes.length; i++) {
      text(modes[i], 80 + i * 110, 53, 22, GREEN);
    }
    for(const x of [47,621]) {
      ctx.fillStyle='#202727'; ctx.fillRect(x,143,90,420);
      for(let i=0;i<11;i++) line(x+60,162+i*37,x+87,162+i*37,'#72817d');
    }
    flag('ATT',384,320); flag('IAS',91,356,81); flag('ALT',666,356,81);
    flag('HDG',384,629);
    text(String(d.controls.selectedSpeed),92,114,25,MAGENTA);
    text(String(d.controls.selectedAltitude),660,114,25,MAGENTA);
    text(`${name==='standby'?d.controls.baroStandby:right?d.controls.baroRight:d.controls.baroLeft} HPA`,636,606,21,GREEN);
    text(d.irs[right?1:0]?'FLIGHT DATA UNAVAILABLE':'IRS NOT ALIGNED',384,706,20,AMBER);
  } else if(name.startsWith('nd')) {
    const right=name.endsWith('Right'), range=right?d.controls.rangeRight:d.controls.rangeLeft;
    // Top mode annunciators
    const modes = [];
    if (d.outputs.lnav) modes.push('LNAV');
    if (d.outputs.vnav) modes.push('VNAV');
    if (d.outputs.hdgSel) modes.push('HDG SEL');
    for (let i = 0; i < modes.length; i++) {
      text(modes[i], 100 + i * 120, 53, 22, GREEN);
    }
    text(`RANGE ${range} NM`,384,90,21,GREEN);
    ctx.strokeStyle=WHITE;
    for(const r of [180,350,515]) { ctx.beginPath(); ctx.arc(384,640,r,Math.PI*1.12,Math.PI*1.88); ctx.stroke(); }
    for(let i=-6;i<=6;i++) {
      const a=-Math.PI/2+i*.1;
      line(384+Math.cos(a)*503,640+Math.sin(a)*503,384+Math.cos(a)*515,640+Math.sin(a)*515);
    }
    // Heading bug
    const hdg = d.controls.selectedHeading * Math.PI / 180;
    const hx = 384 + Math.sin(hdg) * 480;
    const hy = 640 - Math.cos(hdg) * 480;
    ctx.fillStyle = MAGENTA;
    ctx.beginPath(); ctx.moveTo(hx, hy-15); ctx.lineTo(hx-8, hy); ctx.lineTo(hx+8, hy); ctx.closePath(); ctx.fill();
    line(384,630,373,657); line(373,657,395,657); line(395,657,384,630);
    flag('MAP',384,350); text(d.irs[right?1:0]?'NAV DATA UNAVAILABLE':'IRS NOT ALIGNED',384,407,22,AMBER);
    text(`SEL HDG ${String(d.controls.selectedHeading).padStart(3,'0')}`,384,707,23,MAGENTA);
    text('GS ---',90,50,21); text('TAS ---',670,50,21);
  }
  ctx.restore();
}
