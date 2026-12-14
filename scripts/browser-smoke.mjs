/** Dependency-free local Chrome smoke capture. Usage: node scripts/browser-smoke.mjs */
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { COCKPIT_VIEW_POSITIONS } from '../src/camera/cockpitViews.ts';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const profile = await mkdtemp(path.join(tmpdir(), '737-smoke-'));
const executable = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const chrome = spawn(executable, ['--headless', '--enable-unsafe-swiftshader', '--remote-debugging-port=9233',
  '--remote-allow-origins=*', `--user-data-dir=${profile}`, '--window-size=1600,1000', 'about:blank'], { stdio: 'ignore' });
let ws;
try {
  let tab;
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      tab = await (await fetch(`http://127.0.0.1:9233/json/new?${process.env.AUDIT_BASE_URL ?? 'http://localhost:3000'}/play`, { method: 'PUT' })).json();
      break;
    } catch { await wait(100); }
  }
  if (!tab) throw new Error('Chrome did not start');
  ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
    if (pending.has(message.id)) { pending.get(message.id)(message); pending.delete(message.id); }
  };
  const call = (method, params = {}) => new Promise((resolve) => {
    const next = ++id;
    pending.set(next, resolve);
    ws.send(JSON.stringify({ id: next, method, params }));
  });
  await call('Page.enable');
  await call('Runtime.enable');
  if (process.env.SMOKE_FRONT_POWER === '1' || process.env.SMOKE_PILOT_KEYS === '1' || process.env.SMOKE_VIEW_SWITCH === '1') {
    await call('Page.addScriptToEvaluateOnNewDocument', { source: `
      window.__smokeRoots = new Set();
      window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = {
        supportsFiber: true, renderers: new Map(),
        inject(renderer) { const id = this.renderers.size + 1; this.renderers.set(id, renderer); return id; },
        onCommitFiberRoot(id, root) { window.__smokeRoots.add(root); },
        onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}
      };` });
    await call('Page.reload');
  }
  await wait(2500);
  const seat = process.env.SMOKE_SEAT === 'FO' ? 'First officer'
    : process.env.SMOKE_SEAT === 'CENTRE' ? 'Centre' : 'Captain';
  const selected = await call('Runtime.evaluate', { expression: `(() => {
    const button = [...document.querySelectorAll('button')].find(b => b.textContent.includes(${JSON.stringify(seat)}));
    button?.click(); return !!button;
  })()`, returnByValue: true });
  if (!selected.result?.result?.value) throw new Error('Crew selection failed');
  await wait(5000);
  if (process.env.SMOKE_FRONT_POWER === '1') {
    // Cold shader/asset loads can exceed five seconds, especially alongside
    // typecheck/build. Wait for the committed cockpit rather than false-failing
    // the audit before React has installed any aircraft subscribers.
    let ready = false;
    for (let attempt = 0; attempt < 100; attempt++) {
      const response = await call('Runtime.evaluate', {expression:`(() => {
        const seen=new Set();
        function walk(n) {
          if(!n||seen.has(n))return false;seen.add(n);
          for(let h=n.memoizedState;h;h=h.next) if(typeof h.memoizedState?.toggleBattery==='function')return true;
          return walk(n.child)||walk(n.sibling);
        }
        return [...window.__smokeRoots||[]].some(root=>walk(root.current));
      })()`,returnByValue:true});
      if (response.result?.result?.value) { ready=true; break; }
      await wait(300);
    }
    if(!ready)throw new Error('Cockpit did not finish loading: '+JSON.stringify(errors));
  }
  if (process.env.SMOKE_VIEW_SWITCH === '1') {
    const switchView = async (label) => {
      const response = await call('Runtime.evaluate', { expression: `(() => {
        const button = [...document.querySelectorAll('nav[aria-label="Cockpit settings"] button')]
          .find(b => b.textContent.includes(${JSON.stringify(label)}));
        button?.click();
        return !!button && button.getAttribute('aria-pressed') !== null;
      })()`, returnByValue: true });
      if (!response.result?.result?.value) throw new Error(`View switch missing: ${label}`);
      await wait(350);
      const current = await call('Runtime.evaluate', { expression: `(() => {
        const visited = new Set();
        function walk(node) {
          if (!node || visited.has(node)) return;
          visited.add(node);
          for (let hook = node.memoizedState; hook; hook = hook.next) {
            const state = hook.memoizedState;
            if (state?.camera?.isCamera && state?.scene?.isScene) return state.camera.position.toArray();
          }
          return walk(node.child) || walk(node.sibling);
        }
        for (const root of window.__smokeRoots) {
          const position = walk(root.current);
          if (position) return position;
        }
      })()`, returnByValue: true });
      return current.result?.result?.value;
    };
    const fo = await switchView('F/O');
    const centre = await switchView('CTR');
    const atPosition = (actual, expected) => actual?.length === 3 && actual.every((n,i) => Math.abs(n-expected[i]) < .001);
    if (!atPosition(fo, COCKPIT_VIEW_POSITIONS.fo) || !atPosition(centre, COCKPIT_VIEW_POSITIONS.centre)) {
      throw new Error(`Camera did not switch positions: ${JSON.stringify({ fo, centre })}`);
    }
    console.log('View switches moved the camera from first officer to centre');
  }
  if (process.env.SMOKE_FRONT_POWER === '1') {
    const powered = await call('Runtime.evaluate', { expression: `(() => {
      const visited = new Set();
      function walk(node) {
        if (!node || visited.has(node)) return;
        visited.add(node);
        let hook = node.memoizedState;
        while (hook) {
          const state = hook.memoizedState;
          if (state && typeof state.toggleGroundPower === 'function') return state;
          hook = hook.next;
        }
        return walk(node.child) || walk(node.sibling);
      }
      for (const root of window.__smokeRoots) {
        const state = walk(root.current);
        if (!state) continue;
        if (!state.electrical.groundPowerOn) state.toggleGroundPower();
        state.setStandbyPowerMode('AUTO');
        state.setOverhead('hydElec1', 1);
        state.toggleFuelPump('LEFT_FWD');
        if (${process.env.SMOKE_SWITCH_AUDIT === '1' || process.env.SMOKE_FRONT_SWITCH_AUDIT === '1' || process.env.SMOKE_CREW_OVERHEAD_AUDIT === '1'}) {
          if (!state.electrical.batteryOn) state.toggleBattery();
          state.setApuSwitch(true); state.tickApu(8);
        }
        if (${process.env.SMOKE_FRONT_SWITCH_AUDIT === '1'}) {
          state.setOverhead('hydElec1', 1); state.setOverhead('hydElec2', 1);
          state.setOverhead('irsLeft', 1); state.setOverhead('irsRight', 1);
          state.setOverhead('apuBleed', 1);
          state.setOverhead('start1', 1); state.setOverhead('start2', 1);
          state.tickSystems(5);
          state.setOverhead('fuel1', 1); state.setOverhead('fuel2', 1);
          state.tickSystems(60);
        }
        return true;
      }
      return false;
    })()`, returnByValue: true });
    if (!powered.result?.result?.value) throw new Error('Front-panel powered scenario failed to access aircraft state');
    await wait(1000);
  }
  if (process.env.SMOKE_PILOT_KEYS === '1') {
    const snapshot = async () => {
      const response = await call('Runtime.evaluate', { expression: `(() => {
        const visited = new Set();
        function walk(node) {
          if (!node || visited.has(node)) return;
          visited.add(node);
          for (let hook = node.memoizedState; hook; hook = hook.next) {
            const value = hook.memoizedState;
            if (value?.scene?.isScene && value?.camera?.isCamera) return value;
          }
          return walk(node.child) || walk(node.sibling);
        }
        for (const root of window.__smokeRoots) {
          const fiber = walk(root.current);
          if (!fiber) continue;
          const wheel = fiber.scene.getObjectByName('Captain_wheel_roll_pivot');
          const brake = fiber.scene.getObjectByName('Captain_left_toe_brake_pivot');
          return { wheel: wheel?.rotation.z, brake: brake?.rotation.x };
        }
      })()`, returnByValue: true });
      return response.result?.result?.value;
    };
    const before = await snapshot();
    if (before?.wheel === undefined || before?.brake === undefined) throw new Error('Pilot pivots not found in scene');
    for (const code of ['KeyD', 'KeyZ']) await call('Input.dispatchKeyEvent', { type: 'keyDown', code, key: code.slice(3).toLowerCase() });
    await wait(350);
    const active = await snapshot();
    if (Math.abs(active.wheel - before.wheel) < .2 || Math.abs(active.brake - before.brake) < .15) {
      throw new Error(`Pilot pivots did not respond: ${JSON.stringify({ before, active })}`);
    }
    for (const code of ['KeyD', 'KeyZ']) await call('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code.slice(3).toLowerCase() });
    await wait(350);
    const released = await snapshot();
    if (Math.abs(released.wheel - before.wheel) > .02 || Math.abs(released.brake - before.brake) > .02) {
      throw new Error(`Pilot pivots did not neutralize: ${JSON.stringify({ before, released })}`);
    }
    console.log('Pilot wheel and toe brake moved and returned to neutral');
  }
  if (process.env.SMOKE_POWER === '1') {
    await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1280, y: 230 });
    await wait(1500);
    await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: 920, y: 270, button: 'left', buttons: 1, clickCount: 1, modifiers: 1 });
    await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 920, y: 270, button: 'left', buttons: 0, clickCount: 1, modifiers: 1 });
    await wait(500);
  }
  await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: Number(process.env.SMOKE_X ?? 1280), y: Number(process.env.SMOKE_Y ?? 230) });
  await wait(1500);
  if (process.env.SMOKE_ZOOM_DELTA) {
    await call('Input.dispatchMouseEvent', { type: 'mouseWheel', x: Number(process.env.SMOKE_X ?? 1280),
      y: Number(process.env.SMOKE_Y ?? 230), deltaX: 0, deltaY: Number(process.env.SMOKE_ZOOM_DELTA) });
    await wait(400);
  }
  let controlPoint;
  if (process.env.SMOKE_SHELL_ROOF === '1') {
    const framed = await call('Runtime.evaluate', { expression: `(() => {
      const visited = new Set();
      function walk(node) {
        if (!node || visited.has(node)) return;
        visited.add(node);
        for (let hook = node.memoizedState; hook; hook = hook.next) {
          const state = hook.memoizedState;
          if (state?.camera?.isCamera && state?.scene?.isScene) return state;
        }
        return walk(node.child) || walk(node.sibling);
      }
      for (const root of window.__smokeRoots || []) {
        const state = walk(root.current);
        if (!state) continue;
        const windows = [];
        state.scene.traverse(node => { if (node.userData.windowNumber) windows.push(node.userData.windowNumber); });
        if (windows.sort().join(',') !== '1,1,2,2,3,3') throw new Error('Expected the six joined NG window apertures');
        state.camera.lookAt(.32, 1.68, .08);
        state.camera.quaternion.setFromEuler = function() { return this; };
        return windows;
      }
    })()`, returnByValue: true });
    if (!framed.result?.result?.value) throw new Error('Cannot frame shell roof inspection');
    console.log('Shell browser window layout verified:', framed.result.result.value);
    await wait(500);
  }
  if (process.env.SMOKE_OVERHEAD_AUDIT === '1') {
    await call('Emulation.setDeviceMetricsOverride', { width: 2000, height: 2000, deviceScaleFactor: 1, mobile: false });
    await wait(500);
    const audit = await call('Runtime.evaluate', { expression: `(() => {
      const visited = new Set();
      function walk(node) {
        if (!node || visited.has(node)) return;
        visited.add(node);
        for (let hook = node.memoizedState; hook; hook = hook.next) {
          const state = hook.memoizedState;
          if (state?.camera?.isCamera && state?.scene?.isScene) return state;
        }
        return walk(node.child) || walk(node.sibling);
      }
      for (const root of window.__smokeRoots || []) {
        const state = walk(root.current);
        if (!state) continue;
        const face = state.scene.getObjectByName('OVERHEAD_UNIFIED_FACE');
        if (!face) continue;
        face.geometry.computeBoundingBox();
        const bounds = face.geometry.boundingBox;
        const size = bounds.getSize(state.camera.position.clone());
        const axes = ['x', 'y', 'z'].sort((a,b) => size[a] - size[b]);
        const center = face.localToWorld(bounds.getCenter(state.camera.position.clone()));
        const normal = state.camera.position.clone().set(0,0,0);
        normal[axes[0]] = 1;
        normal.transformDirection(face.matrixWorld);
        if (normal.dot(state.camera.position.clone().sub(center)) < 0) normal.negate();
        const up = state.camera.up.clone().set(0,0,0);
        up[axes[1]] = 1;
        up.transformDirection(face.matrixWorld);
        if (up.dot(state.camera.up) < 0) up.negate();
        const right = up.clone().set(0,0,0);
        right[axes[2]] = 1;
        right.transformDirection(face.matrixWorld);
        const perpendicular = right.clone().cross(up).normalize();
        if (perpendicular.dot(normal) < 0) perpendicular.negate();
        normal.copy(perpendicular);
        const worldScale = face.getWorldScale(center.clone());
        const span = Math.max(size[axes[1]] * Math.abs(worldScale[axes[1]]), size[axes[2]] * Math.abs(worldScale[axes[2]]));
        const distance = span / (2 * Math.tan(20 * Math.PI / 180)) * 1.25;
        state.camera.position.copy(center).addScaledVector(normal, distance);
        state.camera.up.copy(up);
        state.camera.fov = 40;
        state.camera.lookAt(center);
        // Freeze mouse-look only in this disposable inspection browser page.
        // Otherwise CockpitCamera replaces lookAt on the very next frame.
        state.camera.quaternion.setFromEuler = function() { return this; };
        state.camera.updateProjectionMatrix();
        state.camera.updateMatrixWorld();
        const points = [];
        for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) {
          const p = face.localToWorld(center.clone().set(x,y,(bounds.min.z+bounds.max.z)/2)).project(state.camera);
          points.push({ x: (p.x+1)*1000, y: (1-p.y)*1000 });
        }
        const left = Math.floor(Math.min(...points.map(p => p.x)));
        const top = Math.floor(Math.min(...points.map(p => p.y)));
        return { size: size.toArray(), center: center.toArray(), normal: normal.toArray(),
          crop: { left, top, width: Math.ceil(Math.max(...points.map(p => p.x)))-left,
            height: Math.ceil(Math.max(...points.map(p => p.y)))-top } };
      }
    })()`, returnByValue: true });
    if (!audit.result?.result?.value) throw new Error('Cannot frame overhead for audit');
    console.log('Overhead browser inspection camera:', audit.result.result.value);
    await wait(1000);
    const settled = await call('Runtime.evaluate', { expression: `(() => {
      const visited = new Set();
      function walk(node) {
        if (!node || visited.has(node)) return;
        visited.add(node);
        for (let hook = node.memoizedState; hook; hook = hook.next) {
          const state = hook.memoizedState;
          if (state?.camera?.isCamera && state?.scene?.isScene) return state;
        }
        return walk(node.child) || walk(node.sibling);
      }
      for (const root of window.__smokeRoots || []) {
        const state = walk(root.current);
        if (!state) continue;
        const face = state.scene.getObjectByName('OVERHEAD_UNIFIED_FACE');
        if (!face) continue;
        const bounds = face.geometry.boundingBox;
        const rect = state.gl.domElement.getBoundingClientRect();
        const points = [];
        for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) {
          const p = face.localToWorld(state.camera.position.clone().set(x,y,(bounds.min.z+bounds.max.z)/2)).project(state.camera);
          points.push({ x: rect.left+(p.x+1)*rect.width/2, y: rect.top+(1-p.y)*rect.height/2 });
        }
        const left = Math.floor(Math.min(...points.map(p => p.x)));
        const top = Math.floor(Math.min(...points.map(p => p.y)));
        return { left, top, width: Math.ceil(Math.max(...points.map(p => p.x)))-left,
          height: Math.ceil(Math.max(...points.map(p => p.y)))-top };
      }
    })()`, returnByValue: true });
    if (!settled.result?.result?.value) throw new Error('Cannot measure settled overhead bounds');
    await writeFile((process.env.SMOKE_SCREENSHOT ?? 'assets/blender/inspection/overhead-browser-audit.png') + '.json',
      JSON.stringify({ ...audit.result.result.value, crop: settled.result.result.value }, null, 2));
  }
  if (process.env.SMOKE_SWITCH_AUDIT === '1' || process.env.SMOKE_FRONT_SWITCH_AUDIT === '1' || process.env.SMOKE_PEDESTAL_SWITCH_AUDIT === '1' || process.env.SMOKE_CREW_OVERHEAD_AUDIT === '1') {
    const controls = [];
    const files = process.env.SMOKE_CREW_AFT_AUDIT === '1' ? [] : process.env.SMOKE_FRONT_SWITCH_AUDIT === '1' ? ['front-panel']
      : process.env.SMOKE_PEDESTAL_SWITCH_AUDIT === '1' ? ['overhead-systems', 'throttle-quadrant'] : ['reference-overhead', 'fuel-pump-reference'];
    for (const file of files) {
      const b = await readFile(`public/models/${file}.glb`);
      const document = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)));
      if (file === 'front-panel') {
        controls.push(...document.nodes.filter(n => n.extras?.controlSubType === 'latching').map(n => ({
          ...n.extras, detentAngles: [0, -.33], detentLabels: ['OFF', 'ON'],
        })));
      } else if (file === 'overhead-systems') {
        const ids = ['fire1', 'fire2', 'fireApu', 'radioTransmit', 'speaker', 'parkingBrake'];
        controls.push(...document.nodes.filter(n => ids.includes(n.extras?.controlId)).map(n => ({
          ...n.extras, detentAngles: ['fire1','fire2','fireApu'].includes(n.extras.controlId) ? [.008,.025] : [-15.5*Math.PI/180, 15.5*Math.PI/180], detentLabels: ['OFF', 'ON'],
        })));
        for (const id of ['xpdr1','xpdr2','xpdr3','xpdr4','xpdrMode']) {
          const count = id === 'xpdrMode' ? 3 : 8;
          controls.push({controlId:id,controlType:'rotary',wrap:id !== 'xpdrMode',
            values:Array.from({length:count},(_,i)=>i),
            detentAngles:Array.from({length:count},(_,i)=>-2+4*i/(count-1))});
        }
      } else if (file === 'throttle-quadrant') {
        controls.push(...document.nodes.filter(n => ['fuel1','fuel2'].includes(n.extras?.controlId)).map(n => ({
          ...n.extras, detentAngles: [.27, -.27], detentLabels: ['CUTOFF', 'IDLE'],
        })));
        for (const id of ['throttle1','throttle2','flaps','speedBrake']) {
          const count = id.startsWith('throttle') ? 21 : id==='flaps' ? 9 : 3;
          controls.push({ controlId:id, controlType:'lever',
            values: id==='flaps' ? [0,1,2,5,10,15,25,30,40] : Array.from({length:count},(_,i)=>i*(id.startsWith('throttle') ? 5 : 1)),
            detentAngles:Array.from({length:count},(_,i)=>.42-.84*i/(count-1)) });
        }
      } else controls.push(...document.nodes.filter(n => n.extras?.controlId && n.extras?.detentAngles && n.extras.controlId !== 'APU_START').map(n => n.extras));
    }
    if (process.env.SMOKE_CREW_AFT_AUDIT === '1') {
      for (const id of ['irsLeft','irsRight']) controls.push({controlId:id,controlType:'rotary',
        detentAngles:[0,-Math.PI/4,-Math.PI/2,-3*Math.PI/4],detentLabels:['OFF','ALIGN','NAV','ATT']});
    }
    const inspect = async (id) => {
      const response = await call('Runtime.evaluate', { expression: `(() => {
        let aircraft, fiber;
        const visited = new Set();
        function walk(node) {
          if (!node || visited.has(node)) return;
          visited.add(node);
          for (let hook = node.memoizedState; hook; hook = hook.next) {
            const s = hook.memoizedState;
            if (s?.camera?.isCamera && s?.scene?.isScene) fiber = s;
            if (s?.overhead?.controls && typeof s.toggleBattery === 'function') aircraft = s;
          }
          walk(node.child); walk(node.sibling);
        }
        for (const root of window.__smokeRoots || []) walk(root.current);
        if (!fiber || !aircraft) return null;
        if (${process.env.SMOKE_PEDESTAL_SWITCH_AUDIT === '1'} && !window.__smokePedestalCamera) {
          fiber.camera.position.set(0, 1.75, -.65);
          fiber.camera.up.set(0, 0, 1);
          fiber.camera.lookAt(0, .42, -.65);
          fiber.camera.quaternion.setFromEuler = function() { return this; };
          fiber.camera.updateMatrixWorld();
          window.__smokePedestalCamera = true;
        }
        let target;
        fiber.scene.traverse(o => { if (o.userData.controlId === ${JSON.stringify(id)}) target = o; });
        if (!target) return null;
        const id = ${JSON.stringify(id)};
        const e = aircraft.electrical;
        const values = { BATTERY: +e.batteryOn, STANDBY_POWER: ['BAT', 'OFF', 'AUTO'].indexOf(e.standbyPowerMode),
          throttle1: aircraft.engines.throttle[0], throttle2: aircraft.engines.throttle[1],
          flaps: [0,1,2,5,10,15,25,30,40][aircraft.flightControls.flapIndex], speedBrake: aircraft.flightControls.speedBrakeIndex,
          APU_START: e.apuPhase === 'starting' ? 2 : e.apuSwitchOn ? 1 : aircraft.overhead.controls.apuSelector,
          GROUND_POWER: +e.groundPowerOn, BUS_TRANSFER: +e.busTransferAuto, APU_GENERATOR: +e.apuGeneratorOn,
          beacon: +aircraft.lighting.beaconOn, logoLight: +aircraft.lighting.logoLightOn,
          radioTransmit: +aircraft.audio.radioTransmitOn, speaker: +aircraft.audio.speakerOn,
          xpdr1: aircraft.transponder.digits[0], xpdr2: aircraft.transponder.digits[1],
          xpdr3: aircraft.transponder.digits[2], xpdr4: aircraft.transponder.digits[3], xpdrMode: aircraft.transponder.mode,
          wingLight: +aircraft.lighting.wingLightOn, wheelWellLight: +aircraft.lighting.wheelWellLightOn };
        let hit = target.getObjectByName('FIRE_GRIP_'+id) ?? target.getObjectByName('GRIP_'+id) ?? target.getObjectByName('Fuel switch cap '+id) ?? target;
        if (${process.env.SMOKE_CREW_OVERHEAD_AUDIT === '1'}) {
          let first, grip;
          target.traverse(o => {
            if (!o.isMesh) return;
            first ??= o;
            if (/TIP|PADDLE|GRIP|HANDLE/i.test(o.name) && !/COLLAR|INDEX|LABEL/i.test(o.name)) grip ??= o;
          });
          hit = grip ?? first ?? target;
        }
        const worldPoint = fiber.camera.position.clone();
        if (hit.isMesh) {
          hit.geometry.computeBoundingBox();
          hit.localToWorld(hit.geometry.boundingBox.getCenter(worldPoint));
        } else hit.getWorldPosition(worldPoint);
        const point = worldPoint.clone().project(fiber.camera);
        const rect = fiber.gl.domElement.getBoundingClientRect();
        const axis = ['stripRotary','rotary'].includes(target.userData.controlType) ? 'z' : target.userData.detentAxis ?? 'x';
        const standbyFace = fiber.scene.getObjectByName('STATIC_LENS_STANDBY_OFF');
        const standbyLegend = fiber.scene.getObjectByName('STATIC_TEXT_STANDBY_OFF');
        let activeLamp;
        const lampKey = id === 'xpdrMode' ? 'transponder' : id;
        fiber.scene.traverse(o => {if(o.userData.annunciator === lampKey && o.material) activeLamp=o.material.emissiveIntensity;});
        return { value: values[id] ?? (id in aircraft.fuel.pumps ? +aircraft.fuel.pumps[id] : aircraft.overhead.controls[id]),
          worldPoint: worldPoint.toArray(), cameraPosition: fiber.camera.position.toArray(),
          standbyFaceGlow: standbyFace?.material.emissiveIntensity,
          standbyLegendGlow: standbyLegend?.material.emissiveIntensity,
          activeLamp,
          angle: target.userData.controlType==='fireHandle' ? target.children[0].position.z
            : ['irsLeft','irsRight'].includes(id) ? target.children[1].rotation.z : target.rotation[axis], offset: target.position.x - (target.userData.baseX ?? target.position.x),
          x: rect.left + (point.x+1)*rect.width/2, y: rect.top + (1-point.y)*rect.height/2 };
      })()`, returnByValue: true });
      return response.result?.result?.value;
    };
    // Exercise the real fixed crew camera and its normal mouse-look limits.
    // No inspection-camera relocation, frozen quaternion, or enlarged FOV.
    const aimFromCrewSeat = async (id) => {
      if (process.env.SMOKE_CREW_OVERHEAD_AUDIT !== '1') return null;
      const target = await inspect(id);
      const response = await call('Runtime.evaluate', { expression: `(() => {
        const seen = new Set(); let fiber;
        function walk(n) {
          if (!n || seen.has(n)) return; seen.add(n);
          for (let h=n.memoizedState; h; h=h.next) if(h.memoizedState?.camera?.isCamera && h.memoizedState?.scene?.isScene) fiber=h.memoizedState;
          walk(n.child); walk(n.sibling);
        }
        for (const r of window.__smokeRoots || []) walk(r.current);
        if (!fiber) return null;
        const c=fiber.camera.clone(); const p=c.position.clone().fromArray(${JSON.stringify(target.worldPoint)});
        const rect=fiber.gl.domElement.getBoundingClientRect(); let best;
        for(let yaw=-150; yaw<=150; yaw+=5) for(let pitch=-50; pitch<=85; pitch+=5) {
          c.rotation.set(pitch*Math.PI/180, Math.PI+yaw*Math.PI/180, 0, 'YXZ'); c.updateMatrixWorld();
          const q=p.clone().project(c);
          if(q.z < -1 || q.z > 1 || Math.abs(q.x)>.90 || Math.abs(q.y)>.90) continue;
          const score=q.x*q.x+q.y*q.y;
          if(!best || score<best.score) best={yaw,pitch,score,
            mouseX:Math.max(rect.left+1,Math.min(rect.right-1,rect.left+(1-yaw/150)*rect.width/2)),
            mouseY:Math.max(rect.top+1,Math.min(rect.bottom-1,rect.top+(1-pitch/(pitch>=0 ? 85 : 50))*rect.height/2))};
        }
        return best;
      })()`, returnByValue: true });
      const plan=response.result?.result?.value;
      if (!plan) throw new Error('Control outside normal crew-seat look range: '+id);
      await call('Input.dispatchMouseEvent', {type:'mouseMoved',x:plan.mouseX,y:plan.mouseY,modifiers:0});
      await wait(1200);
      return plan;
    };
    const results = [];
    for (const control of controls) {
      const id = control.controlId;
      if (process.env.SMOKE_FRONT_SWITCH_AUDIT === '1' && ['n1','speed'].includes(id)) {
        await call('Runtime.evaluate',{expression:`(() => {
          const seen=new Set();function walk(n){if(!n||seen.has(n))return;seen.add(n);
            for(let h=n.memoizedState;h;h=h.next)if(typeof h.memoizedState?.setOverhead==='function')return h.memoizedState;
            return walk(n.child)||walk(n.sibling);}
          for(const root of window.__smokeRoots){const s=walk(root.current);if(s){s.setOverhead('autothrottle',1);return;}}
        })()`});
        await wait(200);
      }
      const states = [];
      let before = await inspect(id);
      if (!before) throw new Error(`Missing live switch: ${id}`);
      for (let step = 0; step < control.detentAngles.length * (control.values ? 2 : 1); step++) {
        const crewAim = await aimFromCrewSeat(id);
        if (crewAim) before = await inspect(id);
        const reverse = control.values && step >= control.detentAngles.length;
        const nextIndex = control.values ? control.values.indexOf(before.value)+(reverse ? -1 : 1) : 0;
        const index = control.values ? control.wrap ? (nextIndex+control.values.length)%control.values.length
          : Math.max(0,Math.min(control.values.length-1,nextIndex)) : (before.value + 1) % control.detentAngles.length;
        const expected = control.values ? control.values[index] : index;
        const click = { x: before.x, y: before.y, button: 'left', clickCount: 1, modifiers: (reverse ? 8 : 0) | (crewAim ? 1 : 0) };
        await call('Input.dispatchMouseEvent', { type: 'mousePressed', ...click, buttons: 1 });
        await call('Input.dispatchMouseEvent', { type: 'mouseReleased', ...click, buttons: 0 });
        await wait(650);
        const after = await inspect(id);
        const target = control.detentAngles[index];
        const actual = control.controlType === 'stripHorizontal' ? after.offset : after.angle;
        const wanted = control.controlType === 'stripHorizontal' ? target*.006 : target;
        if (after.value !== expected || Math.abs(actual - wanted) > .002) {
          throw new Error(`Switch audit failed ${id}: expected ${expected} at ${wanted}, got ${JSON.stringify(after)}`);
        }
        if (['radioTransmit','speaker','xpdrMode'].includes(id) && Boolean(after.activeLamp) !== Boolean(expected)) {
          throw new Error(`Selection/annunciator disagreement ${id}: ${JSON.stringify(after)}`);
        }
        states.push({ selection: after.value, label: control.detentLabels?.[expected], position: actual,
          ...(crewAim ? {crewAim, cameraPosition: after.cameraPosition} : {}) });
        if (id === 'STANDBY_POWER' && !crewAim) {
          if (after.standbyFaceGlow !== 0 || after.standbyLegendGlow !== (expected === 1 ? 1 : 0)) {
            throw new Error('Standby OFF annunciator mismatch: '+JSON.stringify(after));
          }
          const shot = await call('Page.captureScreenshot', { format: 'png',
            clip: { x: after.x-85, y: after.y-85, width: 170, height: 170, scale: 3 } });
          await writeFile(`assets/blender/inspection/standby-power-${control.detentLabels[expected].toLowerCase()}.png`,
            Buffer.from(shot.result.data, 'base64'));
        }
        if (id === 'vhfNav' && !crewAim) {
          const shot = await call('Page.captureScreenshot', { format: 'png',
            clip: { x: after.x-75, y: after.y-75, width: 150, height: 150, scale: 3 } });
          await writeFile(`assets/blender/inspection/navigation-toggle-${expected}.png`, Buffer.from(shot.result.data, 'base64'));
        }
        before = after;
      }
      results.push({ id, states });
      console.log(`Switch checked: ${id} (${states.length} positions)`);
    }
    if (files[0] === 'reference-overhead') {
      const states = [];
      for (const [expected, modifiers] of [[0, 8], [1, 0], [2, 0], [0, 0]]) {
        const crewAim = await aimFromCrewSeat('APU_START');
        const before = await inspect('APU_START');
        const click = { x: before.x, y: before.y, button: 'left', clickCount: 1, modifiers: modifiers | (crewAim ? 1 : 0) };
        await call('Input.dispatchMouseEvent', { type: 'mousePressed', ...click, buttons: 1 });
        await call('Input.dispatchMouseEvent', { type: 'mouseReleased', ...click, buttons: 0 });
        await wait(650);
        const after = await inspect('APU_START');
        const target = [-15.5*Math.PI/180, 0, 15.5*Math.PI/180][expected];
        if (after.value !== expected || Math.abs(after.angle-target) > .002) throw new Error('APU switch audit failed: '+JSON.stringify(after));
        states.push({ selection: expected, label: ['OFF', 'ON', 'START'][expected], position: after.angle,
          ...(crewAim ? {crewAim, cameraPosition:after.cameraPosition} : {}) });
      }
      results.push({ id: 'APU_START', states });
      console.log('APU OFF / ON / START / OFF verified through browser clicks');
    }
    if (files[0] === 'overhead-systems') {
      const before = await inspect('fireTest');
      const click = { x: before.x, y: before.y, button: 'left', clickCount: 1 };
      await call('Input.dispatchMouseEvent', { type: 'mousePressed', ...click, buttons: 1 });
      await wait(650);
      const held = await inspect('fireTest');
      await call('Input.dispatchMouseEvent', { type: 'mouseReleased', ...click, buttons: 0 });
      await wait(650);
      const released = await inspect('fireTest');
      if (held.value !== 1 || released.value !== 0) throw new Error('Momentary fire-test switch did not release');
      results.push({ id: 'fireTest', states: [{ selection: held.value, label: 'HELD', position: held.angle },
        { selection: released.value, label: 'RELEASED', position: released.angle }] });
      console.log('Fire test: held ON and released OFF verified');
    }
    const prefix = process.env.SMOKE_CREW_OVERHEAD_AUDIT === '1' ? `crew-${(process.env.SMOKE_SEAT ?? 'CAPTAIN').toLowerCase()}-${process.env.SMOKE_CREW_AFT_AUDIT === '1'?'aft-':''}`
      : files[0] === 'front-panel' ? 'front-' : files[0] === 'overhead-systems' ? 'pedestal-' : '';
    await writeFile(`assets/blender/inspection/${prefix}switch-browser-audit.json`, JSON.stringify(results, null, 2));
    console.log(`Verified ${results.length} switches through actual browser clicks`);
  }
  if (process.env.SMOKE_CONTROL_ID) {
    const projected = await call('Runtime.evaluate', { expression: `(() => {
      const visited = new Set();
      function walk(node) {
        if (!node || visited.has(node)) return;
        visited.add(node);
        for (let hook = node.memoizedState; hook; hook = hook.next) {
          const state = hook.memoizedState;
          if (state?.camera?.isCamera && state?.scene?.isScene) return state;
        }
        return walk(node.child) || walk(node.sibling);
      }
      for (const root of window.__smokeRoots || []) {
        const state = walk(root.current);
        if (!state) continue;
        let target;
        state.scene.traverse(o => { if(o.userData.controlId === ${JSON.stringify(process.env.SMOKE_CONTROL_ID)}) target = o; });
        if (!target) continue;
        window.__smokeControl = target;
        const point = target.getWorldPosition(state.camera.position.clone()).project(state.camera);
        const rect = state.gl.domElement.getBoundingClientRect();
        return { x: rect.left + (point.x + 1) * rect.width / 2, y: rect.top + (1-point.y) * rect.height / 2,
          rotationX: target.rotation.x };
      }
    })()`, returnByValue: true });
    controlPoint = projected.result?.result?.value;
    if (!controlPoint) throw new Error('Cannot project named front-panel control');
    console.log('Control position:', controlPoint);
  }
  if (controlPoint || (process.env.SMOKE_CLICK_X && process.env.SMOKE_CLICK_Y)) {
    await call('Runtime.evaluate', { expression: `(() => {
      window.__smokeAudioStarts = 0;
      window.__smokeCanvasText = [];
      const fillText = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function(text, ...args) {
        window.__smokeCanvasText.push(String(text));
        return fillText.call(this, text, ...args);
      };
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function(...args) {
        window.__smokeAudioStarts++;
        return start.apply(this, args);
      };
    })()` });
    const click = { x: controlPoint?.x ?? Number(process.env.SMOKE_CLICK_X), y: controlPoint?.y ?? Number(process.env.SMOKE_CLICK_Y), button: 'left', clickCount: 1, modifiers: 1 };
    await call('Input.dispatchMouseEvent', { type: 'mousePressed', ...click, buttons: 1 });
    await call('Input.dispatchMouseEvent', { type: 'mouseReleased', ...click, buttons: 0 });
    await wait(1000);
    if (process.env.SMOKE_EXPECT_TRAVEL_DEG) {
      const rotated = await call('Runtime.evaluate', { expression: 'window.__smokeControl?.rotation.x', returnByValue: true });
      const travel = Math.abs(rotated.result?.result?.value - controlPoint?.rotationX) * 180 / Math.PI;
      if (!Number.isFinite(travel) || Math.abs(travel - Number(process.env.SMOKE_EXPECT_TRAVEL_DEG)) > .01) {
        throw new Error(`Toggle travel mismatch: ${travel} degrees`);
      }
      console.log('Toggle total travel verified:', travel.toFixed(3), 'degrees');
    }
    const audio = await call('Runtime.evaluate', { expression: 'window.__smokeAudioStarts', returnByValue: true });
    if (!audio.result?.result?.value) throw new Error('Control click did not start an audio buffer');
    console.log('Control click started audio playback');
    if (process.env.SMOKE_EXPECT_AMBER_LEGEND) {
      const appearance = await call('Runtime.evaluate', { expression: `(() => {
        let root = window.__smokeControl;
        while (root?.parent) root = root.parent;
        let face, legend, border;
        root?.traverse(node => {
          if (node.userData.annunciator === ${JSON.stringify(process.env.SMOKE_EXPECT_AMBER_LEGEND)}) face = node;
          if (node.userData.annunciatorText === ${JSON.stringify(process.env.SMOKE_EXPECT_AMBER_LEGEND)}) {
            if (node.userData.annunciatorBorder) border = node; else legend = node;
          }
        });
        return { faceGlow: face?.material.emissiveIntensity, legendGlow: legend?.material.emissiveIntensity,
          borderGlow: border?.material.emissiveIntensity, amber: legend?.material.emissive.getHexString() };
      })()`, returnByValue: true });
      const value = appearance.result?.result?.value;
      if (value?.faceGlow !== 0 || value?.legendGlow !== 1 || value?.borderGlow !== .9 || value?.amber !== 'ffa000') {
        throw new Error('Amber annunciator appearance mismatch: '+JSON.stringify(value));
      }
      console.log('Amber warning verified: black glass, lit legend and outline');
    }
    if (process.env.SMOKE_EXPECT_CONTROL_VALUE !== undefined) {
      const selectedValue = await call('Runtime.evaluate', { expression: `(() => {
        const visited = new Set();
        function walk(node) {
          if (!node || visited.has(node)) return;
          visited.add(node);
          for (let hook = node.memoizedState; hook; hook = hook.next) {
            const state = hook.memoizedState;
            if (state?.overhead?.controls) return state.overhead.controls[${JSON.stringify(process.env.SMOKE_CONTROL_ID)}];
          }
          return walk(node.child) ?? walk(node.sibling);
        }
        for (const root of window.__smokeRoots || []) {
          const value = walk(root.current);
          if (value !== undefined) return value;
        }
      })()`, returnByValue: true });
      if (selectedValue.result?.result?.value !== Number(process.env.SMOKE_EXPECT_CONTROL_VALUE)) {
        throw new Error(`Control state mismatch: ${JSON.stringify(selectedValue.result?.result)}`);
      }
      console.log('Control selection verified:', selectedValue.result.result.value);
    }
    if (process.env.SMOKE_EXPECT_TEXT) {
      const text = await call('Runtime.evaluate', { expression: 'window.__smokeCanvasText', returnByValue: true });
      if (!text.result?.result?.value?.includes(process.env.SMOKE_EXPECT_TEXT)) {
        throw new Error(`Display did not render expected text: ${process.env.SMOKE_EXPECT_TEXT}; got ${JSON.stringify(text.result?.result?.value)}`);
      }
      console.log('Display updated with expected text:', process.env.SMOKE_EXPECT_TEXT);
    }
  }
  if (process.env.SMOKE_COMPONENT_VIEW) {
    const view = process.env.SMOKE_COMPONENT_VIEW;
    const position = view === 'seat' ? [0,1.08,-.10] : [.45,1.05,-.95];
    const target = view === 'seat' ? [.51,.68,-.70] : [0,.61,-.3575];
    await call('Runtime.evaluate', { expression: `(() => {
      const seen = new Set();
      function walk(node) {
        if (!node || seen.has(node)) return; seen.add(node);
        for (let hook=node.memoizedState; hook; hook=hook.next) {
          const s=hook.memoizedState;
          if (s?.camera?.isCamera && s?.scene?.isScene) {
            s.camera.position.set(...${JSON.stringify(position)});
            s.camera.up.set(0,1,0);
            s.camera.fov=${view === 'seat' ? 75 : 60};
            s.camera.updateProjectionMatrix();
            s.camera.lookAt(...${JSON.stringify(target)});
            s.camera.quaternion.setFromEuler=function(){ return this; };
            s.camera.updateMatrixWorld(); return;
          }
        }
        walk(node.child); walk(node.sibling);
      }
      for (const root of window.__smokeRoots || []) walk(root.current);
    })()` });
    await wait(800);
  }
  const screenshot = await call('Page.captureScreenshot', { format: 'png' });
  const output = process.env.SMOKE_SCREENSHOT ?? path.join(profile, 'overhead.png');
  await writeFile(output, Buffer.from(screenshot.result.data, 'base64'));
  console.log('Screenshot:', output);
  if (errors.length) throw new Error(JSON.stringify(errors));
  console.log('No browser runtime exceptions');
} finally {
  ws?.close();
  chrome.kill();
}
