# Canal City Hakata — 3D Dancing Water Fountain Simulator

An interactive 3D water fountain simulator modeled on **Canal City Hakata (キャナルシティ博多)** in Fukuoka — featuring Jon Jerde's 5-tier curved terracotta canyon around the **Sun Plaza Stage**, the **Grand Hyatt Fukuoka** hotel backdrop, all **10 nozzle banks (144 controllable nozzles)**, and the **2,500-inch Canal Aqua Panorama** water screen.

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

## 10-Channel DMX Fountain Array (144 Nozzles)
| Key | Bank | Japanese | Nozzles | Max Height | Inline Patterns / Effect |
| --- | --- | --- | --- | --- | --- |
| `1` | Punch Shooters | 強力エアシューター | 8 | 25 m | `Volley`, `Center Pair`, `Sweep`, `Alternate`, `Step` — compressed-air pneumatic water slugs |
| `2` | Fan Nozzles | ファンノズル | 12 | 5 m | `Dual Fan`, `V-Sheet`, `Peacock` — flat V-sheets & splayed peacock fans |
| `3` | Straight Matrix | ストレート噴水列 | 36 | 22 m | `Wave`, `L → R`, `R → L`, `Center`, `Sync`, `Stagger` — dual concave rows of vertical columns |
| `4` | Swing Whips | スイングジェット | 12 | 13 m | `S-Whip`, `Cross`, `Fan`, `Wave`, `Manual` — motorized articulating ribbons & crossing arcs |
| `5` | Bouquet Rings | サークルリング | 12 | 10 m | `12 Jets` — twin 6-jet circular flower-crown clusters |
| `6` | Super Geyser | センター大噴水 | 3 | 26 m | `26m Spire` — towering main spire + flanking liquid columns |
| `7` | Water Screen | ウォータースクリーン | 14 | 13 m | `Mist Veil` — rear semicircular projection curtain in front of Grand Hyatt Fukuoka |
| `8` | Side Long Arches | 両サイド超ロングアーチ | 4 | 19 m | `Bridge`, `Sweep`, `Left`, `Right`, `Alt` — 35 m crossing parabolic water bridges |
| `9` | Wiggle Fans | スイングファン | 11 | 5 m | `Wave`, `Mirror`, `Twist` — staggered concave arc of counter-phase S-wave whips |
| `0` | Circle Crown | 円形サークル噴水 | 32 | 19 m | `Crown`, `Spin`, `Spiral`, `Bloom` — twin flanking 16-jet 360° circular crowns |
| `Space` | Master Surge | — | All 144 | — | Synchronized full-array climax surge + Aqua Panorama burst |

## Controls & Modes
- **Console Mode (DMX Fader Desk):** Collapsible bottom 11-strip DMX console (`Desk: On` / `Desk: Off` or `H`) with:
  - Vertical **0–100%** pressure/height faders (drag, double-click to snap 0/100%, or keyboard arrows ±5% / `PageUp`/`PageDown` ±20%)
  - Per-bank `ON` latch and momentary `FIRE` buttons
  - Inline pattern dropdowns synced with the **Mixer** drawer
  - **Master** strip with master pressure fader, `SURGE`, and `ALL OFF`
- **Auto Show Mode:** Automated choreographed playback with **motorized DMX faders** that animate live with the show. Use **Take Over Faders** at any time to copy active levels into manual control without stopping the music.
  - *ADO — 新時代 (NEW GENESIS)* (19:00 Aqua Panorama)
  - *Ride of the Valkyries* (17:00 Classic · Wagner)
  - *Time to Say Goodbye* (Night Ballad · Bocelli & Brightman)
  - *The Blue Danube* (10:00 Classic · Johann Strauss II Waltz)
  - *Ob-La-Di, Ob-La-Da* (Happy New Year Daytime Show · The Beatles)
- **Audio Sync:** Switch between built-in **Offline Synth**, **YouTube** preset sync, or your own **MP3/WAV** file with live FFT auto-dance.
- **Atmosphere & Cameras:** 6 underwater LED palettes, 5 camera presets (`Stage`, `Nozzles`, `Balcony`, `Atrium`, `Auto`), and **Night / Dusk / Day** lighting.
- **Direct Canal Interaction:** Click the water basin to pulse nearby nozzles and ripples, or hold `Shift` + drag across the water to conduct jets live. Drag the sky to orbit and scroll to zoom (`V` cycles cameras, `M` mutes audio, `H` toggles the DMX desk).
