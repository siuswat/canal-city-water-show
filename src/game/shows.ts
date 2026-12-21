import {
  ChoreographyEvent,
  CueEvent,
  DrumHit,
  ShowDefinition,
  SynthNote,
  VenueId,
} from '../types/fountain';

/**
 * 19:00 AQUA PANORAMA FEATURE: ADO — 新時代 (NEW GENESIS)
 * Real YouTube Track: https://www.youtube.com/watch?v=__xQgvgZaLs (show begins at 0:07 -> ~3:46)
 * Choreographed specifically around Ado's New Genesis structure:
 * - 0:07–0:20 Intro burst & shimmer
 * - 0:32–0:44 Twin tall flanking columns & low dance
 * - 0:44–1:16 Chorus 1 Punch Shooters + Side Long Arches
 * - 1:58–2:07 Wiggle Whips + Twin Side Circle Crowns + Crossing Side Arches
 * - 2:07–2:14 Tall Rear Curved Matrix Wall
 * - 2:14–2:21 Radial Peacock Finger Fans + Right Arch
 * - 3:30–3:46 Dual Crossing Side Long Arches + 144-Nozzle Grand Finale
 */
function buildNewGenesisShow(): ShowDefinition {
  const bpm = 136;
  const totalBeats = 496; // ~219s matching 0:07 -> 3:46 of __xQgvgZaLs
  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  const chords = [
    [53, 60, 65, 68], // Fm
    [49, 61, 65, 68], // Db
    [51, 63, 67, 70], // Eb
    [48, 60, 63, 67], // Cm
  ];
  const bassRoots = [41, 37, 39, 36];

  const hookMelody = [
    { off: 0, dur: 0.7, midi: 77 },
    { off: 0.75, dur: 0.7, midi: 75 },
    { off: 1.5, dur: 0.45, midi: 72 },
    { off: 2.0, dur: 0.9, midi: 75 },
    { off: 3.0, dur: 0.9, midi: 77 },
    { off: 4.0, dur: 0.7, midi: 80 },
    { off: 4.75, dur: 0.7, midi: 79 },
    { off: 5.5, dur: 0.45, midi: 75 },
    { off: 6.0, dur: 1.8, midi: 77 },
  ];

  // Offline fallback score across all 124 bars (only heard if user chooses Offline Synth)
  for (let bar = 0; bar < totalBeats / 4; bar++) {
    const b0 = bar * 4;
    const ch = chords[bar % 4];
    const root = bassRoots[bar % 4];
    const isChorus =
      (bar >= 21 && bar < 39) || (bar >= 63 && bar < 84) || bar >= 106;
    const isBreak = bar >= 52 && bar < 63;

    for (const m of ch) {
      notes.push({
        beat: b0,
        durationBeats: 3.8,
        midi: m,
        voice: 'pad',
        velocity: isChorus ? 0.62 : 0.44,
      });
    }

    if (!isBreak) {
      const step = isChorus ? 0.5 : 1;
      for (let s = 0; s < 4; s += step) {
        notes.push({
          beat: b0 + s,
          durationBeats: step * 0.82,
          midi: root + (s % 1 === 0.5 ? 12 : 0),
          voice: 'bass',
          velocity: isChorus ? 0.76 : 0.54,
        });
      }
    }

    for (let s = 0; s < 8; s++) {
      notes.push({
        beat: b0 + s * 0.5,
        durationBeats: 0.38,
        midi: ch[s % ch.length] + 12,
        voice: 'arp',
        velocity: isBreak ? 0.65 : 0.45,
      });
    }

    if (bar % 2 === 0 && bar >= 4 && !isBreak) {
      for (const m of hookMelody) {
        notes.push({
          beat: b0 + m.off,
          durationBeats: m.dur,
          midi: m.midi + (isChorus ? 0 : -12),
          voice: isChorus ? 'lead' : 'strings',
          velocity: isChorus ? 0.8 : 0.56,
        });
      }
    }

    for (let beat = 0; beat < 4; beat++) {
      if (!isBreak) {
        drums.push({ beat: b0 + beat, type: 'kick', velocity: isChorus ? 0.92 : 0.72 });
        if (beat === 1 || beat === 3) {
          drums.push({ beat: b0 + beat, type: 'snare', velocity: isChorus ? 0.82 : 0.6 });
        }
      }
      drums.push({ beat: b0 + beat + 0.5, type: 'hat', velocity: isChorus ? 0.65 : 0.4 });
    }
    if (bar === 21 || bar === 63 || bar === 106) {
      drums.push({ beat: b0, type: 'crash', velocity: 0.88 });
    }
  }

  choreography.push(
    {
      // 0:08–0:22 Intro: Screen shimmer, Geyser centerpiece & opening V-Fans
      beat: 0,
      durationBeats: 32,
      banks: { screen: 0.9, geyser: 0.72, fan: 0.72, matrix: 0.48 },
      palette: 'neogenesis',
      projection: 'cyber',
      fanStyle: 'sheet',
      swingMode: 'fan',
      archMode: 'sweep',
      chaseMode: 'center-out',
      punchOnBeats: [0],
      bannerTitle: 'ADO — 新時代 (NEW GENESIS)',
      bannerSubtitle: 'Real Track Sync · 144 Canal City Nozzles',
    },
    {
      // 0:22–0:32 Verse 1 Build: S-Whips, Wiggle Fans, Rings & Matrix Wave
      beat: 32,
      durationBeats: 24,
      banks: { matrix: 0.8, swing: 0.8, fan: 0.85, ring: 0.7, screen: 0.85, wiggle: 0.85 },
      fanStyle: 'dual',
      swingMode: 'whip',
      chaseMode: 'ltr',
      wiggleMode: 'wave',
    },
    {
      // 0:32–0:44 Twin tall flanking plumes, Straight Wall, Circle Crown & Punch Pairs
      beat: 56,
      durationBeats: 28,
      banks: { matrix: 0.92, geyser: 0.88, punch: 0.82, fan: 0.9, screen: 0.9, circle: 0.96 },
      fanStyle: 'peacock',
      punchPattern: 'center-pair',
      swingMode: 'fan',
      chaseMode: 'center-out',
      circleMode: 'crown',
      punchOnBeats: [0, 2],
    },
    {
      // 0:44–1:16 Chorus 1: Punch Shooters + Wiggle Fans + Circle Crown + Side Arches
      beat: 84,
      durationBeats: 72,
      banks: {
        punch: 0.95,
        fan: 0.95,
        matrix: 0.9,
        swing: 0.95,
        ring: 0.85,
        geyser: 0.9,
        screen: 0.9,
        arch: 0.92,
        wiggle: 0.92,
        circle: 0.95,
      },
      fanStyle: 'dual',
      punchPattern: 'volley',
      swingMode: 'cross',
      archMode: 'sweep',
      chaseMode: 'wave',
      wiggleMode: 'mirror',
      circleMode: 'spin',
      punchOnBeats: [0, 2],
      climax: true,
      bannerTitle: 'NEW GENESIS CHORUS',
      bannerSubtitle: 'Punch Shooters, Wiggle Fans & Circle Crown',
    },
    {
      // 1:16–1:58 Verse 2 / Dance Break
      beat: 156,
      durationBeats: 96,
      banks: { fan: 0.84, matrix: 0.78, swing: 0.88, ring: 0.85, screen: 0.88, punch: 0.75, wiggle: 0.88, circle: 0.78 },
      palette: 'prism',
      projection: 'aurora',
      fanStyle: 'peacock',
      swingMode: 'whip',
      chaseMode: 'rtl',
      wiggleMode: 'twist',
      circleMode: 'spiral',
      punchOnBeats: [0],
    },
    {
      // 1:58–2:07 Authentic __xQgvgZaLs @ t=126s: Wiggle Whips + Twin Side Circle Crowns + Crossing Arches
      beat: 252,
      durationBeats: 20,
      banks: { arch: 0.96, wiggle: 0.96, circle: 0.62, matrix: 0.35, screen: 0.72 },
      palette: 'neogenesis',
      projection: 'cyber',
      archMode: 'bridge',
      wiggleMode: 'wave',
      circleMode: 'crown',
      chaseMode: 'ltr',
      punchOnBeats: [8],
      bannerTitle: 'WIGGLE WHIPS & CROSSING ARCHES',
      bannerSubtitle: 'Staggered S-Wave Whips × Twin Side Circle Crowns',
    },
    {
      // 2:07–2:14 Wiggle drops out as tall rear curved Straight Matrix wall erupts
      beat: 272,
      durationBeats: 16,
      banks: { matrix: 1.0, circle: 0.88, geyser: 0.72, screen: 0.82 },
      chaseMode: 'wave',
      circleMode: 'crown',
    },
    {
      // 2:14–2:21 Radial Peacock finger fans with right answering arch
      beat: 288,
      durationBeats: 14,
      banks: { fan: 0.96, arch: 0.92, circle: 0.72, matrix: 0.45, screen: 0.78 },
      archMode: 'right',
      fanStyle: 'peacock',
      circleMode: 'spin',
      chaseMode: 'rtl',
    },
    {
      // 2:22–3:08 Calm Bridge: Aqua Screen projection, Circle Crown, Peacock Fans & gentle swells
      beat: 302,
      durationBeats: 106,
      banks: {
        screen: 0.86,
        fan: 0.78,
        ring: 0.76,
        matrix: 0.62,
        swing: 0.68,
        geyser: 0.6,
        arch: 0.55,
        circle: 0.92,
      },
      palette: 'sakura',
      projection: 'aurora',
      fanStyle: 'peacock',
      swingMode: 'wave',
      archMode: 'alternate',
      chaseMode: 'center-out',
      circleMode: 'bloom',
      bannerTitle: 'GLOWING CANAL BRIDGE',
      bannerSubtitle: 'Aqua Screen Projection & Circle Crown',
    },
    {
      // 3:08–3:30 Final Crescendo: Straight Matrix Wall rising with Punch Volleys & Wiggle Fans
      beat: 408,
      durationBeats: 48,
      banks: {
        punch: 0.94,
        fan: 0.94,
        matrix: 1.0,
        swing: 0.92,
        ring: 0.88,
        geyser: 0.9,
        screen: 0.92,
        arch: 1.0,
        wiggle: 0.92,
        circle: 1.0,
      },
      palette: 'neogenesis',
      projection: 'cyber',
      fanStyle: 'dual',
      punchPattern: 'step',
      swingMode: 'cross',
      archMode: 'sweep',
      chaseMode: 'all',
      wiggleMode: 'twist',
      circleMode: 'spiral',
      punchOnBeats: [0, 2],
      climax: true,
      bannerTitle: 'FINAL CRESCENDO',
      bannerSubtitle: 'Straight Wall Rising into 3:30 Bridge',
    },
    {
      // 3:30–3:46 Iconic Dual Crossing Side Long Arches + 144-Nozzle Grand Finale!
      beat: 456,
      durationBeats: 42,
      banks: {
        punch: 1.0,
        fan: 1.0,
        matrix: 1.0,
        swing: 1.0,
        ring: 1.0,
        geyser: 1.0,
        screen: 1.0,
        arch: 1.0,
        wiggle: 1.0,
        circle: 1.0,
      },
      palette: 'neogenesis',
      projection: 'fireworks',
      fanStyle: 'dual',
      punchPattern: 'volley',
      swingMode: 'cross',
      archMode: 'bridge',
      chaseMode: 'alternate',
      wiggleMode: 'wave',
      circleMode: 'crown',
      punchOnBeats: [0, 2],
      climax: true,
      bannerTitle: 'DUAL CROSSING ARCH FINALE',
      bannerSubtitle: 'Both 35m Side Cannons × All 144 Nozzles',
    }
  );

  let cueId = 1;
  const push = (
    beat: number,
    bank: CueEvent['bank'],
    durationBeats: number,
    type: CueEvent['type'],
    extra: Partial<Omit<CueEvent, 'id' | 'beat' | 'bank' | 'durationBeats' | 'type'>> = {}
  ) => {
    cues.push({ id: cueId++, beat, bank, durationBeats, type, ...extra });
  };

  // 0:08–0:22 Intro (Beats 0..32)
  push(4, 'screen', 6, 'hold', { label: '7 · SCREEN' });
  push(10, 'geyser', 4, 'hold', { label: '6 · GEYSER' });
  push(16, 'fan', 4, 'hold', { fanStyle: 'sheet', label: '2 · V-FAN' });
  push(22, 'matrix', 4, 'hold', { chaseMode: 'center-out', label: '3 · MATRIX' });
  push(28, 'fan', 3, 'hold', { fanStyle: 'peacock', label: '2 · PEACOCK' });

  // 0:22–0:32 Verse 1 Build (Beats 32..56)
  push(32, 'swing', 4, 'hold', { swingMode: 'whip', label: '4 · S-WHIP' });
  push(36, 'wiggle', 4, 'hold', { wiggleMode: 'wave', label: '9 · WIGGLE' });
  push(38, 'ring', 2.5, 'tap', { label: '5 · RING' });
  push(44, 'matrix', 4, 'hold', { chaseMode: 'ltr', label: '3 · MATRIX' });
  push(48, 'circle', 4, 'hold', { circleMode: 'spin', label: '0 · CIRCLE' });
  push(50, 'fan', 4, 'hold', { fanStyle: 'dual', label: '2 · DUAL FAN' });

  // 0:32–0:44 Pre-Chorus Flanking Pillars & Punch Pairs (Beats 56..84)
  push(56, 'matrix', 4, 'hold', { chaseMode: 'all', label: '3 · WALL' });
  push(62, 'geyser', 4, 'hold', { label: '6 · GEYSER' });
  push(68, 'punch', 1.5, 'tap', { punchPattern: 'center-pair', label: '1 · PAIR' });
  push(72, 'punch', 1.5, 'tap', { punchPattern: 'center-pair', label: '1 · PAIR' });
  push(76, 'fan', 3.5, 'hold', { fanStyle: 'peacock', label: '2 · PEACOCK' });
  push(80, 'punch', 1.5, 'tap', { punchPattern: 'sweep-lr', label: '1 · SWEEP' });

  // 0:44–1:16 Chorus 1 (Beats 84..156)
  push(84, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(90, 'punch', 1.5, 'tap', { punchPattern: 'volley', label: '1 · VOLLEY' });
  push(96, 'swing', 4, 'hold', { swingMode: 'cross', label: '4 · CROSS' });
  push(104, 'arch', 5, 'hold', { archMode: 'left', label: '8 · L-ARCH' });
  push(108, 'circle', 4, 'hold', { circleMode: 'crown', label: '0 · CROWN' });
  push(112, 'fan', 4, 'hold', { fanStyle: 'dual', label: '2 · DUAL FAN' });
  push(118, 'punch', 1.5, 'tap', { punchPattern: 'sweep-lr', label: '1 · SWEEP' });
  push(124, 'arch', 5, 'hold', { archMode: 'right', label: '8 · R-ARCH' });
  push(128, 'wiggle', 4, 'hold', { wiggleMode: 'twist', label: '9 · TWIST' });
  push(132, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(138, 'ring', 3, 'tap', { label: '5 · RING' });
  push(144, 'geyser', 4, 'hold', { label: '6 · GEYSER' });
  push(150, 'punch', 1.5, 'tap', { punchPattern: 'volley', label: '1 · VOLLEY' });

  // 1:16–1:58 Verse 2 / Shimmer Dance (Beats 156..252)
  push(156, 'screen', 5, 'hold', { label: '7 · SCREEN' });
  push(164, 'swing', 4.5, 'hold', { swingMode: 'whip', label: '4 · S-WHIP' });
  push(172, 'fan', 4, 'hold', { fanStyle: 'peacock', label: '2 · PEACOCK' });
  push(176, 'wiggle', 4, 'hold', { wiggleMode: 'mirror', label: '9 · MIRROR' });
  push(180, 'ring', 3, 'tap', { label: '5 · RING' });
  push(188, 'matrix', 4.5, 'hold', { chaseMode: 'rtl', label: '3 · MATRIX' });
  push(196, 'punch', 1.5, 'tap', { punchPattern: 'center-pair', label: '1 · PAIR' });
  push(202, 'swing', 4.5, 'hold', { swingMode: 'cross', label: '4 · CROSS' });
  push(210, 'fan', 4, 'hold', { fanStyle: 'sheet', label: '2 · V-FAN' });
  push(214, 'circle', 4, 'hold', { circleMode: 'spiral', label: '0 · SPIRAL' });
  push(218, 'geyser', 4.5, 'hold', { label: '6 · GEYSER' });
  push(226, 'ring', 3, 'tap', { label: '5 · RING' });
  push(234, 'matrix', 4.5, 'hold', { chaseMode: 'center-out', label: '3 · WALL' });
  push(242, 'punch', 1.5, 'tap', { punchPattern: 'sweep-lr', label: '1 · SWEEP' });

  // 1:58–2:09 Left-side 35m Long Arch Solo (Beats 252..276)
  push(252, 'arch', 8, 'hold', { archMode: 'left', label: '8 · L-ARCH' });
  push(262, 'fan', 4, 'hold', { fanStyle: 'sheet', label: '2 · V-FAN' });
  push(268, 'matrix', 4, 'hold', { chaseMode: 'ltr', label: '3 · MATRIX' });

  // 2:09–2:22 Right-side Answering 35m Long Arch Solo (Beats 276..302)
  push(276, 'arch', 8, 'hold', { archMode: 'right', label: '8 · R-ARCH' });
  push(286, 'fan', 4, 'hold', { fanStyle: 'dual', label: '2 · DUAL FAN' });
  push(294, 'swing', 4, 'hold', { swingMode: 'fan', label: '4 · S-WHIP' });

  // 2:22–3:08 Calm Bridge (Beats 302..408)
  push(302, 'screen', 6, 'hold', { label: '7 · SCREEN' });
  push(312, 'fan', 4.5, 'hold', { fanStyle: 'peacock', label: '2 · PEACOCK' });
  push(318, 'circle', 5, 'hold', { circleMode: 'bloom', label: '0 · BLOOM' });
  push(322, 'ring', 3, 'tap', { label: '5 · RING' });
  push(330, 'swing', 5, 'hold', { swingMode: 'wave', label: '4 · S-WHIP' });
  push(340, 'matrix', 4.5, 'hold', { chaseMode: 'wave', label: '3 · MATRIX' });
  push(350, 'arch', 6, 'hold', { archMode: 'left', label: '8 · L-ARCH' });
  push(360, 'geyser', 4.5, 'hold', { label: '6 · GEYSER' });
  push(370, 'fan', 4, 'hold', { fanStyle: 'sheet', label: '2 · V-FAN' });
  push(374, 'wiggle', 4.5, 'hold', { wiggleMode: 'wave', label: '9 · WIGGLE' });
  push(378, 'ring', 3, 'tap', { label: '5 · RING' });
  push(386, 'arch', 6, 'hold', { archMode: 'right', label: '8 · R-ARCH' });
  push(396, 'punch', 1.5, 'tap', { punchPattern: 'center-pair', label: '1 · PAIR' });
  push(402, 'swing', 4, 'hold', { swingMode: 'cross', label: '4 · CROSS' });

  // 3:08–3:30 Final Crescendo Wall (Beats 408..456)
  push(408, 'matrix', 5, 'hold', { chaseMode: 'all', label: '3 · WALL' });
  push(416, 'fan', 4, 'hold', { fanStyle: 'dual', label: '2 · DUAL FAN' });
  push(420, 'circle', 4, 'hold', { circleMode: 'crown', label: '0 · CIRCLE' });
  push(424, 'punch', 1.5, 'tap', { punchPattern: 'volley', label: '1 · VOLLEY' });
  push(430, 'swing', 4.5, 'hold', { swingMode: 'cross', label: '4 · CROSS' });
  push(434, 'wiggle', 4, 'hold', { wiggleMode: 'twist', label: '9 · TWIST' });
  push(438, 'geyser', 4.5, 'hold', { label: '6 · GEYSER' });
  push(446, 'punch', 1.5, 'tap', { punchPattern: 'sweep-lr', label: '1 · SWEEP' });

  // 3:30–3:46 Dual Crossing Side Long Arch Finale (Beats 456..496)
  push(456, 'arch', 8, 'hold', { archMode: 'bridge', label: '8 · BRIDGE' });
  push(466, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(472, 'punch', 1.5, 'tap', { punchPattern: 'volley', label: '1 · VOLLEY' });
  push(478, 'arch', 6, 'hold', { archMode: 'bridge', label: '8 · BRIDGE' });
  push(486, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });

  return {
    id: 'new-genesis',
    venue: 'canal-city',
    title: 'ADO — 新時代 (NEW GENESIS)',
    subtitle: '19:00 Aqua Panorama · Synced to Real YouTube Track',
    jpTitle: '新時代（Ado）',
    youtubeId: '__xQgvgZaLs',
    youtubeStartSec: 8,
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Energetic',
    palette: 'neogenesis',
    projection: 'cyber',
    description:
      'Synced to Ado’s live New Genesis show at Canal City Hakata: twin flanking plumes, left-to-right 35m Side Long Arch sweeps, Punch Cannon volleys, and dual overhead water bridges.',
    cues,
    choreography,
    notes,
    drums,
  };
}

/**
 * 17:00 CANAL CITY CLASSIC: RIDE OF THE VALKYRIES (ワルキューレの騎行)
 * Real YouTube Track: MFI1M80tz7I (Nozzle Up @ Canal City Hakata)
 */
function buildValkyrieShow(): ShowDefinition {
  const bpm = 138;
  const totalBeats = 160;
  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  const chords = [
    [47, 59, 62, 66],
    [47, 59, 62, 66],
    [43, 55, 59, 62],
    [42, 54, 58, 61],
  ];
  const bassRoots = [35, 35, 31, 30];

  const phrase1 = [
    { off: 0.0, dur: 0.6, midi: 66 },
    { off: 0.67, dur: 0.3, midi: 71 },
    { off: 1.0, dur: 0.6, midi: 66 },
    { off: 1.67, dur: 0.3, midi: 71 },
    { off: 2.0, dur: 1.9, midi: 74 },
    { off: 4.0, dur: 2.8, midi: 71 },
  ];
  const phrase2 = [
    { off: 0.0, dur: 0.6, midi: 74 },
    { off: 0.67, dur: 0.3, midi: 78 },
    { off: 1.0, dur: 0.6, midi: 74 },
    { off: 1.67, dur: 0.3, midi: 78 },
    { off: 2.0, dur: 1.9, midi: 81 },
    { off: 4.0, dur: 2.8, midi: 78 },
  ];
  const phrase3 = [
    { off: 0.0, dur: 0.6, midi: 78 },
    { off: 0.67, dur: 0.3, midi: 83 },
    { off: 1.0, dur: 0.6, midi: 78 },
    { off: 1.67, dur: 0.3, midi: 83 },
    { off: 2.0, dur: 1.9, midi: 86 },
    { off: 4.0, dur: 1.9, midi: 83 },
    { off: 6.0, dur: 1.8, midi: 78 },
  ];
  const phrase4 = [
    { off: 0.0, dur: 1.4, midi: 76 },
    { off: 1.5, dur: 0.45, midi: 74 },
    { off: 2.0, dur: 1.4, midi: 73 },
    { off: 3.5, dur: 0.45, midi: 71 },
    { off: 4.0, dur: 3.6, midi: 78 },
  ];
  const phrases = [phrase1, phrase2, phrase3, phrase4];

  for (let bar = 0; bar < totalBeats / 4; bar++) {
    const b0 = bar * 4;
    const ch = chords[bar % 4];
    const root = bassRoots[bar % 4];
    const isHeroic = bar >= 4;

    for (let beat = 0; beat < 4; beat++) {
      for (let tri = 0; tri < 3; tri++) {
        const midi = ch[tri % ch.length] + (isHeroic ? 12 : 0);
        notes.push({
          beat: b0 + beat + tri / 3,
          durationBeats: 0.28,
          midi,
          voice: 'strings',
          velocity: isHeroic ? 0.68 : 0.48,
        });
      }
      if (beat === 0 || beat === 2) {
        notes.push({
          beat: b0 + beat,
          durationBeats: 0.65,
          midi: root + 12,
          voice: 'timpani',
          velocity: isHeroic ? 0.85 : 0.55,
        });
      }
      drums.push({ beat: b0 + beat, type: 'kick', velocity: isHeroic ? 0.78 : 0.55 });
      if (beat === 2 && isHeroic) {
        drums.push({ beat: b0 + beat, type: 'snare', velocity: 0.62 });
      }
    }

    if (bar >= 2 && bar % 2 === 0) {
      const ph = phrases[Math.floor((bar - 2) / 2) % phrases.length];
      for (const n of ph) {
        notes.push({
          beat: b0 + n.off,
          durationBeats: n.dur,
          midi: n.midi,
          voice: 'brass',
          velocity: bar >= 16 ? 0.92 : 0.75,
        });
      }
    }

    if (bar === 16 || bar === 32) {
      drums.push({ beat: b0, type: 'crash', velocity: 0.88 });
    }
  }

  choreography.push(
    {
      beat: 0,
      durationBeats: 16,
      banks: { matrix: 0.7, swing: 0.65, fan: 0.75, screen: 0.65 },
      palette: 'valkyrie',
      projection: 'fireworks',
      fanStyle: 'sheet',
      swingMode: 'whip',
      archMode: 'sweep',
      chaseMode: 'wave',
      bannerTitle: 'RIDE OF THE VALKYRIES',
      bannerSubtitle: '17:00 Canal City Classic · Nozzle Choreography',
    },
    {
      beat: 16,
      durationBeats: 48,
      banks: {
        punch: 0.85,
        fan: 0.9,
        matrix: 0.85,
        swing: 0.95,
        ring: 0.75,
        screen: 0.8,
        arch: 0.82,
        wiggle: 0.78,
        circle: 0.72,
      },
      fanStyle: 'dual',
      punchPattern: 'alternate',
      swingMode: 'whip',
      archMode: 'alternate',
      wiggleMode: 'wave',
      circleMode: 'spin',
      chaseMode: 'center-out',
      punchOnBeats: [0, 2],
      climax: true,
    },
    {
      beat: 64,
      durationBeats: 48,
      banks: {
        punch: 0.95,
        fan: 0.95,
        matrix: 0.9,
        swing: 1.0,
        ring: 0.9,
        geyser: 0.85,
        screen: 0.85,
        arch: 0.92,
        wiggle: 0.88,
        circle: 0.85,
      },
      fanStyle: 'peacock',
      punchPattern: 'step',
      swingMode: 'cross',
      archMode: 'sweep',
      wiggleMode: 'mirror',
      circleMode: 'bloom',
      chaseMode: 'wave',
      punchOnBeats: [0, 2],
      bannerTitle: 'VALKYRIE CRESCENDO',
      bannerSubtitle: 'Punch Shooters & Crossing Side Arches',
    },
    {
      beat: 112,
      durationBeats: 48,
      banks: {
        punch: 1.0,
        fan: 1.0,
        matrix: 0.95,
        swing: 1.0,
        ring: 0.95,
        geyser: 1.0,
        screen: 0.95,
        arch: 1.0,
        wiggle: 0.95,
        circle: 1.0,
      },
      fanStyle: 'dual',
      punchPattern: 'volley',
      swingMode: 'whip',
      archMode: 'bridge',
      wiggleMode: 'twist',
      circleMode: 'crown',
      chaseMode: 'alternate',
      punchOnBeats: [0, 2],
      strobe: false,
      climax: true,
      bannerTitle: 'GRAND BRASS FINALE',
      bannerSubtitle: 'All 144 Canal City Nozzles',
    }
  );

  let cueId = 1;
  const push = (
    beat: number,
    bank: CueEvent['bank'],
    durationBeats: number,
    type: CueEvent['type'],
    extra: Partial<Omit<CueEvent, 'id' | 'beat' | 'bank' | 'durationBeats' | 'type'>> = {}
  ) => {
    cues.push({ id: cueId++, beat, bank, durationBeats, type, ...extra });
  };

  // Intro (Beats 0..16)
  push(4, 'matrix', 4, 'hold', { chaseMode: 'wave', label: '3 · MATRIX' });
  push(8, 'fan', 4, 'hold', { fanStyle: 'sheet', label: '2 · V-FAN' });
  push(12, 'swing', 4, 'hold', { swingMode: 'whip', label: '4 · S-WHIP' });

  // Main Ride (Beats 16..64)
  push(16, 'punch', 1.5, 'tap', { punchPattern: 'center-pair', label: '1 · PAIR' });
  push(20, 'matrix', 3.5, 'hold', { chaseMode: 'center-out', label: '3 · MATRIX' });
  push(24, 'arch', 4.5, 'hold', { archMode: 'left', label: '8 · L-ARCH' });
  push(28, 'ring', 2.5, 'tap', { label: '5 · RING' });
  push(32, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(36, 'swing', 4.5, 'hold', { swingMode: 'whip', label: '4 · S-WHIP' });
  push(42, 'punch', 1.5, 'tap', { punchPattern: 'sweep-lr', label: '1 · SWEEP' });
  push(46, 'fan', 4, 'hold', { fanStyle: 'dual', label: '2 · DUAL FAN' });
  push(52, 'geyser', 4.5, 'hold', { label: '6 · GEYSER' });
  push(58, 'arch', 4.5, 'hold', { archMode: 'right', label: '8 · R-ARCH' });

  // Valkyrie Crescendo (Beats 64..112)
  push(64, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(68, 'fan', 4, 'hold', { fanStyle: 'peacock', label: '2 · PEACOCK' });
  push(74, 'punch', 1.5, 'tap', { punchPattern: 'volley', label: '1 · VOLLEY' });
  push(78, 'swing', 4.5, 'hold', { swingMode: 'cross', label: '4 · CROSS' });
  push(84, 'ring', 2.5, 'tap', { label: '5 · RING' });
  push(88, 'screen', 4.5, 'hold', { label: '7 · SCREEN' });
  push(94, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(98, 'arch', 4.5, 'hold', { archMode: 'left', label: '8 · L-ARCH' });
  push(104, 'matrix', 4, 'hold', { chaseMode: 'wave', label: '3 · WALL' });
  push(108, 'punch', 1.5, 'tap', { punchPattern: 'center-pair', label: '1 · PAIR' });

  // Grand Brass Finale (Beats 112..160)
  push(112, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(116, 'punch', 1.5, 'tap', { punchPattern: 'volley', label: '1 · VOLLEY' });
  push(120, 'swing', 4.5, 'hold', { swingMode: 'whip', label: '4 · S-WHIP' });
  push(126, 'arch', 5, 'hold', { archMode: 'bridge', label: '8 · BRIDGE' });
  push(132, 'punch', 1.5, 'tap', { punchPattern: 'volley', label: '1 · VOLLEY' });
  push(136, 'geyser', 4.5, 'hold', { label: '6 · GEYSER' });
  push(144, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(148, 'arch', 5, 'hold', { archMode: 'bridge', label: '8 · BRIDGE' });
  push(154, 'punch', 1.5, 'tap', { punchPattern: 'volley', label: '1 · VOLLEY' });

  return {
    id: 'valkyrie',
    venue: 'canal-city',
    title: 'RIDE OF THE VALKYRIES',
    subtitle: '17:00 Classic · Wagner Brass & Punch Shooters',
    jpTitle: 'ワルキューレの騎行',
    youtubeId: 'MFI1M80tz7I',
    youtubeStartSec: 0,
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Maestro',
    palette: 'valkyrie',
    projection: 'fireworks',
    description:
      'Canal City’s iconic 17:00 showpiece: soaring Wagner brass, explosive Strong Punch Shooter volleys, S-curve Swing Whips, and sweeping 35m Side Long Arches.',
    cues,
    choreography,
    notes,
    drums,
  };
}

/**
 * EVENING FEATURE: TIME TO SAY GOODBYE
 * Real YouTube Track: i2BGXwLyxHY (Nozzle Up @ Canal City Hakata)
 */
function buildGoodbyeShow(): ShowDefinition {
  const bpm = 108;
  const totalBeats = 216; // ~120s soaring ballad
  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  const chords = [
    [55, 59, 62], // G
    [50, 54, 57], // D
    [52, 55, 59], // Em
    [48, 52, 55], // C
  ];
  const bassRoots = [43, 38, 40, 36];
  const ariaMelody = [
    { off: 0, dur: 1.9, midi: 71 },
    { off: 2, dur: 0.9, midi: 69 },
    { off: 3, dur: 0.9, midi: 67 },
    { off: 4, dur: 1.9, midi: 66 },
    { off: 6, dur: 1.9, midi: 74 },
    { off: 8, dur: 1.9, midi: 72 },
    { off: 10, dur: 1.9, midi: 71 },
    { off: 12, dur: 3.6, midi: 69 },
  ];

  for (let bar = 0; bar < totalBeats / 4; bar++) {
    const b0 = bar * 4;
    const ch = chords[bar % 4];
    const root = bassRoots[bar % 4];
    const grand = bar >= 28;

    for (const m of ch) {
      notes.push({ beat: b0, durationBeats: 3.8, midi: m, voice: 'strings', velocity: grand ? 0.72 : 0.52 });
    }
    for (let s = 0; s < 4; s++) {
      notes.push({ beat: b0 + s, durationBeats: 0.85, midi: root, voice: 'bass', velocity: 0.56 });
      notes.push({ beat: b0 + s, durationBeats: 0.45, midi: ch[s % ch.length] + 12, voice: 'harp', velocity: 0.42 });
      drums.push({ beat: b0 + s, type: 'kick', velocity: grand ? 0.74 : 0.48 });
      if (grand && (s === 1 || s === 3)) drums.push({ beat: b0 + s, type: 'snare', velocity: 0.55 });
    }
    if (bar % 4 === 0) {
      for (const n of ariaMelody) {
        notes.push({
          beat: b0 + n.off,
          durationBeats: n.dur,
          midi: n.midi,
          voice: grand ? 'brass' : 'strings',
          velocity: grand ? 0.85 : 0.68,
        });
      }
    }
    if (bar === 28 || bar === 42) drums.push({ beat: b0, type: 'crash', velocity: 0.85 });
  }

  choreography.push(
    {
      beat: 0,
      durationBeats: 56,
      banks: { fan: 0.82, screen: 0.85, ring: 0.75, matrix: 0.55 },
      palette: 'sakura',
      projection: 'aurora',
      fanStyle: 'peacock',
      swingMode: 'fan',
      archMode: 'left',
      chaseMode: 'center-out',
      bannerTitle: 'TIME TO SAY GOODBYE',
      bannerSubtitle: 'Lyrical Night Waltz · Peacock Fans & Arches',
    },
    {
      beat: 56,
      durationBeats: 72,
      banks: {
        fan: 0.9,
        matrix: 0.85,
        swing: 0.88,
        ring: 0.9,
        geyser: 0.85,
        screen: 0.9,
        arch: 0.9,
        wiggle: 0.72,
        circle: 0.8,
      },
      fanStyle: 'dual',
      swingMode: 'cross',
      archMode: 'sweep',
      wiggleMode: 'mirror',
      circleMode: 'bloom',
      chaseMode: 'wave',
      punchOnBeats: [0],
    },
    {
      beat: 128,
      durationBeats: 88,
      banks: {
        punch: 0.95,
        fan: 1.0,
        matrix: 0.95,
        swing: 0.95,
        ring: 1.0,
        geyser: 1.0,
        screen: 0.98,
        arch: 1.0,
        wiggle: 0.9,
        circle: 0.95,
      },
      palette: 'valkyrie',
      projection: 'fireworks',
      fanStyle: 'dual',
      punchPattern: 'center-pair',
      swingMode: 'cross',
      archMode: 'bridge',
      wiggleMode: 'wave',
      circleMode: 'crown',
      chaseMode: 'center-out',
      punchOnBeats: [0, 2],
      climax: true,
      bannerTitle: 'SOARING ARIA FINALE',
      bannerSubtitle: 'Dual Side Bridges, Circle Crown & Super Geyser',
    }
  );

  let cueId = 1;
  const push = (
    beat: number,
    bank: CueEvent['bank'],
    durationBeats: number,
    type: CueEvent['type'],
    extra: Partial<Omit<CueEvent, 'id' | 'beat' | 'bank' | 'durationBeats' | 'type'>> = {}
  ) => {
    cues.push({ id: cueId++, beat, bank, durationBeats, type, ...extra });
  };

  // Intro Ballad (Beats 0..56)
  push(6, 'screen', 5, 'hold', { label: '7 · SCREEN' });
  push(12, 'fan', 4.5, 'hold', { fanStyle: 'peacock', label: '2 · PEACOCK' });
  push(20, 'ring', 3, 'tap', { label: '5 · RING' });
  push(28, 'matrix', 4.5, 'hold', { chaseMode: 'center-out', label: '3 · MATRIX' });
  push(36, 'arch', 6, 'hold', { archMode: 'left', label: '8 · L-ARCH' });
  push(44, 'fan', 4, 'hold', { fanStyle: 'peacock', label: '2 · PEACOCK' });
  push(50, 'swing', 4, 'hold', { swingMode: 'fan', label: '4 · S-WHIP' });

  // Rising Duet (Beats 56..128)
  push(56, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(62, 'fan', 4.5, 'hold', { fanStyle: 'dual', label: '2 · DUAL FAN' });
  push(70, 'swing', 5, 'hold', { swingMode: 'cross', label: '4 · CROSS' });
  push(78, 'geyser', 5, 'hold', { label: '6 · GEYSER' });
  push(86, 'arch', 6, 'hold', { archMode: 'right', label: '8 · R-ARCH' });
  push(94, 'ring', 3, 'tap', { label: '5 · RING' });
  push(102, 'punch', 1.5, 'tap', { punchPattern: 'center-pair', label: '1 · PAIR' });
  push(108, 'matrix', 4.5, 'hold', { chaseMode: 'wave', label: '3 · WALL' });
  push(116, 'arch', 5, 'hold', { archMode: 'left', label: '8 · L-ARCH' });
  push(122, 'screen', 4.5, 'hold', { label: '7 · SCREEN' });

  // Soaring Aria Finale (Beats 128..216)
  push(128, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(134, 'arch', 6, 'hold', { archMode: 'bridge', label: '8 · BRIDGE' });
  push(142, 'punch', 1.5, 'tap', { punchPattern: 'center-pair', label: '1 · PAIR' });
  push(148, 'geyser', 5, 'hold', { label: '6 · GEYSER' });
  push(156, 'swing', 5, 'hold', { swingMode: 'cross', label: '4 · CROSS' });
  push(164, 'fan', 4.5, 'hold', { fanStyle: 'dual', label: '2 · DUAL FAN' });
  push(172, 'ring', 2.5, 'tap', { label: '5 · RING' });
  push(176, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(182, 'arch', 6, 'hold', { archMode: 'bridge', label: '8 · BRIDGE' });
  push(190, 'punch', 1.5, 'tap', { punchPattern: 'volley', label: '1 · VOLLEY' });
  push(198, 'geyser', 5, 'hold', { label: '6 · GEYSER' });
  push(204, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });

  return {
    id: 'goodbye',
    venue: 'canal-city',
    title: 'TIME TO SAY GOODBYE',
    subtitle: 'Night Ballad · Bocelli & Brightman × Crossing Arches',
    jpTitle: 'タイム・トゥ・セイ・グッバイ',
    youtubeId: 'i2BGXwLyxHY',
    youtubeStartSec: 0,
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Standard',
    palette: 'sakura',
    projection: 'aurora',
    description:
      'Canal City’s soaring romantic evening showpiece pairing Peacock Fan plumes and Bouquet Rings with luminous 35m Side Long Arches and Super Geyser crescents.',
    cues,
    choreography,
    notes,
    drums,
  };
}

/**
 * 10:00 CANAL CITY MORNING/TWILIGHT CLASSIC: THE BLUE DANUBE (美しき碧きドナウ)
 * Real YouTube Track: nfPnoF3CS0A (The Blue Danube 60fps @ Canal City Hakata)
 */
function buildBlueDanubeShow(): ShowDefinition {
  const bpm = 152;
  const realTotalBeats = 192;
  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  const waltzMelody = [
    62, 66, 69,
    69, -1, 81,
    81, 78, -1,
    78, -1, -1,
    62, 66, 69,
    69, -1, 81,
    81, 79, -1,
    79, -1, -1,
    61, 64, 71,
    71, -1, 83,
    83, 79, -1,
    79, -1, -1,
    61, 64, 71,
    71, -1, 83,
    83, 78, -1,
    78, -1, -1,
  ];

  const chordCycle = [
    { root: 38, triad: [62, 66, 69] },
    { root: 38, triad: [62, 66, 69] },
    { root: 38, triad: [62, 66, 69] },
    { root: 38, triad: [62, 66, 69] },
    { root: 38, triad: [62, 66, 69] },
    { root: 38, triad: [62, 66, 69] },
    { root: 45, triad: [61, 64, 67] },
    { root: 45, triad: [61, 64, 67] },
    { root: 45, triad: [61, 64, 67] },
    { root: 45, triad: [61, 64, 67] },
    { root: 45, triad: [61, 64, 67] },
    { root: 45, triad: [61, 64, 67] },
    { root: 45, triad: [61, 64, 67] },
    { root: 45, triad: [61, 64, 67] },
    { root: 38, triad: [62, 66, 69] },
    { root: 38, triad: [62, 66, 69] },
  ];

  for (let bar = 0; bar < realTotalBeats / 3; bar++) {
    const b0 = bar * 3;
    const ch = chordCycle[bar % 16];
    const isGrand = bar >= 32;

    notes.push({ beat: b0, durationBeats: 1.0, midi: ch.root, voice: 'timpani', velocity: isGrand ? 0.65 : 0.42 });
    notes.push({ beat: b0, durationBeats: 1.2, midi: ch.root + 12, voice: 'bass', velocity: 0.55 });
    for (const m of ch.triad) {
      notes.push({ beat: b0 + 1, durationBeats: 0.65, midi: m, voice: 'strings', velocity: 0.46 });
      notes.push({ beat: b0 + 2, durationBeats: 0.65, midi: m, voice: 'harp', velocity: 0.42 });
    }

    for (let beat = 0; beat < 3; beat++) {
      const m = waltzMelody[(bar % 16) * 3 + beat];
      if (m > 0) {
        notes.push({
          beat: b0 + beat,
          durationBeats: 1.45,
          midi: m,
          voice: 'strings',
          velocity: isGrand ? 0.84 : 0.68,
        });
        if (isGrand && beat === 2) {
          notes.push({ beat: b0 + beat, durationBeats: 1.35, midi: m, voice: 'brass', velocity: 0.62 });
        }
      }
    }

    drums.push({ beat: b0, type: 'kick', velocity: isGrand ? 0.65 : 0.42 });
    drums.push({ beat: b0 + 1, type: 'hat', velocity: 0.3 });
    drums.push({ beat: b0 + 2, type: 'hat', velocity: 0.28 });
    if (bar === 32 || bar === 48) {
      drums.push({ beat: b0, type: 'crash', velocity: 0.72 });
    }
  }

  choreography.push(
    {
      beat: 0,
      durationBeats: 48,
      banks: { fan: 0.75, swing: 0.7, screen: 0.8, matrix: 0.5 },
      palette: 'hakata',
      projection: 'aurora',
      fanStyle: 'sheet',
      swingMode: 'fan',
      archMode: 'alternate',
      chaseMode: 'wave',
      bannerTitle: 'THE BLUE DANUBE',
      bannerSubtitle: '10:00 Dancing Water · Strauss 3/4 Waltz',
    },
    {
      beat: 48,
      durationBeats: 48,
      banks: {
        fan: 0.88,
        matrix: 0.8,
        swing: 0.9,
        ring: 0.85,
        screen: 0.85,
        arch: 0.82,
        wiggle: 0.72,
        circle: 0.76,
      },
      fanStyle: 'peacock',
      swingMode: 'cross',
      archMode: 'sweep',
      wiggleMode: 'wave',
      circleMode: 'spin',
      chaseMode: 'center-out',
      punchOnBeats: [0],
    },
    {
      beat: 96,
      durationBeats: 96,
      banks: {
        punch: 0.82,
        fan: 0.95,
        matrix: 0.9,
        swing: 0.95,
        ring: 0.9,
        geyser: 0.85,
        screen: 0.9,
        arch: 0.95,
        wiggle: 0.85,
        circle: 0.95,
      },
      fanStyle: 'dual',
      punchPattern: 'center-pair',
      swingMode: 'wave',
      archMode: 'bridge',
      wiggleMode: 'mirror',
      circleMode: 'crown',
      chaseMode: 'wave',
      punchOnBeats: [0],
      climax: true,
      bannerTitle: 'DANUBE FINALE',
      bannerSubtitle: 'Golden & Aqua Waltz Bloom × Circle Crown × Side Bridges',
    }
  );

  let cueId = 1;
  const push = (
    beat: number,
    bank: CueEvent['bank'],
    durationBeats: number,
    type: CueEvent['type'],
    extra: Partial<Omit<CueEvent, 'id' | 'beat' | 'bank' | 'durationBeats' | 'type'>> = {}
  ) => {
    cues.push({ id: cueId++, beat, bank, durationBeats, type, ...extra });
  };

  // Waltz Opening (Beats 0..48)
  push(6, 'fan', 4.5, 'hold', { fanStyle: 'sheet', label: '2 · V-FAN' });
  push(12, 'screen', 5, 'hold', { label: '7 · SCREEN' });
  push(18, 'swing', 4.5, 'hold', { swingMode: 'fan', label: '4 · S-WHIP' });
  push(24, 'matrix', 4.5, 'hold', { chaseMode: 'wave', label: '3 · MATRIX' });
  push(30, 'arch', 5, 'hold', { archMode: 'left', label: '8 · L-ARCH' });
  push(36, 'fan', 4.5, 'hold', { fanStyle: 'sheet', label: '2 · V-FAN' });
  push(42, 'arch', 5, 'hold', { archMode: 'right', label: '8 · R-ARCH' });

  // Blooming Waltz (Beats 48..96)
  push(48, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(54, 'fan', 4.5, 'hold', { fanStyle: 'peacock', label: '2 · PEACOCK' });
  push(60, 'swing', 4.5, 'hold', { swingMode: 'cross', label: '4 · CROSS' });
  push(66, 'ring', 3, 'tap', { label: '5 · RING' });
  push(72, 'matrix', 4.5, 'hold', { chaseMode: 'center-out', label: '3 · MATRIX' });
  push(78, 'punch', 1.5, 'tap', { punchPattern: 'center-pair', label: '1 · PAIR' });
  push(84, 'arch', 5, 'hold', { archMode: 'left', label: '8 · L-ARCH' });
  push(90, 'geyser', 4.5, 'hold', { label: '6 · GEYSER' });

  // Danube Grand Finale (Beats 96..192)
  push(96, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(102, 'fan', 4.5, 'hold', { fanStyle: 'dual', label: '2 · DUAL FAN' });
  push(108, 'swing', 4.5, 'hold', { swingMode: 'wave', label: '4 · S-WHIP' });
  push(114, 'arch', 5.5, 'hold', { archMode: 'bridge', label: '8 · BRIDGE' });
  push(120, 'ring', 3, 'tap', { label: '5 · RING' });
  push(126, 'punch', 1.5, 'tap', { punchPattern: 'center-pair', label: '1 · PAIR' });
  push(132, 'matrix', 4.5, 'hold', { chaseMode: 'wave', label: '3 · WALL' });
  push(138, 'geyser', 4.5, 'hold', { label: '6 · GEYSER' });
  push(144, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(150, 'arch', 5.5, 'hold', { archMode: 'bridge', label: '8 · BRIDGE' });
  push(156, 'swing', 4.5, 'hold', { swingMode: 'wave', label: '4 · CROSS' });
  push(162, 'punch', 1.5, 'tap', { punchPattern: 'sweep-lr', label: '1 · SWEEP' });
  push(168, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(174, 'fan', 4.5, 'hold', { fanStyle: 'dual', label: '2 · DUAL FAN' });
  push(180, 'arch', 5.5, 'hold', { archMode: 'bridge', label: '8 · BRIDGE' });

  return {
    id: 'blue-danube',
    venue: 'canal-city',
    title: 'THE BLUE DANUBE',
    subtitle: '10:00 Classic · Johann Strauss II Waltz',
    jpTitle: '美しき碧きドナウ',
    youtubeId: 'nfPnoF3CS0A',
    youtubeStartSec: 0,
    bpm,
    totalBeats: realTotalBeats,
    timeSignature: 3,
    difficulty: 'Standard',
    palette: 'hakata',
    projection: 'aurora',
    description:
      'Canal City’s timeless 3/4 waltz synced to the live Sun Plaza show: sweeping V-Fan water sheets, Bouquet Rings, 35m Side Long Arches, and waltz-beat Punch accents.',
    cues,
    choreography,
    notes,
    drums,
  };
}

/**
 * 12:00 HAPPY NEW YEAR DAYTIME SHOW: THE BEATLES — OB-LA-DI, OB-LA-DA
 * Real YouTube Track: o9dKuvCRh0k (Fountain channel, 4:00).
 * Choreography follows the real daytime show: still basin until ~0:28, a first left-to-right arch with a
 * central plume, rows of low arching peacock fans, bubbling mound jets, twin tall flank clusters
 * (Circle Crowns) with a white wall of centre jets, the tall rear curtain at ~2:40, rolling low fans,
 * and a full curtain + fan finale at ~3:42 fading to mist.
 */
function buildObLaDiShow(): ShowDefinition {
  const bpm = 112;
  const totalSec = 241;
  const totalBeats = Math.ceil((totalSec * bpm) / 60); // 450
  const bt = (sec: number) => Math.round((sec * bpm) / 60);
  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  // Offline fallback score (Bb major I-V-I-V-IV-I-V-I swing feel); only heard if Offline Synth is chosen
  const bars = [
    { root: 46, triad: [58, 62, 65] },
    { root: 41, triad: [57, 60, 65] },
    { root: 46, triad: [58, 62, 65] },
    { root: 41, triad: [57, 60, 65] },
    { root: 39, triad: [55, 58, 63] },
    { root: 46, triad: [58, 62, 65] },
    { root: 41, triad: [57, 60, 65] },
    { root: 46, triad: [58, 62, 65] },
  ];
  const hook = [
    { off: 0, dur: 0.5, midi: 77 },
    { off: 0.5, dur: 0.5, midi: 75 },
    { off: 1, dur: 0.5, midi: 74 },
    { off: 1.5, dur: 0.5, midi: 72 },
    { off: 2, dur: 1, midi: 70 },
    { off: 3, dur: 1, midi: 74 },
  ];
  for (let bar = 0; bar < totalBeats / 4; bar++) {
    const b0 = bar * 4;
    const ch = bars[bar % bars.length];
    const lively = bar >= 7;
    for (const m of ch.triad) {
      notes.push({ beat: b0 + 1, durationBeats: 0.8, midi: m, voice: 'pad', velocity: lively ? 0.5 : 0.34 });
      notes.push({ beat: b0 + 3, durationBeats: 0.8, midi: m, voice: 'pad', velocity: lively ? 0.5 : 0.34 });
    }
    notes.push({ beat: b0, durationBeats: 0.9, midi: ch.root, voice: 'bass', velocity: 0.6 });
    notes.push({ beat: b0 + 2, durationBeats: 0.9, midi: ch.root + 7, voice: 'bass', velocity: 0.5 });
    if (lively) {
      for (const h of hook) {
        notes.push({
          beat: b0 + h.off,
          durationBeats: h.dur * 0.9,
          midi: h.midi - (bar % 2 === 0 ? 0 : 5),
          voice: 'lead',
          velocity: 0.55,
        });
      }
    }
    for (let beat = 0; beat < 4; beat++) {
      drums.push({ beat: b0 + beat, type: beat % 2 === 0 ? 'kick' : 'snare', velocity: lively ? 0.7 : 0.4 });
      drums.push({ beat: b0 + beat + 0.5, type: 'hat', velocity: 0.35 });
    }
  }

  // sec ranges → choreography events (timed to the real show)
  const section = (
    s0: number,
    s1: number,
    ev: Omit<ChoreographyEvent, 'beat' | 'durationBeats'>
  ): void => {
    choreography.push({ beat: bt(s0), durationBeats: bt(s1) - bt(s0), ...ev });
  };

  section(0, 28, {
    banks: {},
    palette: 'hakata',
    projection: 'hakata',
    bannerTitle: 'HAPPY NEW YEAR',
    bannerSubtitle: 'Ob-La-Di, Ob-La-Da · Daytime Fountain Show',
  });
  section(28, 44, {
    banks: { arch: 0.9, geyser: 0.5, matrix: 0.35, fan: 0.35, screen: 0.3 },
    archMode: 'left',
    chaseMode: 'ltr',
    fanStyle: 'sheet',
    bannerTitle: 'OPENING ARCH',
    bannerSubtitle: 'Left-to-Right Side Arch × Centre Plume',
  });
  section(44, 60, {
    banks: { fan: 0.55, matrix: 0.25, ring: 0.3 },
    fanStyle: 'peacock',
    chaseMode: 'rtl',
  });
  section(60, 80, {
    banks: { fan: 0.7, matrix: 0.4, swing: 0.35 },
    fanStyle: 'dual',
    swingMode: 'wave',
    chaseMode: 'center-out',
  });
  section(80, 100, {
    banks: { fan: 0.9, matrix: 0.3, circle: 0.45, ring: 0.45 },
    fanStyle: 'dual',
    circleMode: 'bloom',
    chaseMode: 'wave',
    bannerTitle: 'ARCHING FAN ROW',
    bannerSubtitle: 'Peacock Fans × Bouquet Rings',
  });
  section(100, 120, {
    banks: { fan: 0.9, ring: 0.55, matrix: 0.3 },
    fanStyle: 'sheet',
    chaseMode: 'wave',
  });
  section(120, 140, {
    banks: { circle: 0.82, matrix: 0.6, fan: 0.4 },
    circleMode: 'crown',
    chaseMode: 'wave',
    bannerTitle: 'TWIN FLANK PLUMES',
    bannerSubtitle: 'Circle Crowns × Centre Jet Row',
  });
  section(140, 155, {
    banks: { matrix: 0.9, fan: 0.75, circle: 0.7, geyser: 0.4 },
    fanStyle: 'dual',
    chaseMode: 'wave',
  });
  section(155, 170, {
    banks: { matrix: 1.0, circle: 0.65, screen: 0.5, fan: 0.3 },
    chaseMode: 'all',
    bannerTitle: 'WALL OF WATER',
    bannerSubtitle: 'Tall Rear Curtain',
  });
  section(170, 195, {
    banks: { fan: 0.65, wiggle: 0.5, matrix: 0.25 },
    fanStyle: 'peacock',
    wiggleMode: 'wave',
    chaseMode: 'rtl',
  });
  section(195, 220, {
    banks: { fan: 0.95, circle: 0.8, ring: 0.5, matrix: 0.4, arch: 0.5 },
    fanStyle: 'dual',
    circleMode: 'spin',
    archMode: 'right',
    chaseMode: 'ltr',
  });
  section(220, 235, {
    banks: { matrix: 1.0, fan: 0.9, circle: 1.0, arch: 0.8, geyser: 0.7, punch: 0.8 },
    fanStyle: 'dual',
    archMode: 'bridge',
    circleMode: 'crown',
    chaseMode: 'all',
    punchPattern: 'volley',
    punchOnBeats: [0, 2],
    climax: true,
    bannerTitle: 'HAPPY NEW YEAR FINALE',
    bannerSubtitle: 'Full Curtain × Fans × Crossing Arches',
  });
  section(235, 242, {
    banks: { screen: 0.45 },
    bannerTitle: 'HAPPY NEW YEAR',
    bannerSubtitle: 'Thank You for Watching',
  });

  let cueId = 1;
  const push = (
    sec: number,
    bank: CueEvent['bank'],
    durSec: number,
    type: CueEvent['type'],
    extra: Partial<Omit<CueEvent, 'id' | 'beat' | 'bank' | 'durationBeats' | 'type'>> = {}
  ) => {
    cues.push({ id: cueId++, beat: bt(sec), bank, durationBeats: (durSec * bpm) / 60, type, ...extra });
  };

  push(29, 'arch', 6, 'hold', { archMode: 'left', label: '8 · L-ARCH' });
  push(31, 'geyser', 3, 'hold', { label: '6 · GEYSER' });
  push(34, 'matrix', 4, 'hold', { chaseMode: 'ltr', label: '3 · MATRIX' });
  push(45, 'fan', 4, 'hold', { fanStyle: 'peacock', label: '2 · PEACOCK' });
  push(52, 'ring', 2.5, 'tap', { label: '5 · RING' });
  push(61, 'fan', 4, 'hold', { fanStyle: 'dual', label: '2 · DUAL FAN' });
  push(66, 'swing', 4, 'hold', { swingMode: 'wave', label: '4 · S-WHIP' });
  push(72, 'matrix', 4, 'hold', { chaseMode: 'center-out', label: '3 · MATRIX' });
  push(81, 'fan', 5, 'hold', { fanStyle: 'dual', label: '2 · DUAL FAN' });
  push(86, 'circle', 4, 'hold', { circleMode: 'bloom', label: '0 · BLOOM' });
  push(92, 'ring', 3, 'tap', { label: '5 · RING' });
  push(101, 'fan', 5, 'hold', { fanStyle: 'sheet', label: '2 · V-FAN' });
  push(108, 'ring', 3, 'tap', { label: '5 · RING' });
  push(121, 'circle', 6, 'hold', { circleMode: 'crown', label: '0 · CROWN' });
  push(126, 'matrix', 5, 'hold', { chaseMode: 'wave', label: '3 · MATRIX' });
  push(134, 'fan', 4, 'hold', { fanStyle: 'dual', label: '2 · DUAL FAN' });
  push(141, 'matrix', 5, 'hold', { chaseMode: 'wave', label: '3 · WALL' });
  push(146, 'geyser', 4, 'hold', { label: '6 · GEYSER' });
  push(156, 'matrix', 8, 'hold', { chaseMode: 'all', label: '3 · CURTAIN' });
  push(160, 'circle', 6, 'hold', { circleMode: 'crown', label: '0 · CROWN' });
  push(171, 'fan', 5, 'hold', { fanStyle: 'peacock', label: '2 · PEACOCK' });
  push(178, 'wiggle', 5, 'hold', { wiggleMode: 'wave', label: '9 · WIGGLE' });
  push(186, 'matrix', 4, 'hold', { chaseMode: 'rtl', label: '3 · MATRIX' });
  push(196, 'fan', 5, 'hold', { fanStyle: 'dual', label: '2 · DUAL FAN' });
  push(200, 'circle', 5, 'hold', { circleMode: 'spin', label: '0 · SPIN' });
  push(206, 'arch', 5, 'hold', { archMode: 'right', label: '8 · R-ARCH' });
  push(212, 'ring', 3, 'tap', { label: '5 · RING' });
  push(221, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(223, 'matrix', 6, 'hold', { chaseMode: 'all', label: '3 · CURTAIN' });
  push(224, 'arch', 7, 'hold', { archMode: 'bridge', label: '8 · BRIDGE' });
  push(227, 'punch', 1.5, 'tap', { punchPattern: 'volley', label: '1 · VOLLEY' });
  push(231, 'punch', 1.5, 'tap', { punchPattern: 'sweep-lr', label: '1 · SWEEP' });

  return {
    id: 'ob-la-di',
    venue: 'canal-city',
    title: 'OB-LA-DI, OB-LA-DA',
    subtitle: 'Happy New Year Daytime Show · The Beatles',
    jpTitle: 'オブラディ・オブラダ',
    youtubeId: 'o9dKuvCRh0k',
    youtubeStartSec: 0,
    timeOfDay: 'day',
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Standard',
    palette: 'hakata',
    projection: 'hakata',
    description:
      'The sunlit Happy New Year show: a quiet basin that opens with a left-to-right side arch, rows of low arching peacock fans, twin flank plumes, a tall rear curtain and a full-curtain finale that fades to mist.',
    cues,
    choreography,
    notes,
    drums,
  };
}

/**
 * SHA TIN NEW TOWN PLAZA (7/F NTP Sky Garden): CHRISTMAS SOUNDTRACK REMIX
 * Real YouTube Track: https://www.youtube.com/watch?v=Y2dOh1hac-A&t=15s (~6:51 total, show begins at 0:15)
 */
function buildShaTinChristmasShow(): ShowDefinition {
  const bpm = 120; // 2 beats per second -> exact second-to-beat sync
  const totalBeats = 792; // 396s (0:15 -> 6:51)
  const bt = (sec: number) => Math.max(0, (sec - 15) * 2);

  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  // Festive bell-and-strings medley (Jingle Bells / Joy to the World / Deck the Halls motif)
  const motif = [
    64, 64, 64, -1, 64, 64, 64, -1,
    64, 67, 60, 62, 64, -1, -1, -1,
    65, 65, 65, 65, 65, 64, 64, 64,
    64, 62, 62, 64, 62, -1, 67, -1,
  ];
  const chords = [
    { root: 36, triad: [60, 64, 67] },
    { root: 41, triad: [60, 65, 69] },
    { root: 43, triad: [62, 67, 71] },
    { root: 36, triad: [60, 64, 67] },
  ];

  for (let bar = 0; bar < totalBeats / 4; bar++) {
    const b0 = bar * 4;
    const sec = 15 + b0 / 2;
    const ch = chords[bar % 4];
    const isQuiet = sec < 55 || sec > 365;
    const isClimax = sec >= 275 && sec <= 355;

    notes.push({ beat: b0, durationBeats: 3.6, midi: ch.root, voice: 'pad', velocity: isQuiet ? 0.25 : 0.42 });
    if (!isQuiet) {
      notes.push({ beat: b0, durationBeats: 1.5, midi: ch.root + 12, voice: 'bass', velocity: isClimax ? 0.72 : 0.48 });
      drums.push({ beat: b0, type: 'kick', velocity: isClimax ? 0.75 : 0.45 });
      drums.push({ beat: b0 + 2, type: isClimax ? 'snare' : 'kick', velocity: isClimax ? 0.62 : 0.35 });
      drums.push({ beat: b0 + 1, type: 'hat', velocity: 0.24 });
      drums.push({ beat: b0 + 3, type: 'hat', velocity: 0.24 });
    }
    for (let s = 0; s < 4; s++) {
      const m = motif[(bar * 4 + s) % motif.length];
      if (m > 0) {
        notes.push({
          beat: b0 + s,
          durationBeats: 0.85,
          midi: isClimax ? m + 12 : m,
          voice: isQuiet ? 'harp' : isClimax ? 'brass' : 'lead',
          velocity: isQuiet ? 0.36 : isClimax ? 0.72 : 0.56,
        });
      }
      if (isClimax && s === 0) {
        notes.push({ beat: b0, durationBeats: 2.0, midi: ch.triad[0] + 12, voice: 'strings', velocity: 0.58 });
      }
    }
  }

  const section = (
    startSec: number,
    endSec: number,
    cfg: Omit<ChoreographyEvent, 'beat' | 'durationBeats'>
  ) => {
    choreography.push({
      beat: bt(startSec),
      durationBeats: Math.max(2, (endSec - startSec) * 2),
      ...cfg,
    });
  };

  // Act 1 (0:15–0:55): 180° Silver Dome Water Fan + Sky-Mirror Awakening
  section(15, 55, {
    banks: { screen: 0.72, matrix: 0.42, circle: 0.35, fan: 0.55 },
    palette: 'valkyrie',
    projection: 'off',
    fanStyle: 'dual',
    chaseMode: 'wave',
    circleMode: 'spin',
    bannerTitle: 'NTP SKY GARDEN',
    bannerSubtitle: 'Christmas Soundtrack Remix · Sha Tin',
  });
  // Act 2 (0:55–1:40): Illuminated Plaza Mist & Rear Curtain (t=75)
  section(55, 100, {
    banks: { screen: 0.88, matrix: 0.75, circle: 0.72, fan: 0.65, wiggle: 0.78 },
    palette: 'valkyrie',
    fanStyle: 'peacock',
    chaseMode: 'wave',
    circleMode: 'spiral',
    wiggleMode: 'wave',
    bannerTitle: 'CONSERVATORY GLOW',
    bannerSubtitle: '180° Water Fan & Glowing Plaza Mist',
  });
  // Act 3 (1:40–3:10): Crimson Red & Gold Festive Waltz (t=165)
  section(100, 190, {
    banks: { screen: 0.55, matrix: 0.82, circle: 0.82, fan: 0.85, wiggle: 0.82, ring: 0.62 },
    palette: 'christmas',
    fanStyle: 'peacock',
    wiggleMode: 'wave',
    circleMode: 'spin',
    chaseMode: 'ltr',
    punchOnBeats: [0],
    bannerTitle: 'CRIMSON & GOLD',
    bannerSubtitle: 'Festive Red Mist · 2D Floor Matrix',
  });
  // Act 4 (3:10–4:35): Rotating Calyx Cones & Emerald Cascade (t=245)
  section(190, 275, {
    banks: { matrix: 0.92, circle: 0.88, fan: 0.82, ring: 0.95, geyser: 0.68, wiggle: 0.65 },
    palette: 'emerald',
    fanStyle: 'dual',
    circleMode: 'bloom',
    chaseMode: 'center-out',
    wiggleMode: 'mirror',
    punchOnBeats: [0, 2],
    bannerTitle: 'CALYX CASCADE',
    bannerSubtitle: '3 Rotating Vortex Cones × Emerald Grid',
  });
  // Act 5 (4:35–5:55): Grand Violet-Magenta Spires & High Shooters Finale (t=325)
  section(275, 355, {
    banks: {
      punch: 0.96,
      geyser: 0.98,
      matrix: 1.0,
      circle: 0.95,
      fan: 0.92,
      ring: 0.88,
      screen: 0.92,
      wiggle: 0.85,
    },
    palette: 'christmas',
    fanStyle: 'peacock',
    punchPattern: 'sweep-lr',
    wiggleMode: 'wave',
    circleMode: 'crown',
    chaseMode: 'alternate',
    punchOnBeats: [0, 2],
    climax: true,
    bannerTitle: 'CHRISTMAS FINALE',
    bannerSubtitle: 'Air Spires × 7 Shooters × 180° Water Fan',
  });
  // Act 6 (5:55–6:51): Calm Golden Mirror Epilogue (t=388)
  section(355, 411, {
    banks: { screen: 0.35, matrix: 0.16, circle: 0.12 },
    palette: 'valkyrie',
    chaseMode: 'wave',
    circleMode: 'spin',
    bannerTitle: 'MERRY CHRISTMAS',
    bannerSubtitle: 'Sha Tin New Town Plaza · Sky Mirror',
  });

  let cueId = 1;
  const push = (
    sec: number,
    bank: CueEvent['bank'],
    durSec: number,
    type: CueEvent['type'],
    extra: Partial<Omit<CueEvent, 'id' | 'beat' | 'bank' | 'durationBeats' | 'type'>> = {}
  ) => {
    cues.push({ id: cueId++, beat: bt(sec), bank, durationBeats: durSec * 2, type, ...extra });
  };

  push(24, 'screen', 4, 'hold', { label: '7 · 180° FAN' });
  push(58, 'matrix', 4, 'hold', { chaseMode: 'wave', label: '3 · MATRIX' });
  push(72, 'wiggle', 4, 'hold', { wiggleMode: 'wave', label: '8 · FOG+PLUME' });
  push(86, 'circle', 4, 'hold', { circleMode: 'spiral', label: '4 · CURTAIN' });
  push(108, 'fan', 4, 'hold', { fanStyle: 'peacock', label: '5 · WINGS' });
  push(132, 'ring', 4, 'hold', { label: '6 · CALYX' });
  push(164, 'punch', 1.5, 'tap', { punchPattern: 'center-pair', label: '1 · SPIRES' });
  push(198, 'ring', 3, 'hold', { label: '6 · CALYX' });
  push(216, 'matrix', 5, 'hold', { chaseMode: 'center-out', label: '3 · MATRIX' });
  push(240, 'geyser', 4, 'hold', { label: '2 · SHOOTERS' });
  push(276, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });
  push(292, 'screen', 6, 'hold', { label: '7 · 180° FAN' });
  push(310, 'punch', 1.5, 'tap', { punchPattern: 'volley', label: '1 · SPIRES' });
  push(326, 'geyser', 5, 'hold', { label: '2 · SHOOTERS' });
  push(342, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });

  return {
    id: 'shatin-christmas',
    venue: 'shatin-ntp',
    title: 'CHRISTMAS SOUNDTRACK REMIX',
    subtitle: 'NTP Sky Garden Special · Illuminated Conservatory',
    jpTitle: '沙田新城市廣場 · 聖誕音樂噴泉',
    youtubeId: 'Y2dOh1hac-A',
    youtubeStartSec: 15,
    timeOfDay: 'night',
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Energetic',
    palette: 'christmas',
    projection: 'off',
    description:
      'Synced to the Sha Tin New Town Plaza 7/F Sky Garden Christmas night show: glowing golden conservatory arches, crimson & emerald mist ripples, and soaring violet-magenta spires rising above the cupola.',
    cues,
    choreography,
    notes,
    drums,
  };
}

/**
 * SHA TIN NEW TOWN PLAZA (7/F NTP Sky Garden): DAYTIME NON-MUSIC HOURS
 * Real YouTube Track: https://www.youtube.com/watch?v=eL1Zm_wVnSs (~44s daytime reference)
 */
function buildShaTinDaytimeShow(): ShowDefinition {
  const bpm = 96;
  const totalBeats = 72; // ~45s
  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  const chords = [
    { root: 48, triad: [60, 64, 67, 71] },
    { root: 45, triad: [57, 60, 64, 69] },
    { root: 41, triad: [57, 60, 64, 65] },
    { root: 43, triad: [59, 62, 67, 71] },
  ];
  for (let bar = 0; bar < totalBeats / 4; bar++) {
    const b0 = bar * 4;
    const ch = chords[bar % 4];
    notes.push({ beat: b0, durationBeats: 3.8, midi: ch.root, voice: 'pad', velocity: 0.28 });
    ch.triad.forEach((m, i) => {
      notes.push({ beat: b0 + i, durationBeats: 1.5, midi: m, voice: 'harp', velocity: 0.34 });
    });
  }

  choreography.push(
    {
      beat: 0,
      durationBeats: 24,
      banks: { matrix: 0.42, circle: 0.42, fan: 0.35, wiggle: 0.22 },
      palette: 'hakata',
      projection: 'off',
      chaseMode: 'wave',
      circleMode: 'spin',
      fanStyle: 'dual',
      wiggleMode: 'mirror',
      bannerTitle: 'DAYTIME SKY MIRROR',
      bannerSubtitle: 'Non-Music Hours · NTP Sky Garden',
    },
    {
      beat: 24,
      durationBeats: 24,
      banks: { matrix: 0.52, circle: 0.54, fan: 0.45, screen: 0.4 },
      chaseMode: 'ltr',
      circleMode: 'spiral',
      fanStyle: 'sheet',
    },
    {
      beat: 48,
      durationBeats: 24,
      banks: { matrix: 0.38, circle: 0.4, ring: 0.45 },
      chaseMode: 'center-out',
      circleMode: 'bloom',
    }
  );

  cues.push(
    { id: 1, beat: 8, bank: 'circle', durationBeats: 4, type: 'hold', circleMode: 'spin', label: '4 · CURTAIN' },
    { id: 2, beat: 24, bank: 'matrix', durationBeats: 5, type: 'hold', chaseMode: 'ltr', label: '3 · MATRIX' },
    { id: 3, beat: 40, bank: 'fan', durationBeats: 4, type: 'hold', fanStyle: 'sheet', label: '5 · WINGS' },
    { id: 4, beat: 56, bank: 'ring', durationBeats: 3, type: 'tap', label: '6 · CALYX' }
  );

  return {
    id: 'shatin-daytime',
    venue: 'shatin-ntp',
    title: 'CHRISTMAS DAYTIME (NON-MUSIC HOURS)',
    subtitle: 'NTP Sky Garden · Daytime Sky-Mirror Fountain',
    jpTitle: '沙田新城市廣場 · 日間聖誕噴泉',
    youtubeId: 'eL1Zm_wVnSs',
    youtubeStartSec: 0,
    timeOfDay: 'day',
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Standard',
    palette: 'hakata',
    projection: 'off',
    description:
      'Calm overcast daytime ambiance at Sha Tin New Town Plaza Sky Garden: sparkling low granite dry-deck ripples, champagne-gold Victorian conservatory, mall glass barrel vault, and giant mirror baubles.',
    cues,
    choreography,
    notes,
    drums,
  };
}

/**
 * SHA TIN NEW TOWN PLAZA (7/F NTP Sky Garden): FULL SHOW (DUSK)
 * Real YouTube Track: https://www.youtube.com/watch?v=RzxyaZ2vcBA (~13:24 total, show begins at 0:15)
 * Choreographed to every signature hardware act seen in the reference video:
 *   t=35–115   180° Silver Dome Water Fan + Twin Rainbow Wing Blocks
 *   t=165–260  Full-Width Rear Curtain + Center Foaming Plume + 2D Rainbow Matrix
 *   t=320–400  5 Air-Burst High Spires + 2D Floor Grid
 *   t=440–520  3 Rotating Calyx Vortex Cones + Twin Wings + Plaza Fog
 *   t=560–640  7 Tall High Shooters + Electric-Blue 2D Matrix + Rear Curtain
 *   t=660–760  2D Checkerboard Rainbow Floor Matrix Finale + Grand Climax
 */
function buildShaTinDuskShow(): ShowDefinition {
  const bpm = 120; // 2 beats / sec
  const totalBeats = 1560; // 13m00s
  const bt = (sec: number) => Math.max(0, (sec - 15) * 2);

  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  const chords = [
    { root: 36, triad: [60, 64, 67] },
    { root: 43, triad: [59, 62, 67] },
    { root: 45, triad: [60, 64, 69] },
    { root: 41, triad: [60, 65, 69] },
  ];
  for (let bar = 0; bar < totalBeats / 8; bar++) {
    const b0 = bar * 8;
    const ch = chords[bar % 4];
    notes.push({ beat: b0, durationBeats: 7.2, midi: ch.root, voice: 'pad', velocity: 0.28 });
    notes.push({ beat: b0, durationBeats: 1.5, midi: ch.root + 12, voice: 'bass', velocity: 0.42 });
    ch.triad.forEach((m, i) => {
      notes.push({ beat: b0 + i * 2, durationBeats: 1.4, midi: m, voice: 'harp', velocity: 0.38 });
    });
    drums.push({ beat: b0, type: 'kick', velocity: 0.45 });
    drums.push({ beat: b0 + 4, type: 'snare', velocity: 0.36 });
  }

  const section = (
    startSec: number,
    endSec: number,
    cfg: Omit<ChoreographyEvent, 'beat' | 'durationBeats'>
  ) => {
    choreography.push({
      beat: bt(startSec),
      durationBeats: Math.max(2, (endSec - startSec) * 2),
      ...cfg,
    });
  };

  section(15, 130, {
    banks: { screen: 0.98, fan: 0.95, wiggle: 0.72, matrix: 0.22 },
    palette: 'prism',
    projection: 'off',
    fanStyle: 'peacock',
    wiggleMode: 'mirror',
    bannerTitle: '180° WATER FAN',
    bannerSubtitle: 'Central Silver Dome × Twin Rainbow Wings',
  });
  section(130, 275, {
    banks: { circle: 0.95, wiggle: 0.9, matrix: 0.85, fan: 0.65 },
    palette: 'neogenesis',
    circleMode: 'crown',
    chaseMode: 'alternate',
    wiggleMode: 'wave',
    bannerTitle: 'CURTAIN & PLUME',
    bannerSubtitle: 'Rear Water Wall × 2D Rainbow Matrix',
  });
  section(275, 415, {
    banks: { punch: 0.95, matrix: 0.9, circle: 0.78, wiggle: 0.55 },
    palette: 'valkyrie',
    punchPattern: 'sweep-lr',
    chaseMode: 'center-out',
    punchOnBeats: [0, 2],
    bannerTitle: '5 AIR SPIRES',
    bannerSubtitle: 'Vertical Burst Columns × Glowing Floor Grid',
  });
  section(415, 535, {
    banks: { ring: 1.0, fan: 0.85, circle: 0.72, wiggle: 0.75 },
    palette: 'prism',
    fanStyle: 'dual',
    circleMode: 'spin',
    wiggleMode: 'wave',
    bannerTitle: 'CALYX VORTEX CONES',
    bannerSubtitle: '3 Rotating Coral, Blue & Gold Tulips',
  });
  section(535, 650, {
    banks: { geyser: 1.0, matrix: 0.92, circle: 0.95 },
    palette: 'neogenesis',
    chaseMode: 'all',
    circleMode: 'crown',
    bannerTitle: '7 HIGH SHOOTERS',
    bannerSubtitle: 'Slender Crystalline Spears × Electric-Blue Grid',
  });
  section(650, 795, {
    banks: {
      punch: 0.98,
      geyser: 0.98,
      matrix: 1.0,
      circle: 0.96,
      fan: 0.94,
      ring: 0.92,
      screen: 0.95,
      wiggle: 0.85,
    },
    palette: 'prism',
    fanStyle: 'peacock',
    chaseMode: 'alternate',
    circleMode: 'crown',
    punchPattern: 'volley',
    punchOnBeats: [0, 2],
    climax: true,
    bannerTitle: 'SKY GARDEN FINALE',
    bannerSubtitle: 'All 8 Dry-Deck Systems × 167 Emitters',
  });

  let cid = 1;
  const push = (
    sec: number,
    bank: CueEvent['bank'],
    durSec: number,
    type: CueEvent['type'],
    extra: Partial<Omit<CueEvent, 'id' | 'beat' | 'bank' | 'durationBeats' | 'type'>> = {}
  ) => {
    cues.push({ id: cid++, beat: bt(sec), bank, durationBeats: durSec * 2, type, ...extra });
  };
  push(35, 'screen', 6, 'hold', { label: '7 · 180° FAN' });
  push(80, 'fan', 5, 'hold', { fanStyle: 'peacock', label: '5 · WINGS' });
  push(170, 'circle', 5, 'hold', { circleMode: 'crown', label: '4 · CURTAIN' });
  push(220, 'wiggle', 5, 'hold', { wiggleMode: 'wave', label: '8 · FOG+PLUME' });
  push(320, 'punch', 2, 'tap', { punchPattern: 'volley', label: '1 · SPIRES' });
  push(440, 'ring', 6, 'hold', { label: '6 · CALYX' });
  push(560, 'geyser', 6, 'hold', { label: '2 · SHOOTERS' });
  push(660, 'matrix', 5, 'hold', { chaseMode: 'alternate', label: '3 · CHECKER' });
  push(700, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });

  return {
    id: 'shatin-dusk',
    venue: 'shatin-ntp',
    title: 'SKY GARDEN FULL SHOW (DUSK)',
    subtitle: 'Full 13-Min Hardware Showcase · All 8 Dry-Deck Banks',
    jpTitle: '沙田新城市廣場 · 黃昏全場音樂噴泉',
    youtubeId: 'RzxyaZ2vcBA',
    youtubeStartSec: 15,
    timeOfDay: 'dusk',
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Maestro',
    palette: 'prism',
    projection: 'off',
    description:
      'Complete Sha Tin Sky Garden Dusk showcase matching RzxyaZ2vcBA: 180° silver dome water fan & twin rainbow wings, rear curtain & foaming plume, 5 air spires, 3 rotating calyx cones, 7 slender high shooters, and the 2D checkerboard rainbow finale.',
    cues,
    choreography,
    notes,
    drums,
  };
}

/**
 * SHA TIN NEW TOWN PLAZA (7/F NTP Sky Garden): WATERLIGHT SYMPHONY
 * Real YouTube Track: https://www.youtube.com/watch?v=4dCy1saJkaY (~13:17 total, show starts at 2:00)
 * Choreographed to the exact neon color-block & linear trough acts seen in the reference video.
 */
function buildShaTinWaterlightShow(): ShowDefinition {
  const bpm = 120; // 2 beats / sec
  const totalBeats = 1350; // 11m15s (2:00 -> 13:15)
  const bt = (sec: number) => Math.max(0, (sec - 120) * 2);

  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  const chords = [
    { root: 36, triad: [60, 63, 67] },
    { root: 44, triad: [60, 63, 68] },
    { root: 39, triad: [58, 63, 67] },
    { root: 46, triad: [58, 62, 65] },
  ];
  for (let bar = 0; bar < totalBeats / 8; bar++) {
    const b0 = bar * 8;
    const ch = chords[bar % 4];
    notes.push({ beat: b0, durationBeats: 7.4, midi: ch.root, voice: 'pad', velocity: 0.32 });
    notes.push({ beat: b0, durationBeats: 1.5, midi: ch.root + 12, voice: 'bass', velocity: 0.48 });
    ch.triad.forEach((m, i) => {
      notes.push({ beat: b0 + i * 2, durationBeats: 1.4, midi: m + 12, voice: 'arp', velocity: 0.36 });
    });
    drums.push({ beat: b0, type: 'kick', velocity: 0.55 });
    drums.push({ beat: b0 + 4, type: 'snare', velocity: 0.42 });
    drums.push({ beat: b0 + 2, type: 'hat', velocity: 0.22 });
    drums.push({ beat: b0 + 6, type: 'hat', velocity: 0.22 });
  }

  const section = (
    startSec: number,
    endSec: number,
    cfg: Omit<ChoreographyEvent, 'beat' | 'durationBeats'>
  ) => {
    choreography.push({
      beat: bt(startSec),
      durationBeats: Math.max(2, (endSec - startSec) * 2),
      ...cfg,
    });
  };

  // Act 1 (120–210s): Color-Blocked Neon Symphony
  section(120, 210, {
    banks: { matrix: 0.92, circle: 0.88, fan: 0.82 },
    palette: 'waterlight',
    projection: 'off',
    fanStyle: 'peacock',
    chaseMode: 'alternate',
    circleMode: 'crown',
    bannerTitle: 'WATERLIGHT SYMPHONY',
    bannerSubtitle: 'Neon Color-Block Liquid Curtains',
  });
  // Act 2 (210–320s): Rainbow Silk Wave + Center Foaming Geyser
  section(210, 320, {
    banks: { fan: 0.9, wiggle: 0.86, matrix: 0.78, circle: 0.72 },
    palette: 'prism',
    fanStyle: 'peacock',
    wiggleMode: 'wave',
    chaseMode: 'wave',
    bannerTitle: 'SILK WAVE & PLUME',
    bannerSubtitle: 'Rainbow Wings × Sapphire Center Geyser',
  });
  // Act 3 (320–430s): Saturated Two-Tone Calyx Vortex Cones + Mist
  section(320, 430, {
    banks: { ring: 1.0, wiggle: 0.76, circle: 0.78, matrix: 0.45 },
    palette: 'waterlight',
    wiggleMode: 'mirror',
    circleMode: 'spin',
    bannerTitle: 'TWO-TONE CALYX CONES',
    bannerSubtitle: 'Blue/Emerald × Coral × Violet-Magenta',
  });
  // Act 4 (430–540s): Electric-Blue Curtain & 7 Tall Feathery High Shooters
  section(430, 540, {
    banks: { geyser: 1.0, matrix: 0.92, circle: 0.95 },
    palette: 'waterlight',
    chaseMode: 'all',
    circleMode: 'crown',
    bannerTitle: 'ELECTRIC SHOOTERS',
    bannerSubtitle: '7 Feathery Spears × Glowing LED Troughs',
  });
  // Act 5 (540–635s): Cobalt Perimeter Grid & 180° Silver Dome Water Fan
  section(540, 635, {
    banks: { screen: 0.98, matrix: 0.85, fan: 0.88, wiggle: 0.55 },
    palette: 'neogenesis',
    fanStyle: 'dual',
    wiggleMode: 'mirror',
    chaseMode: 'wave',
    bannerTitle: 'SILVER DOME FAN',
    bannerSubtitle: 'Silky 180° Water Fan × Twin Wings',
  });
  // Act 6 (635–710s): Crimson Outer Frame & Diamond-White Core (t=660)
  section(635, 710, {
    banks: { matrix: 1.0, circle: 0.95, fan: 0.85, geyser: 0.72 },
    palette: 'christmas',
    chaseMode: 'center-out',
    circleMode: 'crown',
    bannerTitle: 'CRIMSON & DIAMOND',
    bannerSubtitle: 'Perimeter Frame × White Center Core',
  });
  // Act 7 (710–795s): Violet Air Spires & Rainbow Perimeter Grand Finale (t=745)
  section(710, 795, {
    banks: {
      punch: 0.96,
      geyser: 0.95,
      matrix: 1.0,
      circle: 0.96,
      fan: 0.94,
      ring: 0.9,
      screen: 0.92,
      wiggle: 0.82,
    },
    palette: 'waterlight',
    fanStyle: 'peacock',
    chaseMode: 'alternate',
    circleMode: 'crown',
    punchPattern: 'sweep-lr',
    punchOnBeats: [0, 2],
    climax: true,
    bannerTitle: 'SYMPHONY FINALE',
    bannerSubtitle: 'All 8 Dry-Deck Systems × 287 Emitters',
  });

  let cid = 1;
  const push = (
    sec: number,
    bank: CueEvent['bank'],
    durSec: number,
    type: CueEvent['type'],
    extra: Partial<Omit<CueEvent, 'id' | 'beat' | 'bank' | 'durationBeats' | 'type'>> = {}
  ) => {
    cues.push({ id: cid++, beat: bt(sec), bank, durationBeats: durSec * 2, type, ...extra });
  };
  push(140, 'matrix', 5, 'hold', { chaseMode: 'alternate', label: '3 · MATRIX' });
  push(240, 'wiggle', 5, 'hold', { wiggleMode: 'wave', label: '8 · FOG+PLUME' });
  push(350, 'ring', 6, 'hold', { label: '6 · CALYX' });
  push(460, 'geyser', 6, 'hold', { label: '2 · SHOOTERS' });
  push(560, 'screen', 6, 'hold', { label: '7 · 180° FAN' });
  push(660, 'matrix', 5, 'hold', { chaseMode: 'center-out', label: '3 · DIAMOND' });
  push(740, 'punch', 2, 'tap', { punchPattern: 'volley', label: '1 · SPIRES' });
  push(755, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });

  return {
    id: 'shatin-waterlight',
    venue: 'shatin-ntp',
    title: 'WATERLIGHT SYMPHONY',
    subtitle: 'NTP Sky Garden Night Show · Neon Color-Block Symphony',
    jpTitle: '沙田新城市廣場 · 水光交響曲',
    youtubeId: '4dCy1saJkaY',
    youtubeStartSec: 120,
    timeOfDay: 'night',
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Energetic',
    palette: 'waterlight',
    projection: 'off',
    description:
      'Modeled directly on Waterlight Symphony in Sha Tin (4dCy1saJkaY): dense color-blocked liquid curtains over linear RGB floor LED troughs, two-tone blue/emerald Calyx vortex cones, crimson & diamond-white center core, and feathery high shooters.',
    cues,
    choreography,
    notes,
    drums,
  };
}

function buildTungChungKineticaShow(): ShowDefinition {
  const bpm = 108;
  const totalBeats = 160;
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  choreography.push(
    {
      beat: 0,
      durationBeats: 32,
      banks: { matrix: 0.48, ring: 0.35 },
      palette: 'kinetica',
      projection: 'off',
      chaseMode: 'wave',
      bannerTitle: 'KINETICA PATTERNS',
      bannerSubtitle: 'Non-Choreographed Random Daytime Cycle',
    },
    {
      beat: 32,
      durationBeats: 36,
      banks: { matrix: 0.72, fan: 0.8, circle: 0.58 },
      fanStyle: 'peacock',
      chaseMode: 'ltr',
      bannerTitle: 'STEPPED CROSS LINES',
      bannerSubtitle: '165 Identical Square-Corner Nozzles',
    },
    {
      beat: 68,
      durationBeats: 44,
      banks: { punch: 0.86, geyser: 0.85, matrix: 0.78, ring: 0.7 },
      punchPattern: 'sweep-lr',
      punchOnBeats: [0, 2],
      chaseMode: 'center-out',
      bannerTitle: 'HIGH-POWER RANDOM BURSTS',
      bannerSubtitle: 'Varied Height up to 11m per Push',
    },
    {
      beat: 112,
      durationBeats: 48,
      banks: { matrix: 0.62, circle: 0.52, punch: 0.44 },
      chaseMode: 'wave',
      bannerTitle: 'AMBIENT DRY-DECK CYCLE',
      bannerSubtitle: 'Random Subsets Across 15×11 Tile Corners',
    }
  );

  let cid = 1;
  const push = (
    beat: number,
    bank: CueEvent['bank'],
    durationBeats: number,
    type: CueEvent['type'],
    extra: Partial<Omit<CueEvent, 'id' | 'beat' | 'bank' | 'durationBeats' | 'type'>> = {}
  ) => {
    cues.push({ id: cid++, beat, bank, durationBeats, type, ...extra });
  };
  push(8, 'matrix', 4, 'hold', { label: '3 · GRID' });
  push(24, 'ring', 4, 'hold', { label: '6 · BORDER' });
  push(36, 'fan', 4, 'hold', { label: '5 · CROSS' });
  push(52, 'circle', 4, 'hold', { label: '4 · FLANKS' });
  push(72, 'punch', 2, 'tap', { punchPattern: 'sweep-lr', label: '1 · BURST' });
  push(84, 'geyser', 4, 'hold', { label: '2 · CENTER' });
  push(104, 'ring', 2, 'tap', { label: '6 · BORDER' });
  push(120, 'matrix', 4, 'hold', { label: '3 · GRID' });
  push(136, 'climax', 2, 'climax', { label: 'SPACE · SURGE' });

  return {
    id: 'tungchung-kinetica',
    venue: 'tung-chung',
    title: 'KINETICA PATTERNS',
    subtitle: 'Citygate Outlets Daytime · Non-Choreographed Cycle',
    jpTitle: '東涌東薈城 · 動感噴泉模式',
    youtubeId: '',
    youtubeStartSec: 0,
    timeOfDay: 'day',
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Standard',
    palette: 'kinetica',
    projection: 'off',
    description:
      '165 identical nozzles recessed under the 15×11 square granite tile corners, randomly popping at varied heights up to 11m on every push with ambient water sound (no music).',
    cues,
    choreography,
    notes: [],
    drums: [],
  };
}

function buildTungChungInteractiveShow(): ShowDefinition {
  const bpm = 112;
  const totalBeats = 160;
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  choreography.push(
    {
      beat: 0,
      durationBeats: 48,
      banks: { matrix: 0.62, ring: 0.82 },
      palette: 'emerald',
      projection: 'off',
      chaseMode: 'alternate',
      bannerTitle: 'INTERACTIVE PLAZA',
      bannerSubtitle: 'Outer Border & Random Splash Play',
    },
    {
      beat: 48,
      durationBeats: 56,
      banks: { punch: 0.8, matrix: 0.82, fan: 0.74, geyser: 0.68 },
      punchPattern: 'alternate',
      punchOnBeats: [0, 3],
      chaseMode: 'wave',
      bannerTitle: 'DAYTIME BURSTS',
      bannerSubtitle: 'Random Heights Framing the Green Glass Wing',
    },
    {
      beat: 104,
      durationBeats: 56,
      banks: { geyser: 0.9, circle: 0.82, ring: 0.85, punch: 0.72 },
      chaseMode: 'center-out',
      circleMode: 'spin',
      bannerTitle: 'PLAZA SPLASH FINALE',
      bannerSubtitle: '165 Identical Square-Corner Nozzles',
    }
  );

  let cid = 1;
  cues.push(
    { id: cid++, beat: 10, bank: 'ring', durationBeats: 3, type: 'hold', label: '6 · BORDER' },
    { id: cid++, beat: 28, bank: 'matrix', durationBeats: 3, type: 'hold', label: '3 · GRID' },
    { id: cid++, beat: 52, bank: 'punch', durationBeats: 2, type: 'tap', label: '1 · BURST' },
    { id: cid++, beat: 74, bank: 'fan', durationBeats: 4, type: 'hold', label: '5 · CROSS' },
    { id: cid++, beat: 108, bank: 'geyser', durationBeats: 5, type: 'hold', label: '2 · CENTER' },
    { id: cid++, beat: 132, bank: 'climax', durationBeats: 2, type: 'climax', label: 'SPACE · SURGE' }
  );

  return {
    id: 'tungchung-interactive',
    venue: 'tung-chung',
    title: 'INTERACTIVE PLAZA',
    subtitle: 'Summer Daytime Splash · Citygate Colonnade View',
    jpTitle: '東薈城 · 互動噴水廣場',
    youtubeId: '',
    youtubeStartSec: 0,
    timeOfDay: 'day',
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Standard',
    palette: 'emerald',
    projection: 'off',
    description:
      'Playful daytime intermittent bursts across 165 identical square-corner nozzles with randomized subsets and varied heights per push, ambient water sound only (no music).',
    cues,
    choreography,
    notes: [],
    drums: [],
  };
}

function buildTungChungNightShow(): ShowDefinition {
  const bpm = 120;
  const totalBeats = 176;
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  choreography.push(
    {
      beat: 0,
      durationBeats: 44,
      banks: { matrix: 0.9, circle: 0.92, fan: 0.72 },
      palette: 'kinetica',
      projection: 'off',
      chaseMode: 'alternate',
      circleMode: 'crown',
      bannerTitle: '19:00 NIGHT SHOW',
      bannerSubtitle: 'RGB Circular Pixel Matrix × Magenta Flanks',
    },
    {
      beat: 44,
      durationBeats: 60,
      banks: { geyser: 0.98, circle: 0.92, matrix: 0.85, ring: 0.82 },
      palette: 'waterlight',
      chaseMode: 'center-out',
      circleMode: 'spin',
      bannerTitle: 'TOWERING CENTRAL GEYSER',
      bannerSubtitle: 'Blue/Cyan Cluster Lit to Citygate Signage',
    },
    {
      beat: 104,
      durationBeats: 72,
      banks: {
        punch: 0.95,
        geyser: 1.0,
        matrix: 0.98,
        circle: 0.96,
        fan: 0.9,
        ring: 0.88,
      },
      palette: 'kinetica',
      punchPattern: 'volley',
      punchOnBeats: [0, 2],
      climax: true,
      bannerTitle: 'KINETICA NIGHT FINALE',
      bannerSubtitle: 'Full 165-Nozzle Rainbow Pixel Symphony',
    }
  );

  let cid = 1;
  cues.push(
    { id: cid++, beat: 8, bank: 'matrix', durationBeats: 4, type: 'hold', label: '3 · GRID' },
    { id: cid++, beat: 24, bank: 'circle', durationBeats: 4, type: 'hold', label: '4 · FLANKS' },
    { id: cid++, beat: 48, bank: 'geyser', durationBeats: 6, type: 'hold', label: '2 · CENTER' },
    { id: cid++, beat: 76, bank: 'fan', durationBeats: 4, type: 'hold', label: '5 · CROSS' },
    { id: cid++, beat: 112, bank: 'punch', durationBeats: 2, type: 'tap', label: '1 · BURST' },
    { id: cid++, beat: 140, bank: 'climax', durationBeats: 2, type: 'climax', label: 'SPACE · SURGE' }
  );

  return {
    id: 'tungchung-night',
    venue: 'tung-chung',
    title: '19:00 NIGHT DISPLAY',
    subtitle: 'Citygate Kinetica · RGB Pixel Matrix (No Music)',
    jpTitle: '東薈城噴泉 · 19:00 夜間場次',
    youtubeId: '',
    youtubeStartSec: 0,
    timeOfDay: 'night',
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Energetic',
    palette: 'kinetica',
    projection: 'off',
    description:
      'Evening display featuring 165 identical recessed square-corner RGB LED nozzles firing randomized patterns and varied power up to 11m across the wet granite plaza (ambient water sound, no music).',
    cues,
    choreography,
    notes: [],
    drums: [],
  };
}

function buildTatTungAmbientShow(): ShowDefinition {
  return {
    id: 'tattung-ambient',
    venue: 'tat-tung',
    title: 'GARDEN REFLECTION',
    subtitle: 'Daytime Reflecting Pool · Ambient Water Only',
    jpTitle: '達東路花園 · 日間水景',
    youtubeId: '',
    youtubeStartSec: 0,
    timeOfDay: 'day',
    bpm: 72,
    totalBeats: 120,
    timeSignature: 4,
    difficulty: 'Standard',
    palette: 'garden',
    projection: 'off',
    description:
      'Calm daytime garden flow matching the Street View photos: the rear alcove goblet water veil plus slender universal single-stream jets along the curved sandstone front and side channels (no music).',
    cues: [],
    choreography: [
      {
        beat: 0,
        durationBeats: 120,
        banks: { matrix: 0.64, ring: 0.8, fan: 0.48 },
        palette: 'garden',
        projection: 'off',
        chaseMode: 'all',
        bannerTitle: 'TAT TUNG ROAD GARDEN',
        bannerSubtitle: 'Calm Ambient Reflecting Pool',
      },
    ],
    notes: [],
    drums: [],
  };
}

function buildTatTungEveningShow(): ShowDefinition {
  return {
    id: 'tattung-evening',
    venue: 'tat-tung',
    title: 'EVENING LANTERN POOL',
    subtitle: 'Night Reflecting Pool · Warm Garden Glow',
    jpTitle: '達東路花園 · 夜間庭園水池',
    youtubeId: '',
    youtubeStartSec: 0,
    timeOfDay: 'night',
    bpm: 72,
    totalBeats: 120,
    timeSignature: 4,
    difficulty: 'Standard',
    palette: 'garden',
    projection: 'off',
    description:
      'Peaceful evening water scene under the lit tensile membrane pavilion canopy with soft warm garden lantern glow across both pools (no music).',
    cues: [],
    choreography: [
      {
        beat: 0,
        durationBeats: 120,
        banks: { matrix: 0.72, ring: 0.9, fan: 0.56, geyser: 0.42 },
        palette: 'garden',
        projection: 'off',
        chaseMode: 'wave',
        bannerTitle: 'EVENING LANTERN POOL',
        bannerSubtitle: 'Warm Garden Glow · Ambient Water',
      },
    ],
    notes: [],
    drums: [],
  };
}

function buildNeyagawaCycleShow(): ShowDefinition {
  return {
    id: 'neyagawa-cycle',
    venue: 'neyagawa',
    title: '15-MIN SUMMER CYCLE',
    subtitle: 'Daytime Splash Pad · Ambient Water Only',
    jpTitle: '寝屋川公園 · 噴水広場サイクル',
    youtubeId: '',
    youtubeStartSec: 0,
    timeOfDay: 'day',
    bpm: 100,
    totalBeats: 160,
    timeSignature: 4,
    difficulty: 'Standard',
    palette: 'neyagawa',
    projection: 'off',
    description:
      'Authentic Neyagawa Park summer splash progression ramping from gentle perimeter arcs to inner spray rings, towering frothy center geysers, and full MAX finale (no music).',
    cues: [],
    choreography: [
      {
        beat: 0,
        durationBeats: 28,
        banks: { arch: 0.32 },
        palette: 'neyagawa',
        projection: 'off',
        archMode: 'bridge',
        bannerTitle: 'NEYAGAWA PARK',
        bannerSubtitle: 'Low-Pressure Startup',
      },
      {
        beat: 28,
        durationBeats: 36,
        banks: { arch: 0.72, ring: 0.62 },
        palette: 'neyagawa',
        projection: 'off',
        archMode: 'sweep',
        circleMode: 'spin',
      },
      {
        beat: 64,
        durationBeats: 36,
        banks: { arch: 0.88, ring: 0.8, geyser: 0.78, matrix: 0.68 },
        palette: 'neyagawa',
        projection: 'off',
        archMode: 'bridge',
        chaseMode: 'wave',
      },
      {
        beat: 100,
        durationBeats: 44,
        banks: { arch: 1.0, ring: 0.96, geyser: 1.0, matrix: 0.98 },
        palette: 'neyagawa',
        projection: 'off',
        archMode: 'bridge',
        chaseMode: 'all',
        climax: true,
        bannerTitle: 'MAX SPLASH FINALE',
        bannerSubtitle: 'Full 43-Nozzle Pressure',
      },
      {
        beat: 144,
        durationBeats: 16,
        banks: {},
        palette: 'neyagawa',
        projection: 'off',
      },
    ],
    notes: [],
    drums: [],
  };
}

function buildNeyagawaMaxShow(): ShowDefinition {
  return {
    id: 'neyagawa-max',
    venue: 'neyagawa',
    title: 'MAX SPLASH FINALE',
    subtitle: 'Full-Power Outer Arches & Center Geysers',
    jpTitle: '寝屋川公園 · MAX噴射',
    youtubeId: '',
    youtubeStartSec: 0,
    timeOfDay: 'day',
    bpm: 112,
    totalBeats: 128,
    timeSignature: 4,
    difficulty: 'Energetic',
    palette: 'neyagawa',
    projection: 'off',
    description:
      'Continuous full-pressure Neyagawa Park spectacle with all 24 outer parabolic arcs forming a 360° dome, 12 inner ring jets, and towering frothy white center geysers (no music).',
    cues: [],
    choreography: [
      {
        beat: 0,
        durationBeats: 128,
        banks: { arch: 1.0, ring: 0.95, geyser: 1.0, matrix: 0.96 },
        palette: 'neyagawa',
        projection: 'off',
        archMode: 'bridge',
        circleMode: 'crown',
        chaseMode: 'all',
        bannerTitle: 'MAX SPLASH FINALE',
        bannerSubtitle: '大阪の寝屋川公園 · 噴水広場',
      },
    ],
    notes: [],
    drums: [],
  };
}

function buildOgimachiDaytimeShow(): ShowDefinition {
  return {
    id: 'ogimachi-daytime',
    venue: 'ogimachi',
    title: 'DAYTIME SPLASH PLAZA',
    subtitle: 'Pop-up Jets, Plaza Mist & Rock Basin Cascade',
    jpTitle: '扇町公園 · デイスプラッシュ',
    youtubeId: '',
    youtubeStartSec: 0,
    timeOfDay: 'day',
    bpm: 108,
    totalBeats: 128,
    timeSignature: 4,
    difficulty: 'Standard',
    palette: 'ogimachi',
    projection: 'off',
    description:
      'Sunny daytime splash sequence on Ogimachi Park’s pale-yellow permeable concrete deck — playful blue-rimmed pop-up jet chases, cooling centerline mist bursts, and rock-basin dome & spire surges.',
    cues: [],
    choreography: [
      {
        beat: 0,
        durationBeats: 28,
        banks: { matrix: 0.68, ring: 0.72 },
        palette: 'ogimachi',
        projection: 'off',
        chaseMode: 'wave',
        wiggleMode: 'wave',
        bannerTitle: 'DAYTIME SPLASH PLAZA',
        bannerSubtitle: '大阪[扇町公園] · 噴水広場',
      },
      {
        beat: 28,
        durationBeats: 28,
        banks: { matrix: 0.82, wiggle: 0.85, ring: 0.85 },
        palette: 'ogimachi',
        projection: 'off',
        chaseMode: 'ltr',
        wiggleMode: 'mirror',
      },
      {
        beat: 56,
        durationBeats: 28,
        banks: { matrix: 0.78, wiggle: 0.72, ring: 0.9, geyser: 0.85 },
        palette: 'ogimachi',
        projection: 'off',
        chaseMode: 'center-out',
        wiggleMode: 'twist',
      },
      {
        beat: 84,
        durationBeats: 32,
        banks: { matrix: 0.96, wiggle: 0.92, ring: 0.95, geyser: 1.0 },
        palette: 'ogimachi',
        projection: 'off',
        chaseMode: 'all',
        climax: true,
        bannerTitle: 'ROCK BASIN SURGE',
        bannerSubtitle: 'Full 24-Nozzle Splash',
      },
      {
        beat: 116,
        durationBeats: 12,
        banks: { wiggle: 0.55, ring: 0.45 },
        palette: 'ogimachi',
        projection: 'off',
      },
    ],
    notes: [],
    drums: [],
  };
}

function buildOgimachiNightShow(): ShowDefinition {
  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const totalBeats = 192;
  const chords = [
    [57, 60, 64, 69], // Am
    [53, 57, 60, 64], // F
    [48, 55, 60, 64], // C
    [55, 59, 62, 67], // G
  ];
  const roots = [45, 41, 36, 43];

  for (let bar = 0; bar < totalBeats / 4; bar++) {
    const b0 = bar * 4;
    const ch = chords[bar % 4];
    const root = roots[bar % 4];
    const isPeak = (bar >= 16 && bar < 28) || bar >= 36;
    for (const m of ch) {
      notes.push({
        beat: b0,
        durationBeats: 3.8,
        midi: m,
        voice: 'pad',
        velocity: isPeak ? 0.62 : 0.42,
      });
    }
    for (let s = 0; s < 4; s++) {
      notes.push({
        beat: b0 + s,
        durationBeats: 0.8,
        midi: root + (s === 3 ? 12 : 0),
        voice: 'bass',
        velocity: isPeak ? 0.72 : 0.48,
      });
    }
    for (let s = 0; s < 8; s++) {
      notes.push({
        beat: b0 + s * 0.5,
        durationBeats: 0.36,
        midi: ch[s % ch.length] + 12,
        voice: 'arp',
        velocity: isPeak ? 0.58 : 0.38,
      });
    }
    for (let beat = 0; beat < 4; beat++) {
      drums.push({ beat: b0 + beat, type: 'kick', velocity: isPeak ? 0.86 : 0.64 });
      if (beat === 1 || beat === 3) {
        drums.push({ beat: b0 + beat, type: 'snare', velocity: isPeak ? 0.72 : 0.48 });
      }
      drums.push({ beat: b0 + beat + 0.5, type: 'hat', velocity: isPeak ? 0.56 : 0.34 });
    }
  }

  return {
    id: 'ogimachi-night',
    venue: 'ogimachi',
    title: 'MUSICAL FOUNTAIN SHOW',
    subtitle: '18:00+ Full-Color LED Mist, Pop-up Jets & 8.5m Spire',
    jpTitle: '扇町公園 · 音楽噴水ショー',
    youtubeId: '1lQhcUtgOXU',
    youtubeStartSec: 0,
    timeOfDay: 'night',
    bpm: 120,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Energetic',
    palette: 'ogimachi',
    projection: 'off',
    description:
      'Evening full-color LED illumination musical fountain show at Ogimachi Park — royal blue, emerald, and violet mist clouds, synchronized pop-up jet chases, and an 8.5m rock-basin finale spire (YouTube track 1lQhcUtgOXU + offline synth fallback).',
    cues: [],
    choreography: [
      {
        beat: 0,
        durationBeats: 32,
        banks: { wiggle: 0.9, ring: 0.7, matrix: 0.45 },
        palette: 'ogimachi',
        projection: 'off',
        chaseMode: 'center-out',
        wiggleMode: 'wave',
        bannerTitle: 'OGIMACHI NIGHT SHOW',
        bannerSubtitle: '大阪[扇町公園] · 音楽噴水ショー',
      },
      {
        beat: 32,
        durationBeats: 32,
        banks: { matrix: 0.88, wiggle: 0.85, ring: 0.8 },
        palette: 'ogimachi',
        projection: 'off',
        chaseMode: 'ltr',
        wiggleMode: 'mirror',
      },
      {
        beat: 64,
        durationBeats: 48,
        banks: { matrix: 0.95, wiggle: 0.92, ring: 0.85, geyser: 0.92 },
        palette: 'ogimachi',
        projection: 'off',
        chaseMode: 'alternate',
        wiggleMode: 'twist',
        bannerTitle: 'ILLUMINATION CRESCENDO',
        bannerSubtitle: 'Blue · Emerald · Violet LEDs',
      },
      {
        beat: 112,
        durationBeats: 32,
        banks: { wiggle: 0.95, ring: 0.9, matrix: 0.55 },
        palette: 'ogimachi',
        projection: 'off',
        chaseMode: 'wave',
        wiggleMode: 'wave',
      },
      {
        beat: 144,
        durationBeats: 48,
        banks: { matrix: 1.0, wiggle: 1.0, ring: 0.96, geyser: 1.0 },
        palette: 'ogimachi',
        projection: 'off',
        chaseMode: 'all',
        wiggleMode: 'wave',
        climax: true,
        bannerTitle: '8.5M BASIN FINALE',
        bannerSubtitle: 'Ogimachi Park Grand Finale',
      },
    ],
    notes,
    drums,
  };
}

export const SHOWS: readonly ShowDefinition[] = [
  buildNewGenesisShow(),
  buildValkyrieShow(),
  buildGoodbyeShow(),
  buildBlueDanubeShow(),
  buildObLaDiShow(),
  buildShaTinChristmasShow(),
  buildShaTinWaterlightShow(),
  buildShaTinDuskShow(),
  buildShaTinDaytimeShow(),
  buildTungChungKineticaShow(),
  buildTungChungInteractiveShow(),
  buildTungChungNightShow(),
  buildTatTungAmbientShow(),
  buildTatTungEveningShow(),
  buildNeyagawaCycleShow(),
  buildNeyagawaMaxShow(),
  buildOgimachiDaytimeShow(),
  buildOgimachiNightShow(),
];

export function getShowsByVenue(venue: VenueId): ShowDefinition[] {
  return SHOWS.filter((s) => s.venue === venue);
}

export function getShowById(id: string): ShowDefinition {
  return SHOWS.find((s) => s.id === id) ?? SHOWS[0];
}
