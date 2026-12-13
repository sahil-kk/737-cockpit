"use client";

import { useState } from 'react';
import { useAircraftStore } from '@/store/aircraftStore';
import { DOOR_IDS, type FireZone } from '@/simulation/AircraftState';
import { irsAlignmentSeconds } from '@/simulation/systems/overhead';

const label = (id: string) => id.replaceAll('_', ' ').toLowerCase();
const box = 'flex items-center gap-1';

/** Instructor / cabin / ground-crew inputs. These are the physical conditions
 * the cockpit systems react to; they are not cockpit controls themselves. */
export function InstructorStation() {
  const s = useAircraftStore();
  const [persistent, setPersistent] = useState(false);
  const [lat, setLat] = useState(String(s.environment.latitude));
  const [lon, setLon] = useState(String(s.environment.longitude));
  const f = s.fireProtection;
  const align = irsAlignmentSeconds(s);
  return <details className="hud-panel absolute left-3 top-3 max-h-[80vh] w-72 overflow-y-auto p-2 text-xs text-paper">
    <summary className="hud-btn list-none">Instructor station</summary>
    <fieldset className="mt-2 space-y-1"><legend className="hud-label">Fire / overheat</legend>
      <label className={box}><input type="checkbox" checked={persistent} onChange={e => setPersistent(e.target.checked)} /> persistent (needs 2nd bottle)</label>
      {(['engine1', 'engine2', 'apu'] as FireZone[]).map(zone => <label key={zone} className={box}>
        <input type="checkbox" checked={f.fire[zone]} onChange={e => s.setFire(zone, e.target.checked, persistent)} /> {zone} fire</label>)}
      {([0, 1] as const).map(i => <label key={i} className={box}>
        <input type="checkbox" checked={f.overheat[i]} onChange={e => s.setEngineOverheat(i, e.target.checked)} /> engine {i + 1} overheat</label>)}
      {([0, 1] as const).flatMap(engine => ([0, 1] as const).map(loop => <label key={`${engine}${loop}`} className={box}>
        <input type="checkbox" checked={f.loopFault[engine][loop]} onChange={e => s.setDetectorLoopFault(engine, loop, e.target.checked)} />
        engine {engine + 1} loop {loop ? 'B' : 'A'} fault</label>))}
      <label className={box}><input type="checkbox" checked={f.apuLoopFault} onChange={e => s.setApuLoopFault(e.target.checked)} /> APU detector fault</label>
      {(['fwd', 'aft'] as const).map(zone => <label key={zone} className={box}>
        <input type="checkbox" checked={f.cargoSmoke[zone]} onChange={e => s.setCargoSmoke(zone, e.target.checked)} /> {zone} cargo smoke</label>)}
      {(['fwd', 'aft'] as const).flatMap(zone => ([0, 1] as const).map(loop => <label key={`${zone}${loop}`} className={box}>
        <input type="checkbox" checked={f.cargoLoopFault[zone][loop]} onChange={e => s.setCargoLoopFault(zone, loop, e.target.checked)} />
        {zone} cargo loop {loop ? 'B' : 'A'} fault</label>))}
      <div>Cargo bottle: {f.cargoBottleDischarged ? 'discharged' : 'charged'}</div>
    </fieldset>
    <fieldset className="mt-2 space-y-1"><legend className="hud-label">Electrical</legend>
      {([0, 1, 2] as const).map(i => <label key={i} className={box}>
        <input type="checkbox" checked={s.electrical.trFailed[i]} onChange={e => s.setTrFailed(i, e.target.checked)} /> TR{i + 1} failed</label>)}
      <div>Battery charge {(s.electrical.batteryCharge * 100).toFixed(0)}%</div>
    </fieldset>
    <fieldset className="mt-2 space-y-1"><legend className="hud-label">Doors</legend>
      {DOOR_IDS.map(id => <label key={id} className={box}>
        <input type="checkbox" checked={s.doors.open[id]} onChange={e => s.setDoorOpen(id, e.target.checked)} /> {label(id)} open</label>)}
      <label className={box}><input type="checkbox" checked={s.doors.flightDeckDoorOpen}
        onChange={e => s.setFlightDeckDoorOpen(e.target.checked, true)} /> flight-deck door open (from cabin)</label>
      <div className="flex flex-wrap gap-1">
        <button type="button" className="rounded bg-white/10 px-2 py-0.5 hover:bg-white/20" onClick={() => s.requestFlightDeckAccess(false)}>keypad: request entry</button>
        <button type="button" className="rounded bg-white/10 px-2 py-0.5 hover:bg-white/20" onClick={() => s.requestFlightDeckAccess(true)}>keypad: emergency code</button>
      </div>
      <label className={box}><input type="checkbox" checked={s.doors.lockFailed} onChange={e => s.setDoorLockFailed(e.target.checked)} /> door lock failed</label>
    </fieldset>
    <fieldset className="mt-2 space-y-1"><legend className="hud-label">Calls</legend>
      <div className="flex gap-1">
        <button type="button" className="rounded bg-white/10 px-2 py-0.5 hover:bg-white/20" onClick={() => s.incomingCall('cabin')}>cabin calls flight deck</button>
        <button type="button" className="rounded bg-white/10 px-2 py-0.5 hover:bg-white/20" onClick={() => s.incomingCall('ground')}>ground calls</button>
      </div>
      <div>Cabin chimes from ATTEND: {s.communications.attendantChimeCount} · nose-gear horn: {s.communications.groundHornActive ? 'SOUNDING' : 'off'}</div>
    </fieldset>
    <fieldset className="mt-2 space-y-1"><legend className="hud-label">Position / IRS</legend>
      <div className="flex gap-1">
        <input aria-label="Latitude" className="w-20 rounded bg-white/10 px-1" value={lat} onChange={e => setLat(e.target.value)} />
        <input aria-label="Longitude" className="w-20 rounded bg-white/10 px-1" value={lon} onChange={e => setLon(e.target.value)} />
        <button type="button" className="rounded bg-white/10 px-2 py-0.5 hover:bg-white/20" onClick={() => s.setAircraftPosition(Number(lat), Number(lon))}>set</button>
      </div>
      <div>True position {s.environment.latitude.toFixed(2)}, {s.environment.longitude.toFixed(2)} · align {Number.isFinite(align) ? `${(align / 60).toFixed(1)} min` : 'impossible'}</div>
      <div>CDU entry e.g. N4727W12218, then POS</div>
      <label className={box}><input type="checkbox" checked={s.environment.irsFastAlign} onChange={e => s.setIrsFastAlign(e.target.checked)} /> fast align (60 s, training)</label>
    </fieldset>
    <fieldset className="mt-2"><legend className="hud-label">Recorders / oxygen</legend>
      <div>CVR {Math.floor(s.recorders.cvrRecordedSeconds / 60)} min stored · erased {s.recorders.cvrErasedCount}×</div>
      <div>FDR {Math.floor(s.recorders.fdrRecordedSeconds / 60)} min recorded</div>
      <div>Crew O₂ {s.oxygen.crewBottlePsi.toFixed(0)} psi · passenger generators {s.oxygen.passengerMasksDeployed
        ? `${Math.ceil(s.oxygen.passengerGeneratorSeconds / 60)} min left` : 'stowed'}</div>
    </fieldset>
  </details>;
}
