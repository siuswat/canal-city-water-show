# Canal City Hakata — 3D Dancing Water & Aqua Panorama

An interactive 3D water fountain control and rhythm-director game modeled on **Canal City Hakata (キャナルシティ博多)** in Fukuoka — featuring Jon Jerde's 5-tier curved terracotta/ochre canyon around the **Sun Plaza Stage**, all **7 nozzle banks (81 controllable nozzles)**, and the **2,500-inch Canal Aqua Panorama** projection wall.

## Play Online
Once GitHub Pages is deployed:
**https://siuswat.github.io/canal-city-water-show/**

## Run Locally
Requires **Node.js 18+**:

```bash
git clone https://github.com/siuswat/canal-city-water-show.git
cd canal-city-water-show
npm install        # or: pnpm install
npm run dev        # open the local URL printed by Vite
```

Production build:

```bash
npm run build      # runs tsc --noEmit && vite build
```

## Features & 81-Nozzle Array
| Key | Bank | Japanese | Nozzles | Effect |
| --- | --- | --- | --- | --- |
| `1` | Air Shooters | エアシューター | 7 | Explosive 22m high-pressure columns |
| `2` | Mini Shooters | ミニシューター | 16 | Rapid-fire staccato sequential chase row |
| `3` | Swinging Oarsmen | スイングジェット | 12 | Twin-axis motorized articulating water ribbons |
| `4` | Crown Ring | クラウンリング | 12 | Concentric outward-blooming water ring |
| `5` | Laminar Arches | アーチジェット | 10 | Glassy parabolic jumping canal ribbons |
| `6` | Vortex Spinners | ロータリージェット | 8 | Twin-orifice corkscrew helix fans |
| `7` | Water Screen | ウォータースクリーン | 16 | Semicircular fine mist curtain |
| `Space` | Climax Surge | — | All 81 | Synchronized 24m cannon volley + Aqua Panorama burst |

## Controls & Modes
- **Director Mode:** Rhythm & cue performance across 4 synthesized showpieces (*Neo Genesis*, *Valkyrie Overture*, *Hakata Festival Splash*, *Blue Danube Serenade*) with a 60 fps Beat Cue Highway and S/A/B/C grading.
- **Live Console Mode:** Manual control with Hold/Latch pad triggers, Master Pressure / Oarsmen Aim (`Q` / `E`) / Chase Speed sliders, articulation & chase patterns, 6 underwater LED palettes, quick formations, and live sequence Record/Replay.
- **Auto Showcase Mode:** Full automated choreographed playback with 5 camera presets (`Stage`, `Nozzles`, `Balcony`, `Atrium`, `Auto`) and **Night / Dusk / Day** atmospheres.
- **Direct Canal Interaction:** Click the water basin to pulse nearby nozzles and ripples, or hold `Shift` + drag across the water to conduct jets live. Drag the sky to orbit and scroll to zoom (`V` cycles cameras, `M` mutes audio).
