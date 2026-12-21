# 3D Dancing Water Show — 5 Interactive Fountain Venues

An interactive 3D water fountain control simulator and rhythm-director game built with **Three.js**, **TypeScript**, and **Vite**, featuring five real-world fountain plazas across Japan and Hong Kong — each with its own custom nozzle hardware, 3D architecture, lighting, PA announcements, and crowd behaviors.

## Play Online
Once GitHub Pages is deployed:
**https://siuswat.github.io/water-show/**

## Run Locally
Requires **Node.js 18+**:

```bash
git clone https://github.com/siuswat/water-show.git
cd water-show
npm install        # or: pnpm install
npm run dev        # open the local URL printed by Vite
```

Production build:

```bash
npm run build      # runs tsc --noEmit && vite build
```

## 5 Interactive Venues

| Venue | Location | Emitters / Banks | Audio | Highlights |
| --- | --- | --- | --- | --- |
| **Canal City Hakata** | Fukuoka, Japan | **144 nozzles** · 10 banks | Music (5 shows) | Sun Plaza Stage, Grand Hyatt backdrop, 2,500″ Aqua Panorama projection wall |
| **Sha Tin New Town Plaza** | Hong Kong | **287 emitters** · 8 banks | Music (4 shows) | 7/F NTP Sky Garden, central 180° Silver Dome Water Fan, linear RGB LED troughs |
| **Tung Chung Citygate Outlets** | Lantau, HK | **165 nozzles** · 6 zones | Ambient (no music) | Walkable 16×12 square paver grid, randomized corner jets, live crowd & runners |
| **Tat Tung Road Garden** | Tung Chung, HK | **11 nozzles** · 4 banks | Ambient (no music) | Raised sandstone pool beneath white tensile pavilion roof, alcove goblet veil |
| **大阪の寝屋川公園 (Neyagawa Park)** | Osaka, Japan | **43 nozzles** · 4 banks | Ambient (no music) | Circular brick splash pad, 24 parabolic dome arches, frothy center geysers & kids |

### Venue Details

#### 1. Canal City Hakata (`canal-city`)
- **144 nozzles across 10 banks**: Punch Shooters (`1`, 8), V-Fan & Peacock Nozzles (`2`, 12), Straight Matrix (`3`, 36), Swing Whips (`4`, 12), Bouquet Rings (`5`, 12), Super Geyser (`6`, 3), Water Screen (`7`, 14), 35m Side Long Arches (`8`, 4), S-wave Wiggle Fans (`9`, 11), and twin flanking Circle Crowns (`0`, 32).
- **Aqua Panorama** real-time projection wall, moving-head beams, and 5 musical shows synced to **YouTube**, custom **MP3**, or built-in **Offline Synth**.

#### 2. Sha Tin New Town Plaza (`shatin-ntp`)
- **287 emitters across 8 banks** at 7/F NTP Sky Garden: 5 Air Spires (`1`), 7 feathery High Shooters (`2`), 160-jet 2D Floor Matrix (`3`), 48-jet Rear Curtain (`4`), 48-jet Twin Wing Blocks (`5`), 3 rotating Calyx Vortex Cones (`6`), central 180° Silver Dome Water Fan (`7`), and Plaza Fog & Center Plume (`8`).
- **4 musical shows** with YouTube sync, MP3 upload, or Offline Synth.

#### 3. Tung Chung Citygate Outlets — Kinetica Fountain Square (`tung-chung`)
- **165 identical recessed square-corner nozzles** (11m max height) set under every interior corner of a 16×12 granite paver grid across 6 control zones (`1`–`6`). Every push varies power and randomly chooses active nozzles inside the zone (Pad `1` `Rand Burst` fires tight nearby high-power clusters).
- **3 ambient displays** (no music).
- **Live interactive plaza crowd**:
  - Perimeter adult audience watching and filming around all 4 sides.
  - **8 animated adults eating takeaway food** (burgers, fries cartons, ice cream cones, drink cups), including 2 seated on the south granite benches.
  - **9 reactive kids** who run into the splash zone when water fires, hop around active jets, and jog back to their parents when the water stops.
  - **5 sprinting crossing pedestrians** who size up gaps and run across trying not to get wet while weaving around and shielding from firing plumes.

#### 4. Tat Tung Road Garden (`tat-tung`)
- **11 nozzles across 4 banks** beside Ngong Ping Cable Car Tung Chung Station beneath the white tensile membrane pavilion roof: 6 slender universal Front Jets (`1`), 1 flared rear Alcove Goblet water veil (`2`), 3 universal Side Pool jets (`3`), and 1 universal Center Boost jet (`4`).
- **2 ambient scenes** (daytime & evening lantern pool, no music).

#### 5. 大阪の寝屋川公園 — Osaka Neyagawa Park (`neyagawa`)
- **43 nozzles across 4 banks** on a flush circular terracotta brick splash pad bordered by a yellow boundary ring, circular slotted trench drain, 48 alternating square deck plates, and central galvanized safety guardrail:
  - `1` Outer Arches (**24** inward-curving parabolic streams forming a 360° water dome)
  - `2` Inner Ring (**12** mid-pad spray jets)
  - `3` Center Geyser (**1** towering frothy white central plume up to 10m)
  - `4` Center Crown (**6** heavy frothy vertical foam columns ringing the center)
- Surrounding park landmarks: curved brick retaining wall with railing, curved arched pergola, terraced grass & concrete steps, stepped tan-brick wading water channel (水路), twin-pylon clock tower, white food truck (キッチンカー), summer trees, and distant red-and-white tower.
- **2 ambient summer splash cycles** (no music), plus **12 reactive summer kids** (with sun hats, kept strictly outside the central guardrail) and **20 watching parents** outside the yellow line.

## Modes & Controls
- **Director Mode:** Rhythm & cue performance across musical shows (Canal City & Sha Tin) with a Beat Cue Highway and S/A/B/C grading.
- **Live Console Mode:** Manual pad control (`1`–`0` / `Space` Surge), Master Pressure, Chase Speed, pattern/mode toggles, LED palettes, quick formations, and live sequence Record/Replay.
- **Auto Showcase Mode:** Automated choreographed playback for any venue.
- **Keyboard & Camera Shortcuts:**
  - `1`–`0` — Fire venue fountain banks
  - `Space` — Synchronized Climax / Full Surge
  - `Q` / `E` — Manual Swing Whips aim (Canal City)
  - `V` — Cycle camera presets (`Stage`, `Nozzles`, `Balcony`, `Atrium`, `Auto`)
  - `A` — Venue-aware Pre-Show PA voice announcement
  - `H` — Hide / show bottom pad deck
  - `M` — Mute audio
  - **Night / Dusk / Day** — Smooth lighting atmosphere switch
- **Direct Water Interaction:** Click the basin/splash pad to pulse nearby nozzles and ripples, or hold `Shift` + drag to conduct jets live. Drag the sky to orbit and scroll to zoom.
