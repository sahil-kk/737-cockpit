/** Live React/WebGL sequence audit. Requires npm run dev on port 3000.
 * Uses store actions discovered through React DevTools, with explicit simulated
 * time for long waits. Inspects actual lamp materials and drawn canvas text.
 * This complements, not replaces, the physical-click smoke audit. */
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const tempRoot=process.env.OPENCODE_TEMP_DIR ?? path.join(tmpdir(),'opencode');
await mkdir(tempRoot,{recursive:true});
const profile=await mkdtemp(path.join(tempRoot,'737-sequences-'));
const chrome=spawn(process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ['--headless','--enable-unsafe-swiftshader','--remote-debugging-port=9233','--remote-allow-origins=*',
    `--user-data-dir=${profile}`,'--window-size=1600,1000','about:blank'],{stdio:'ignore'});
let ws;
const report={scope:'Live store-action sequences, rendered lamp materials and canvas text; simulated-time advancement',checks:[],errors:[]};
const auditAudio = process.env.AUDIT_AIRCRAFT_AUDIO === '1';
try {
  let tab;
  for(let i=0;i<100;i++) {
    try { tab=await(await fetch('http://127.0.0.1:9233/json/new?about:blank',{method:'PUT'})).json(); break; }
    catch { await wait(100); }
  }
  if(!tab) throw new Error('Chrome did not start');
  ws=new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
  let next=0; const pending=new Map();
  ws.onmessage=({data})=>{
    const message=JSON.parse(data);
    if(message.method==='Runtime.exceptionThrown') report.errors.push(message.params.exceptionDetails);
    const callback=pending.get(message.id);
    if(callback){pending.delete(message.id);callback(message);}
  };
  const call=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++next;
    const timer=setTimeout(()=>{pending.delete(id);reject(new Error(`CDP timeout: ${method}`));},30000);
    pending.set(id,message=>{clearTimeout(timer);if(message.error)reject(new Error(JSON.stringify(message.error)));else resolve(message.result);});
    ws.send(JSON.stringify({id,method,params}));
  });
  await call('Page.enable'); await call('Runtime.enable');
  await call('Page.addScriptToEvaluateOnNewDocument',{source:`
    if (${auditAudio}) {
      const NativeAudioContext=window.AudioContext;
      window.AudioContext=class extends NativeAudioContext {
        oscillators=[];
        createOscillator(){const oscillator=super.createOscillator();this.oscillators.push(oscillator);return oscillator;}
        createDynamicsCompressor(){
          const node=super.createDynamicsCompressor(),probe=this.createAnalyser(),context=this;
          probe.fftSize=4096;
          const connect=node.connect.bind(node);
          node.connect=function(destination,...args){
            if(destination===context.destination){
              connect(probe);probe.connect(destination);
              window.__aircraftSoundProbe={context,probe};return destination;
            }
            return connect(destination,...args);
          };
          return node;
        }
      };
    }
    // The first-visit help card would sit over click targets.
    try{localStorage.setItem('cockpitHelpSeen','1');}catch{}
    window.__sequenceRoots=new Set();
    window.__REACT_DEVTOOLS_GLOBAL_HOOK__={supportsFiber:true,renderers:new Map(),
      inject(renderer){const id=this.renderers.size+1;this.renderers.set(id,renderer);return id;},
      onCommitFiberRoot(id,root){window.__sequenceRoots.add(root);},
      onCommitFiberUnmount(){},onPostCommitFiberRoot(){}};
    // Record the text actually drawn by the application, not a parallel readout.
    window.__sequenceText=new WeakMap();
    const fill=CanvasRenderingContext2D.prototype.fillText, clear=CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect=function(...args){
      if(args[0]===0&&args[1]===0&&args[2]>=this.canvas.width&&args[3]>=this.canvas.height) window.__sequenceText.set(this.canvas,[]);
      return clear.apply(this,args);
    };
    CanvasRenderingContext2D.prototype.fillText=function(...args){
      const rows=window.__sequenceText.get(this.canvas)||[];rows.push(String(args[0]));window.__sequenceText.set(this.canvas,rows);
      return fill.apply(this,args);
    };`});
  await call('Page.navigate',{url:(process.env.AUDIT_BASE_URL ?? 'http://localhost:3000')+'/play'});
  await wait(5000);
  const evaluate=async body=>{
    const result=await call('Runtime.evaluate',{expression:`(()=>{${body}})()`,returnByValue:true});
    if(result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
    return result.result?.value;
  };
  if(!await evaluate(`const b=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Centre'));b?.click();return !!b;`)) throw new Error('Crew selection unavailable');
  await wait(6000);
  const access=`
    let aircraft,fiber;const seen=new Set();
    function walk(n){if(!n||seen.has(n))return;seen.add(n);
      for(let h=n.memoizedState;h;h=h.next){const s=h.memoizedState;
        if(s?.camera?.isCamera&&s?.scene?.isScene)fiber=s;
        if(s?.overhead?.controls&&typeof s.toggleBattery==='function')aircraft=s;}
      walk(n.child);walk(n.sibling);}
    for(const root of window.__sequenceRoots)walk(root.current);
    if(!aircraft||!fiber)throw new Error('Live cockpit unavailable');
    const advance=seconds=>{for(let i=0;i<seconds*10;i++){aircraft.tickApu(.1);aircraft.tickSystems(.1);}};
  `;
  // GLB decoding and first-time dev compilation vary substantially on cold loads.
  // Wait for mounted controls, not merely the crew-selection click.
  let cockpitReady = false;
  for (let attempt = 0; attempt < 120; attempt++) {
    const ready = await call('Runtime.evaluate', {expression: `(()=>{try{${access}
      return !!fiber.scene.getObjectByName('CTRL_irsLeft') && !!fiber.scene.getObjectByName('CTRL_GENERATOR_1');
    }catch{return false;}})()`, returnByValue: true});
    if (ready.result?.value) {cockpitReady = true; break;}
    await wait(500);
  }
  if (!cockpitReady) throw new Error('Cockpit controls did not mount within 60 seconds');
  const snapshot=()=>evaluate(`${access}
    const lamps={},legends={},text=[];
    fiber.scene.traverse(o=>{
      if(o.userData.annunciator&&o.material) lamps[o.userData.annunciator]=o.material.emissiveIntensity;
      if(o.userData.annunciatorText&&o.material) legends[o.userData.annunciatorText]=o.material.emissiveIntensity;
      const image=o.material?.map?.image;
      if(image&&window.__sequenceText.has(image))text.push(...window.__sequenceText.get(image));
    });
    return {electrical:aircraft.electrical,fuel:aircraft.fuel,fireProtection:aircraft.fireProtection,oxygen:aircraft.oxygen,audio:aircraft.audio,transponder:aircraft.transponder,
      overhead:aircraft.overhead,fmc:aircraft.fmc,communications:aircraft.communications,flightControls:aircraft.flightControls,doors:aircraft.doors,recorders:aircraft.recorders,engineDisplay:aircraft.engineDisplay,lamps,legends,text};`);
  const run=async(name,commands,assert)=>{
    await evaluate(access+commands); await wait(400);
    const s=await snapshot();
    const passed=assert(s);
    report.checks.push({name,passed,state:s});
    if(!passed)throw new Error(`Sequence failed: ${name}`);
    console.log(`Sequence checked: ${name}`);
    return s;
  };
  // Sound has no on-screen controls: any click unlocks it (top-left corner is bare ceiling).
  const unlockSound = async () => {
    const point={x:6,y:6};
    await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',buttons:1,clickCount:1});
    await call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',buttons:0,clickCount:1});
    await wait(700);
  };
  const soundCheck=async(name,assert,settle=700)=>{
    if(!auditAudio)return;
    await wait(settle);
    const sound=await evaluate(`const tap=window.__aircraftSoundProbe;
      if(!tap)throw new Error('No aircraft audio output graph');
      const data=new Float32Array(tap.probe.fftSize);tap.probe.getFloatTimeDomainData(data);
      return {state:tap.context.state,rms:Math.sqrt(data.reduce((sum,n)=>sum+n*n,0)/data.length),
        frequencies:tap.context.oscillators.map(o=>o.frequency.value)};`);
    const passed=assert(sound);report.checks.push({name,passed,sound});
    if(!passed)throw new Error('Aircraft sound check failed: '+name+' '+JSON.stringify(sound));
    console.log('Audio output checked: '+name);
  };
  if(auditAudio){
    await unlockSound();
    await soundCheck('cold/dark audio is silent',s=>s.state==='running'&&s.rms<1e-6);
  }
  await run('cold/dark', '',s=>!s.electrical.busPowered&&s.electrical.apuPhase==='off');
  await run('battery-only CDU rejects input','aircraft.toggleBattery();aircraft.pressFmcKey("ORIGIN","KJFK");',s=>s.electrical.batteryOn&&s.fmc.origin==='');
  await run('ground power + canonical audio/transponder indications',`
    aircraft.toggleGroundPower();aircraft.setRadioTransmit(true);aircraft.setSpeaker(true);aircraft.setXpdrMode(2);
    aircraft.pressFmcKey('ORIGIN','KJFK');`,s=>s.fmc.origin==='KJFK'&&s.lamps.radioTransmit>0&&s.lamps.speaker>0&&s.lamps.transponder>0&&s.text.includes('1200')&&s.transponder.mode===2);
  for (const side of ['Left', 'Right']) {
    const id = `irs${side}`;
    for (const expected of [1, 2, 3, 0]) {
      const point = await evaluate(`${access}
        const grip=fiber.scene.getObjectByName('IRS_GRIP_${side}');
        grip.geometry.computeBoundingBox();const world=grip.localToWorld(grip.geometry.boundingBox.getCenter(fiber.camera.position.clone()));
        fiber.camera.position.set(.16,1.15,-.95);fiber.camera.up.set(0,0,-1);fiber.camera.lookAt(world);
        fiber.camera.quaternion.setFromEuler=function(){return this;};fiber.camera.fov=40;
        fiber.camera.updateProjectionMatrix();fiber.camera.updateMatrixWorld();
        const p=world.project(fiber.camera),r=fiber.gl.domElement.getBoundingClientRect();
        return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};`);
      await call('Input.dispatchMouseEvent',{type:'mouseMoved',...point,modifiers:1});
      await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',buttons:1,clickCount:1,modifiers:1});
      await call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',buttons:0,clickCount:1,modifiers:1});
      await wait(700);
      const rendered = await evaluate(`${access}const root=fiber.scene.getObjectByName('CTRL_${id}');
        return {angle:root.children[1].rotation.z,legend:fiber.scene.getObjectByName('IRS_ALIGN_LEGEND_${side}').material.color.getHexString()};`);
      const s = await snapshot();
      // Detents OFF/ALIGN/NAV/ATT at -70/-40/40/70 degrees (IRS_KNOB_DEG); ALIGN lamp white when lit.
      const detentDeg = [-70, -40, 40, 70][expected];
      const passed = s.overhead.controls[id]===expected&&Math.abs(rendered.angle-detentDeg*Math.PI/180)<.004
        &&rendered.legend===([1,2].includes(expected)?'f4f1e8':'857d72');
      report.checks.push({name:`physical ${id} detent ${expected} / angle / ALIGN legend`,passed,rendered,state:s});
      if(!passed)throw new Error(`IRS click failed: ${id} ${expected}: ${JSON.stringify(rendered)}`);
    }
  }
  await run('IRS NAV alignment (instructor fast align, CDU position) and OFF invalidation',`aircraft.setIrsFastAlign(true);aircraft.pressFmcKey('POS','N4727W12218');aircraft.setOverhead('irsLeft',2);aircraft.setOverhead('irsRight',2);advance(61);`,s=>s.overhead.irsElapsed.every(t=>t>=60));
  const irsShot=await call('Page.captureScreenshot',{format:'png'});
  await writeFile('assets/blender/inspection/irs-controls-browser.png',Buffer.from(irsShot.data,'base64'));
  await run('IRS selectors OFF erase completed alignment immediately',`aircraft.setOverhead('irsLeft',0);aircraft.setOverhead('irsRight',0);`,s=>s.overhead.irsElapsed.every(t=>t===0));
  await run('APU start and generator connection',`aircraft.setApuSwitch(true);advance(61);aircraft.toggleApuGenerator();`,s=>s.electrical.apuPhase==='running'&&s.electrical.apuGeneratorOn);
  await soundCheck('APU running produces real output and turbine pitch',s=>s.rms>1e-5&&s.frequencies[0]>1300,2200);
  await run('ground-to-APU transfer retains CDU input',`if(aircraft.electrical.groundPowerOn)aircraft.toggleGroundPower();aircraft.pressFmcKey('DEST','KLAX');`,s=>!s.electrical.groundPowerOn&&s.electrical.apuGeneratorOn&&s.fmc.destination==='KLAX');
  await run('dual-engine start',`
    aircraft.setOverhead('apuBleed',1);aircraft.setOverhead('isolation',2);
    aircraft.setOverhead('start1',1);aircraft.setOverhead('start2',1);advance(5);
    aircraft.setOverhead('fuel1',1);aircraft.setOverhead('fuel2',1);advance(40);`,s=>s.overhead.n2.every(n=>n>=59.9)&&s.overhead.controls.start1===0&&s.overhead.controls.start2===0);
  await soundCheck('both engines have independent turbine voices',s=>s.rms>1e-5&&s.frequencies[2]>1100&&s.frequencies[4]>1100);
  if(auditAudio){
    await run('audio throttle test: left engine spools independently',`aircraft.setThrottle(0,50);advance(5);`,s=>s.overhead.n2[0]>s.overhead.n2[1]);
    await soundCheck('left engine pitch rises without changing right engine pitch',s=>s.frequencies[2]>s.frequencies[4]+200);
    await run('audio throttle test: restore idle',`aircraft.setThrottle(0,0);advance(8);`,s=>s.overhead.n2.every(n=>n===60));
  }
  const generatorClick=async(index,on)=>{
    const id=`GENERATOR_${index+1}`;
    const point=await evaluate(`${access}
      const target=fiber.scene.getObjectByName('CTRL_${id}');
      if(!target)throw new Error('Missing live generator command: ${id}');
      let tip;target.traverse(o=>{if(o.isMesh&&/IVORY_TIP/.test(o.name))tip=o;});
      if(!tip)throw new Error('Missing generator grip');
      tip.geometry.computeBoundingBox();
      const world=tip.localToWorld(tip.geometry.boundingBox.getCenter(fiber.camera.position.clone()));
      fiber.camera.position.set(0,.95,-.5);fiber.camera.up.set(0,0,-1);fiber.camera.lookAt(world);
      fiber.camera.quaternion.setFromEuler=function(){return this;};fiber.camera.fov=40;
      fiber.camera.updateProjectionMatrix();fiber.camera.updateMatrixWorld();
      const p=world.project(fiber.camera),rect=fiber.gl.domElement.getBoundingClientRect();
      return {x:rect.left+(p.x+1)*rect.width/2,y:rect.top+(1-p.y)*rect.height/2};`);
    const modifiers=on?1:9;
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',...point,modifiers});
    await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',buttons:1,clickCount:1,modifiers});
    await wait(400);
    const held=await evaluate(`${access}return fiber.scene.getObjectByName('CTRL_${id}').rotation.x;`);
    await call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',buttons:0,clickCount:1,modifiers});
    await wait(650);
    const neutral=await evaluate(`${access}return fiber.scene.getObjectByName('CTRL_${id}').rotation.x;`);
    const s=await snapshot();
    const expected=(on?1:-1)*15.5*Math.PI/180;
    const passed=s.electrical.engineGeneratorOn[index]===on&&Math.abs(held-expected)<.004&&Math.abs(neutral)<.004;
    report.checks.push({name:`physical ${id} ${on?'ON':'OFF'} / spring return`,passed,held,neutral,state:s});
    if(!passed)throw new Error(`Generator command failed: ${id} ${on}: ${JSON.stringify({held,neutral,state:s.electrical})}`);
    console.log(`Generator click checked: ${id} ${on?'ON':'OFF'}, spring-centred`);
  };
  await generatorClick(0,true); await generatorClick(1,true);
  await run('engine power survives APU shutdown with battery OFF',`aircraft.setApuSwitch(false);aircraft.toggleBattery();`,s=>
    !s.electrical.apuGeneratorOn&&!s.electrical.batteryOn&&s.electrical.busPowered&&s.electrical.engineGeneratorOn.every(Boolean)&&s.lamps.GEN_OFF_BUS_1===0&&s.lamps.GEN_OFF_BUS_2===0);
  await soundCheck('APU winds down while engine audio survives battery OFF',s=>s.rms>1e-5&&s.frequencies[0]<170&&s.frequencies[2]>1100,5500);
  await generatorClick(0,false);
  await run('single engine generator cross-supplies both transfer buses','',s=>s.electrical.busPowered&&s.legends.TRANSFER_BUS_OFF_1===0&&s.legends.TRANSFER_BUS_OFF_2===0);
  await generatorClick(1,false);
  await run('last generator OFF removes AC without phantom source','',s=>!s.electrical.busPowered);
  await run('restore APU supply for shutdown/emergency checks',`aircraft.toggleBattery();aircraft.setApuSwitch(true);advance(61);aircraft.toggleApuGenerator();`,s=>s.electrical.apuGeneratorOn&&s.electrical.busPowered);
  const quadrantClick = async (id, meshName, expected, shift=false) => {
    const point=await evaluate(`${access}
      const root=fiber.scene.getObjectByName('CTRL_${id}');let grip;
      root?.traverse(o=>{if(o.isMesh&&o.name.replaceAll('_',' ')===${JSON.stringify(meshName.replaceAll('_',' '))})grip=o;});
      if(!grip)throw new Error('Missing quadrant grip ${id}');
      grip.geometry.computeBoundingBox();const world=grip.localToWorld(grip.geometry.boundingBox.getCenter(fiber.camera.position.clone()));
      if (${id.startsWith('reverse')}) {
        // The thrust knob hides the paddle from many angles: take the first
        // aft/outboard viewpoint whose ray reaches the paddle before the knob.
        const rc=new (Object.getPrototypeOf(fiber.raycaster).constructor)();let found=false;
        for(const [dx,dy,dz] of [[.18,.04,-.10],[.18,-.02,-.12],[.22,-.04,-.06],[.12,-.05,-.16],[.2,.0,-.2],[.25,-.06,0]]){
          fiber.camera.position.set(world.x+dx,world.y+dy,world.z+dz);
          rc.set(fiber.camera.position,world.clone().sub(fiber.camera.position).normalize());
          let n=rc.intersectObjects(fiber.scene.children,true)[0]?.object;while(n&&n!==root)n=n.parent;
          if(n===root){found=true;break;}
        }
        if(!found)throw new Error('No clear view of ${id}');
      } else fiber.camera.position.set(world.x,1.25,world.z-.1);
      fiber.camera.up.set(0,0,1);fiber.camera.lookAt(world);
      fiber.camera.updateMatrixWorld();const p=world.project(fiber.camera),r=fiber.gl.domElement.getBoundingClientRect();
      return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};`);
    const modifiers=shift?9:1;
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',...point,modifiers});
    await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',buttons:1,clickCount:1,modifiers});
    await call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',buttons:0,clickCount:1,modifiers});
    await wait(700);
    const s=await snapshot(),key=id.startsWith('trimWheel')?'stabilizerTrim':id;
    const passed=Math.abs(s.overhead.controls[key]-expected)<1e-6;
    report.checks.push({name:`physical quadrant ${id} → ${expected}`,passed,state:s});
    if(!passed)throw new Error(`Quadrant click failed ${id}: ${s.overhead.controls[key]} != ${expected}`);
  };
  await run('hydraulic supply for reverser actuation',`aircraft.setOverhead('hydElec1',1);aircraft.setOverhead('hydElec2',1);`,s=>s.electrical.busPowered);
  for (const index of [1,2]) {
    await quadrantClick(`reverse${index}`,`Reverse paddle throttle${index}`,1);
    await run(`reverser ${index} deploys with pressure`, 'advance(3);',s=>s.overhead.reverserPosition[index-1]===1);
    await quadrantClick(`reverse${index}`,`Reverse paddle throttle${index}`,0);
    await run(`reverser ${index} stows before forward throttle release`, 'advance(3);',s=>s.overhead.reverserPosition[index-1]===0);
  }
  await quadrantClick('trimWheelLeft','Trim crank -1',5.5);
  await quadrantClick('trimWheelRight','Trim crank 1',5,true);
  for(const id of ['trimMainCutout','trimAutopilotCutout']) {
    await quadrantClick(id,`Trim cutout handle ${id}`,1);
    await quadrantClick(id,`Trim cutout handle ${id}`,0);
  }
  const trimBefore=(await snapshot()).overhead.controls.stabilizerTrim;
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'PageUp',code:'PageUp',windowsVirtualKeyCode:33});
  await wait(1300);
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:'PageUp',code:'PageUp',windowsVirtualKeyCode:33});
  await run('electric trim keyboard runs motor and releases to neutral','',s=>s.overhead.controls.stabilizerTrim>trimBefore&&s.overhead.controls.electricTrim===0);
  await quadrantClick('trimMainCutout','Trim cutout handle trimMainCutout',1);
  const cutoutTrim=(await snapshot()).overhead.controls.stabilizerTrim;
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'PageUp',code:'PageUp',windowsVirtualKeyCode:33});
  await wait(1300);
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:'PageUp',code:'PageUp',windowsVirtualKeyCode:33});
  await run('physical main cutout inhibits held electric trim','',s=>s.overhead.controls.stabilizerTrim===cutoutTrim&&s.overhead.controls.electricTrim===0);
  await quadrantClick('trimMainCutout','Trim cutout handle trimMainCutout',0);
  for(const expected of [1,0]) {
    const point=await evaluate(`${access}
      const root=fiber.scene.getObjectByName('CTRL_crossfeed'),grip=root?.getObjectByName('CROSSFEED_GRIP');
      if(!grip)throw new Error('Missing live crossfeed grip');
      grip.geometry.computeBoundingBox();const world=grip.localToWorld(grip.geometry.boundingBox.getCenter(fiber.camera.position.clone()));
      fiber.camera.position.set(0,.95,-.5);fiber.camera.up.set(0,0,-1);fiber.camera.lookAt(world);
      fiber.camera.updateMatrixWorld();const p=world.project(fiber.camera),r=fiber.gl.domElement.getBoundingClientRect();
      return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};`);
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',...point,modifiers:1});
    await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',buttons:1,clickCount:1,modifiers:1});
    await call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',buttons:0,clickCount:1,modifiers:1});
    await wait(1500);
    const angle=await evaluate(`${access}return fiber.scene.getObjectByName('CTRL_crossfeed').rotation.z;`);
    const s=await snapshot(),passed=s.overhead.controls.crossfeed===expected&&s.fuel.crossfeedPosition===expected&&Boolean(s.lamps.VALVE_OPEN)===Boolean(expected)&&Math.abs(angle-expected*Math.PI/2)<.004;
    report.checks.push({name:`physical crossfeed ${expected?'OPEN':'CLOSED'} / valve / lamp`,passed,angle,state:s});
    if(!passed)throw new Error(`Crossfeed click/valve/indication failed: ${JSON.stringify({expected,fuel:s.fuel,controls:s.overhead.controls.crossfeed,lamp:s.lamps.VALVE_OPEN})}`);
    console.log(`Crossfeed click checked: ${expected?'OPEN':'CLOSED'}, valve and indication agree`);
  }
  await run('engine fuel-cutoff shutdown',`aircraft.setOverhead('fuel1',0);aircraft.setOverhead('fuel2',0);
    aircraft.setOverhead('start1',0);aircraft.setOverhead('start2',0);advance(90);`,s=>s.overhead.n2.every(n=>n===0));
  await run('APU fire stops generation and inhibits restart',`aircraft.setOverhead('fireOverride',1);aircraft.setOverhead('fireApu',1);aircraft.setApuSwitch(true);advance(61);aircraft.toggleApuGenerator();`,s=>s.electrical.apuPhase==='off'&&!s.electrical.apuGeneratorOn);
  await soundCheck('stopped engines and APU decay to silence',s=>s.rms<1e-6,5500);
  await run('full power loss extinguishes audio/transponder indications',`aircraft.toggleBattery();advance(1);`,s=>!s.electrical.busPowered&&s.lamps.radioTransmit===0&&s.lamps.speaker===0&&s.lamps.transponder===0);
  await run('ground restoration relights retained selections',`aircraft.toggleGroundPower();`,s=>s.lamps.radioTransmit>0&&s.lamps.speaker>0&&s.lamps.transponder>0&&s.text.includes('1200')&&s.transponder.mode===2);
  await run('fire reset does not auto-restart APU',`aircraft.setOverhead('fireApu',0);aircraft.setOverhead('fireOverride',0);advance(61);`,s=>s.electrical.apuPhase==='off');
  await run('deliberate restart after fire reset',`aircraft.toggleBattery();aircraft.setApuSwitch(true);advance(61);`,s=>s.electrical.apuPhase==='running');
  const emergencyPointer = async (name, wheel) => {
    const point = await evaluate(`${access}
      const target=fiber.scene.getObjectByName(${JSON.stringify(name)});
      if(!target)throw new Error('Missing emergency grip ${name}');
      const meshes=[];target.traverse(o=>{if(o.isMesh)meshes.push(o);});
      const rc=new (Object.getPrototypeOf(fiber.raycaster).constructor)();let world,clear=false;
      // Use the first mesh/viewpoint pair whose ray reaches the control before anything else.
      for(const grip of meshes.reverse()){
        grip.geometry.computeBoundingBox();world=grip.localToWorld(grip.geometry.boundingBox.getCenter(fiber.camera.position.clone()));
        for(const [x,y,z] of ${name.startsWith('FIRE_')}?[[world.x,world.y+.5,world.z-.05]]:[[world.x,1.1,-.95],[world.x,1.2,-.9],[world.x+.05,1.25,-1.0],[world.x,1.3,-1.05]]){
          fiber.camera.position.set(x,y,z);rc.set(fiber.camera.position,world.clone().sub(fiber.camera.position).normalize());
          let n=rc.intersectObjects(fiber.scene.children,true)[0]?.object;while(n&&n!==target)n=n.parent;
          if(n===target||${name.startsWith('FIRE_')}){clear=true;break;}
        }
        if(clear)break;
      }
      if(!clear)throw new Error('No clear view of ${name}');
      fiber.camera.up.set(0,0,${name.startsWith('FIRE_')?1:-1});fiber.camera.lookAt(world);fiber.camera.updateMatrixWorld();
      const p=world.project(fiber.camera),r=fiber.gl.domElement.getBoundingClientRect();
      return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};`);
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',...point,modifiers:1});
    if(wheel!==undefined) await call('Input.dispatchMouseEvent',{type:'mouseWheel',...point,deltaX:0,deltaY:wheel,modifiers:1});
    else {
      await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',buttons:1,clickCount:1,modifiers:1});
      await call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',buttons:0,clickCount:1,modifiers:1});
    }
    await wait(800);
  };
  for (const [target,id,index] of [['engine1','fire1',0],['engine2','fire2',1],['apu','fireApu',0]]) {
    // A handle is locked until its fire warning lights; inject the fire as the instructor would.
    await evaluate(`${access}aircraft.setOverhead('fireOverride',0);aircraft.setFire('${target}',true,false);`);
    await emergencyPointer(`FIRE_GRIP_${id}`);
    await emergencyPointer(`FIRE_GRIP_${id}`,index===0?-100:100);
    await evaluate(`${access}advance(1);`);
    const s=await snapshot();
    const passed=s.overhead.controls[id]===1&&!s.fireProtection.fire[target]&&(target==='apu'?s.fireProtection.apuBottleDischarged:s.fireProtection.engineBottleDestination[index]===(index+1));
    report.checks.push({name:`physical ${target} pull and bottle discharge`,passed,state:s});
    if(!passed)throw new Error(`Physical fire discharge failed: ${target}`);
  }
  // Generic physical pointer for the newly wired controls: frames the camera on the
  // node, choosing an approach direction where the raycast hits that node first.
  const pointAt = async (finder) => evaluate(`${access}
    let target=null;fiber.scene.traverse(o=>{if(!target&&(${finder})(o))target=o;});
    if(!target)throw new Error('Missing node: '+${JSON.stringify(finder)});
    let mesh=target.isMesh?target:null;target.traverse(o=>{if(!mesh&&o.isMesh)mesh=o;});
    mesh.geometry.computeBoundingBox();
    const world=mesh.localToWorld(mesh.geometry.boundingBox.getCenter(fiber.camera.position.clone()));
    const dirs=[[0,1,0],[0,.7,-.7],[0,.7,.7],[0,0,-1],[0,0,1],[.7,.7,0],[-.7,.7,0],[0,-1,0],[1,0,0],[-1,0,0]];
    const ndc=world.clone();
    for(const [dx,dy,dz] of dirs){
      fiber.camera.position.set(world.x+dx*.25,world.y+dy*.25,world.z+dz*.25);
      fiber.camera.up.set(dy>.9||dy<-.9?0:0,dy>.9||dy<-.9?0:1,dy>.9?-1:dy<-.9?1:0);
      fiber.camera.lookAt(world);fiber.camera.updateMatrixWorld();
      ndc.copy(world).project(fiber.camera);
      fiber.raycaster.setFromCamera({x:ndc.x,y:ndc.y},fiber.camera);
      const hit=fiber.raycaster.intersectObjects(fiber.scene.children,true).find(h=>h.object.visible);
      let n=hit?.object,ok=false;while(n){if(n===target){ok=true;break;}n=n.parent;}
      if(ok){const r=fiber.gl.domElement.getBoundingClientRect();
        return {x:r.left+(ndc.x+1)*r.width/2,y:r.top+(1-ndc.y)*r.height/2};}
    }
    throw new Error('No clear view of '+target.name);`);
  const press = async (point, modifiers=0) => {
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',...point,modifiers});
    await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',buttons:1,clickCount:1,modifiers});
  };
  const release = async (point, modifiers=0) => call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',buttons:0,clickCount:1,modifiers});
  const clickAt = async (finder, modifiers=0) => { const p=await pointAt(finder); await press(p,modifiers); await release(p,modifiers); await wait(500); return p; };
  const physical = async (name, check) => {
    const s=await snapshot(),passed=!!check(s);
    report.checks.push({name:`physical ${name}`,passed,state:s});
    if(!passed)throw new Error(`Physical check failed: ${name}`);
    console.log(`Physical check: ${name}`);
  };
  await evaluate(`${access}for(const t of ['engine1','engine2','apu'])aircraft.setFire(t,false);
    for(const id of ['fire1','fire2','fireApu'])aircraft.setOverhead(id,0);if(!aircraft.electrical.batteryOn)aircraft.toggleBattery();`);
  // Reference-only hardware that is now bound to real controls.
  const meterBefore=(await snapshot()).overhead.controls.dcMeter;
  const meterAngle=async()=>evaluate(`${access}let n;fiber.scene.traverse(o=>{if(!n&&o.userData.controlId==='dcMeter')n=o;});return n.rotation.z;`);
  const angle0=await meterAngle();
  await clickAt(`o=>o.userData.controlId==='dcMeter'`);
  const angle1=await meterAngle();
  await physical('reference DC meter selector advances a detent and rotates',s=>s.overhead.controls.dcMeter===meterBefore+1&&Math.abs(angle1-angle0)>.3);
  // Second APU GEN switch connects the APU generator to transfer bus 2 only.
  await evaluate(`${access}if(!aircraft.electrical.batteryOn)aircraft.toggleBattery();if(aircraft.electrical.groundPowerOn)aircraft.toggleGroundPower();
    aircraft.setApuSwitch(true);advance(61);aircraft.setApuGenerator(0,false);aircraft.setApuGenerator(1,false);`);
  await clickAt(`o=>o.userData.controlId==='APU_GENERATOR_2'`);
  await physical('APU GEN 2 switch puts the APU generator on transfer bus 2',s=>s.electrical.apuGenerator2On&&!s.electrical.apuGeneratorOn);
  // APU GEN switches are spring-loaded: they return to neutral, and Shift-click commands OFF.
  const apuGen2Angle=await evaluate(`${access}let n;fiber.scene.traverse(o=>{if(!n&&o.userData.controlId==='APU_GENERATOR_2')n=o;});return n.rotation.x;`);
  await physical('APU GEN 2 springs back to neutral after release',()=>Math.abs(apuGen2Angle)<.05);
  await clickAt(`o=>o.userData.controlId==='APU_GENERATOR_2'`,8);
  await physical('Shift-click APU GEN 2 disconnects transfer bus 2',s=>!s.electrical.apuGenerator2On);
  const apuEgt=await evaluate(`${access}return fiber.scene.getObjectByName('GAUGE_NEEDLE_PIVOT_APU_EGT')?.userData.apuEgt??-1;`);
  await physical('APU EGT needle follows the running APU',()=>apuEgt>300&&apuEgt<700);
  await clickAt(`o=>o.userData.controlId==='cabUtil'`);
  await physical('reference CAB/UTIL toggle switches off',s=>s.overhead.controls.cabUtil===0);
  await clickAt(`o=>o.userData.controlId==='cabUtil'`);
  // Fire panel detection controls.
  await clickAt(`o=>o.name==='CTRL_ovhtDet1'`);
  await physical('OVHT DET 1 selector moves to B',s=>s.overhead.controls.ovhtDet1===2);
  await clickAt(`o=>o.name==='CTRL_ovhtDet1'`,8);
  const testPoint=await pointAt(`o=>o.name==='CTRL_fireTest'`);
  await press(testPoint); await wait(400);
  const glow=await evaluate(`${access}let warn=0;fiber.scene.traverse(o=>{if(o.userData.status==='fireTest'&&o.material)warn=Math.max(warn,o.material.emissiveIntensity);});
    return {warn,handle:fiber.scene.getObjectByName('FIRE_GRIP_fire1').material.emissiveIntensity};`);
  await physical('held OVHT/FIRE test lights handles and FIRE WARN',s=>s.overhead.controls.fireTest===1&&glow.warn>0&&glow.handle>0);
  await release(testPoint); await wait(400);
  await physical('fire test releases',s=>s.overhead.controls.fireTest===0);
  // Flight recorder and door/call panels.
  await clickAt(`o=>o.name==='CTRL_flightRecorderTest'`);
  await physical('flight recorder TEST runs FDR on the ground',s=>s.overhead.controls.flightRecorderTest===1);
  await clickAt(`o=>o.name==='CTRL_flightRecorderTest'`);
  await clickAt(`o=>o.name==='CTRL_flightDeckLock'`);
  await physical('door lock selector to UNLKD',s=>s.overhead.controls.flightDeckLock===0);
  await clickAt(`o=>o.name==='CTRL_flightDeckLock'`);
  await evaluate(`${access}aircraft.incomingCall('cabin');`);
  await clickAt(`o=>o.name==='CTRL_call_cabin'`);
  await physical('cabin CALL light acknowledged by click',s=>!s.communications.cabinCallPending);
  // Rebuilt aft-pedestal modules: COMM 1 frequency knob and quadrant parking brake.
  const standby0=(await snapshot()).overhead.controls.comStandby;
  await clickAt(`o=>o.name==='CTRL_comStandby_INNER'`);
  await physical('VHF COMM 1 inner knob steps the standby frequency 25 kHz',s=>s.overhead.controls.comStandby===standby0+25);
  const brake0=(await snapshot()).overhead.controls.parkingBrake;
  await clickAt(`o=>o.name==='CTRL_parkingBrake'`);
  await physical('parking brake lever toggles',s=>s.overhead.controls.parkingBrake===(brake0?0:1));
  await clickAt(`o=>o.name==='CTRL_parkingBrake'`);
  // Remaining pedestal modules are live.
  const com2=(await snapshot()).overhead.controls;
  await clickAt(`o=>o.name==='CTRL_radioSwap_com2'`);
  await physical('VHF COMM 2 transfer switch swaps frequencies',s=>s.overhead.controls.com2Active===com2.com2Standby&&s.overhead.controls.com2Standby===com2.com2Active);
  await clickAt(`o=>o.name==='CTRL_adfStandby_INNER'`);
  await physical('ADF inner knob steps the standby 0.5 kHz',s=>s.overhead.controls.adfStandby===com2.adfStandby+5);
  await clickAt(`o=>o.name==='CTRL_nav2Standby_INNER'`);
  await physical('NAV 2 inner knob steps the standby 50 kHz',s=>s.overhead.controls.nav2Standby===com2.nav2Standby+5);
  await clickAt(`o=>o.name==='CTRL_foTransmit'`);
  await physical('F/O audio panel VHF 1 mic select lights',s=>s.overhead.controls.foTransmit===1&&s.lamps.foTransmit>0);
  await clickAt(`o=>o.name==='CTRL_wxrMode_3'`);
  await physical('WXR MAP selects and lights',s=>s.overhead.controls.wxrMode===3&&s.lamps.wxr_MAP>0&&s.lamps.wxr_WX===0);
  const cargoTest=await pointAt(`o=>o.name==='CTRL_cargoFireTest'`);
  await press(cargoTest); await wait(400);
  await physical('held cargo fire TEST lights FWD and AFT',s=>s.overhead.controls.cargoFireTest===1&&s.lamps.cargoWarningFwd>0&&s.lamps.cargoWarningAft>0);
  await release(cargoTest); await wait(400);
  await physical('cargo fire TEST releases',s=>s.overhead.controls.cargoFireTest===0&&s.lamps.cargoWarningFwd===0);
  await evaluate(`${access}aircraft.setCargoSmoke('aft',true);`);
  await clickAt(`o=>o.name==='CTRL_cargoArmAft'`);
  await clickAt(`o=>o.name==='CTRL_cargoDischargeGuard'`);
  await clickAt(`o=>o.name==='CTRL_cargoDischarge'`);
  await physical('guarded cargo DISCH into the ARMed aft hold puts out the smoke',s=>s.fireProtection.cargoBottleDischarged&&!s.fireProtection.cargoSmoke.aft&&s.lamps.cargoDischarged>0&&s.lamps.cargoArmedAft>0);
  await evaluate(`${access}aircraft.setOverhead('cargoArmAft',0);if(aircraft.overhead.controls.fireBellCutout)aircraft.setOverhead('fireBellCutout',0);`);
  await clickAt(`o=>o.name==='CTRL_evacCommand'`);
  await physical('EVAC command on sounds the horn',s=>s.overhead.controls.evacCommand===1);
  await clickAt(`o=>o.name==='CTRL_evacHornShutoff'`);
  await physical('EVAC HORN SHUTOFF latches',s=>s.overhead.controls.evacHornShutoff===1);
  await clickAt(`o=>o.name==='CTRL_evacCommand'`);
  await physical('EVAC command off resets the shutoff',s=>s.overhead.controls.evacCommand===0&&s.overhead.controls.evacHornShutoff===0);
  const furnishings=await evaluate(`${access}const f=fiber.scene.getObjectByName('COCKPIT_FURNISHINGS');let meshes=0;f?.traverse(o=>{if(o.isMesh)meshes++;});
    return {meshes,tiller:fiber.scene.getObjectByName('NOSEWHEEL_TILLER')?.children.length??0};`);
  await physical('tiller, mask boxes, cranks, EFBs, vents and dome lights are placed on the shell',()=>furnishings.tiller===1&&furnishings.meshes>=44);
  // Captain's split trim switches: hold both = nose up; release returns to neutral.
  await evaluate(`${access}for(const id of ['trimMainCutout','trimAutopilotCutout'])aircraft.setOverhead(id,0);`);
  const trim0=(await snapshot()).overhead.controls.stabilizerTrim;
  const yoke=await pointAt(`o=>o.userData.controlId==='yokeTrim_captain_0'`);
  await press(yoke); await wait(1200);
  await physical('captain yoke trim switches held together drive the stabilizer',s=>s.flightControls.yokeTrim.captain.every(v=>v===1)&&s.overhead.controls.stabilizerTrim>trim0);
  await release(yoke); await wait(300);
  await physical('yoke trim switches spring back to neutral',s=>s.flightControls.yokeTrim.captain.every(v=>v===0));
  const one=(await snapshot()).overhead.controls.stabilizerTrim;
  await press(yoke,2); await wait(1000);
  await physical('a single split switch (Ctrl) cannot trim',s=>s.overhead.controls.stabilizerTrim===one);
  await release(yoke,2); await wait(300);
  const flightShot=await call('Page.captureScreenshot',{format:'png'});
  await writeFile('assets/blender/inspection/new-controls-browser.png',Buffer.from(flightShot.data,'base64'));
  const fireShot=await call('Page.captureScreenshot',{format:'png'});
  await writeFile('assets/blender/inspection/fire-controls-browser.png',Buffer.from(fireShot.data,'base64'));
  await emergencyPointer('CTRL_passengerOxygenGuard');
  await emergencyPointer('CTRL_passengerOxygen');
  await run('physical guarded passenger oxygen release latches masks','',s=>s.overhead.controls.passengerOxygenGuard===1&&s.oxygen.passengerMasksDeployed);
  await emergencyPointer('CTRL_passengerOxygen');
  await run('physical oxygen NORMAL cannot restow released masks','',s=>s.overhead.controls.passengerOxygen===0&&s.oxygen.passengerMasksDeployed);
  const oxygenShot=await call('Page.captureScreenshot',{format:'png'});
  await writeFile('assets/blender/inspection/oxygen-controls-browser.png',Buffer.from(oxygenShot.data,'base64'));
  const shot=await call('Page.captureScreenshot',{format:'png'});
  await writeFile('assets/blender/inspection/sequence-browser-final.png',Buffer.from(shot.data,'base64'));
  if(report.errors.length) throw new Error(`${report.errors.length} runtime exceptions`);
} catch(error) {
  report.failure=String(error); process.exitCode=1; console.error(error);
} finally {
  await writeFile('assets/blender/inspection/sequence-browser-audit.json',JSON.stringify(report,null,2));
  ws?.close();chrome.kill('SIGTERM');
}
