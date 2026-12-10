# 737-800 Overhead Panel Recreation Plan

## Overview
Recreate the Boeing 737-800 center overhead panel with accurate:
- Switch types, proportions, and colors
- Rotary knob detents and positions
- Push button guards and colors
- Annunciator colors and behavior
- Sound effects (toggle clicks, detent clicks)
- Panel layout and spacing

## Panel Sections (Left to Right, Top to Bottom)

### Section 1: IRS Mode Selectors (Top Left)
- 2× Rotary knobs: ALIGN / NAV / ATT
- White pointer, gray knurled body
- Detented rotation

### Section 2: Yaw Damper
- 1× Toggle switch: OFF / ON
- White tip, black bezel

### Section 3: Navigation Selectors
- 4× Toggle switches: VHF NAV (BOTH ON 1 / NORMAL / BOTH ON 2)
- IRS (BOTH ON L / NORMAL / BOTH ON R)
- FMC (BOTH ON L / NORMAL / BOTH ON R)

### Section 4: Crossfeed
- 1× Rotary knob: CROSS FEED
- White pointer, gray body

### Section 5: Fuel Pumps
- 4× Toggle switches: L FWD / L AFT / R FWD / R AFT
- OFF / ON positions
- White tips

### Section 6: Landing/Taxi/APU Lights
- 3× Toggle switches: LANDING L / LANDING R / TAXI / APU
- OFF / ON positions

### Section 7: Engine Start
- 1× Rotary selector: GRD / OFF / CONT / FLT
- BOTH / 1 / 2 positions
- Large knob with pointer

### Section 8: Electrical
- BATTERY: Toggle (OFF / ON)
- APU GEN: Toggle (OFF / ON)
- GEN 1: Toggle (OFF / ON)
- GEN 2: Toggle (OFF / ON)
- BUS TRANSFER: Toggle (AUTO / OFF)
- STANDBY PWR: Toggle (OFF / AUTO / BAT)
- DISCONNECT: 2× Push buttons (guarded)

### Section 9: Hydraulics
- ELEC 1: Toggle (OFF / ON)
- ELEC 2: Toggle (OFF / ON)
- ENG 1: Toggle (OFF / ON)
- ENG 2: Toggle (OFF / ON)

### Section 10: Bleed Air
- APU BLEED: Toggle (OFF / ON)
- ISOLATION VALVE: Toggle (CLOSE / AUTO / OPEN)
- PACK L: Toggle (OFF / AUTO / HIGH)
- PACK R: Toggle (OFF / AUTO / HIGH)

### Section 11: Air Conditioning
- TRIM AIR: Toggle (OFF / ON)
- RECIRC FAN L: Toggle (OFF / AUTO)
- RECIRC FAN R: Toggle (OFF / AUTO)
- EQUIP COOLING: Toggle (SUPPLY / EXHAUST / NORM)

### Section 12: Pressurization
- FLT ALT: Rotary knob (0-50,000 ft)
- LAND ALT: Rotary knob (0-14,000 ft)
- OUTFLOW VALVE: Toggle (CLOSE / AUTO / OPEN)

### Section 13: Anti-Ice
- WING ANTI-ICE: Toggle (OFF / ON)
- ENG 1 ANTI-ICE: Toggle (OFF / ON)
- ENG 2 ANTI-ICE: Toggle (OFF / ON)
- PROBE HEAT: Toggle (OFF / AUTO / ON)

### Section 14: Window Heat
- SIDE L: Toggle (OFF / ON)
- FWD L: Toggle (OFF / ON)
- FWD R: Toggle (OFF / ON)
- SIDE R: Toggle (OFF / ON)
- OVHT TEST: Push button (momentary)

### Section 15: Fire Protection
- FIRE 1: Push button (guarded, red)
- FIRE 2: Push button (guarded, red)
- FIRE APU: Push button (guarded, red)
- FIRE TEST: Push button (momentary)

### Section 16: Oxygen
- CREW: Toggle (OFF / ON)
- PASSENGER: Toggle (OFF / ON)

### Section 17: Equipment Cooling
- SUPPLY: Toggle (NORM / ALTN)
- EXHAUST: Toggle (NORM / ALTN)

### Section 18: Emer Exit Lights
- Toggle: OFF / ARMED / ON

### Section 19: No Smoking / Fasten Belts
- NO SMOKING: Toggle (OFF / AUTO / ON)
- FASTEN BELTS: Toggle (OFF / AUTO / ON)

### Section 20: Exterior Lights
- LOGO: Toggle (OFF / ON)
- POSITION: Toggle (STROBE / STEADY / OFF)
- ANTI-COLLISION: Toggle (OFF / ON)
- WING: Toggle (OFF / ON)
- WHEEL WELL: Toggle (OFF / ON)

### Section 21: Trim Air
- Toggle: OFF / ON

### Section 22: Dome White
- Rotary knob: BRIGHT / OFF / DIM

### Section 23: Panel Brightness
- Rotary knob: BRIGHT / OFF / DIM

## Component Specifications

### Toggle Switch
- Base: 15mm × 15mm black bezel
- Lever: 8mm × 4mm white tip
- Shaft: 2mm diameter metal
- Rotation: 15° on X-axis
- Detents: 2-3 positions
- Sound: 2kHz click, 50ms

### Rotary Knob
- Body: 25mm diameter, 15mm height
- Knurled edge: 0.5mm grooves
- Pointer: 2mm wide white line
- Rotation: 30-45° per detent
- Sound: 1.5kHz click, 30ms

### Push Button
- Cap: 12mm × 12mm
- Guard: Red flip-up (for fire)
- Travel: 2mm
- Sound: 3kHz click, 40ms

### Annunciator
- Lens: 10mm × 8mm
- Colors: Green (#00FF00), Amber (#FFAA00), Red (#FF0000), Blue (#0088FF)
- States: Off, On (steady), On (flashing)

## Materials

### Panel Surface
- Base color: #3A3A3A (dark gray)
- Roughness: 0.7
- Metallic: 0.1
- Texture: Fine grain noise

### Switch Components
- Toggle lever: #F5F5F5 (ivory white)
- Knob body: #E8E8E8 (light gray)
- Guard: #CC0000 (red)
- Bezel: #1A1A1A (black)

### Labels
- Font: Arial Narrow Bold
- Color: #FFFFFF (white)
- Size: 8-12pt

## Sound Effects

### Toggle Click
- Frequency: 2kHz
- Duration: 50ms
- Waveform: Square
- Attack: 5ms
- Decay: 45ms

### Rotary Detent
- Frequency: 1.5kHz
- Duration: 30ms
- Waveform: Square
- Attack: 3ms
- Decay: 27ms

### Push Button
- Frequency: 3kHz
- Duration: 40ms
- Waveform: Square
- Attack: 5ms
- Decay: 35ms

### Guard Flip
- Frequency: 1kHz
- Duration: 80ms
- Waveform: Sawtooth
- Attack: 10ms
- Decay: 70ms

## Implementation Steps

### Step 1: Create Component Library in Blender
- Toggle switch model
- Rotary knob model
- Push button model
- Annunciator model
- Label text objects

### Step 2: Create Panel Base
- Panel surface with texture
- Section dividers
- Mounting holes

### Step 3: Place Components
- Position all switches, knobs, buttons
- Add labels
- Group by section

### Step 4: Add Animations
- Toggle switch rotation
- Rotary knob detents
- Push button travel
- Annunciator flashing

### Step 5: Export GLB
- Named objects for each control
- Animations as named actions
- PBR materials

### Step 6: React Integration
- Load GLTF
- Add click handlers
- Add sound effects
- Add state management

### Step 7: Testing
- Visual comparison
- Functional testing
- Sound verification
