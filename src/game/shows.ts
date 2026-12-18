import {
  ChoreographyEvent,
  CueEvent,
  DrumHit,
  ShowDefinition,
  SynthNote,
} from '../types/fountain';

/**
 * 19:00 AQUA PANORAMA FEATURE: ADO — 新時代 (NEW GENESIS)
 * Real YouTube Track: https://www.youtube.com/watch?v=__xQgvgZaLs (show begins at 0:07 -> ~3:46)
 * Choreographed specifically around Ado's New Genesis structure:
 * - 0:07–0:20 Intro burst & shimmer
 * - 0:32–0:44 Twin tall flanking columns & low dance
 * - 0:44–1:16 Chorus 1 Punch Shooters + Side Long Arches
 * - 1:58–2:20 Iconic Left-to-Right & Right-to-Left solo 35m Side Long Arch sweeps
 * - 3:30–3:46 Dual Crossing Side Long Arches + 85-Nozzle Grand Finale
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
      beat: 0,
      durationBeats: 28,
      banks: { screen: 0.85, fan: 0.72, matrix: 0.55 },
      palette: 'neogenesis',
      projection: 'cyber',
      fanStyle: 'sheet',
      swingMode: 'fan',
      archMode: 'sweep',
      chaseMode: 'center-out',
      punchOnBeats: [0],
      bannerTitle: 'ADO — 新時代 (NEW GENESIS)',
      bannerSubtitle: 'Real Track Sync · 85 Canal City Nozzles',
    },
    {
      beat: 28,
      durationBeats: 28,
      banks: { matrix: 0.82, swing: 0.78, fan: 0.85, ring: 0.68, screen: 0.85 },
      fanStyle: 'dual',
      swingMode: 'whip',
      chaseMode: 'ltr',
    },
    {
      // 0:32–0:44 Twin tall flanking plumes + Punch accents
      beat: 56,
      durationBeats: 28,
      banks: { matrix: 0.88, geyser: 0.85, punch: 0.82, fan: 0.9, screen: 0.9 },
      fanStyle: 'peacock',
      punchPattern: 'alternate',
      swingMode: 'fan',
      chaseMode: 'center-out',
      punchOnBeats: [0, 2],
    },
    {
      // 0:44–1:16 Chorus 1: Punch Shooters + Sweeping Side Long Arches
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
      },
      fanStyle: 'dual',
      punchPattern: 'volley',
      swingMode: 'cross',
      archMode: 'sweep',
      chaseMode: 'wave',
      punchOnBeats: [0, 2],
      climax: true,
      bannerTitle: 'NEW GENESIS CHORUS',
      bannerSubtitle: 'Punch Shooters & Sweeping Side Arches',
    },
    {
      beat: 156,
      durationBeats: 96,
      banks: { fan: 0.82, matrix: 0.78, swing: 0.88, ring: 0.85, screen: 0.88, punch: 0.75 },
      palette: 'prism',
      projection: 'aurora',
      fanStyle: 'peacock',
      swingMode: 'whip',
      chaseMode: 'rtl',
      punchOnBeats: [0],
    },
    {
      // 1:58–2:09 Left-side solo 35m Long Side Arch sweep over low dancing jets
      beat: 252,
      durationBeats: 24,
      banks: { arch: 1.0, fan: 0.7, matrix: 0.45, screen: 0.8 },
      palette: 'neogenesis',
      projection: 'cyber',
      archMode: 'left',
      fanStyle: 'sheet',
      chaseMode: 'ltr',
      bannerTitle: 'SIDE ARCH SOLO — LEFT TO RIGHT',
      bannerSubtitle: '35m Outer Cannon Spanning the Canal',
    },
    {
      // 2:09–2:20 Right-side answering 35m Long Side Arch sweep
      beat: 276,
      durationBeats: 26,
      banks: { arch: 1.0, fan: 0.75, matrix: 0.5, swing: 0.65, screen: 0.8 },
      archMode: 'right',
      fanStyle: 'dual',
      swingMode: 'fan',
      chaseMode: 'rtl',
    },
    {
      // 2:20–3:15 Bridge & Chorus 2: Alternating Side Arches + Punch Volleys
      beat: 302,
      durationBeats: 124,
      banks: {
        punch: 0.94,
        fan: 0.94,
        matrix: 0.9,
        swing: 0.92,
        ring: 0.88,
        geyser: 0.88,
        screen: 0.92,
        arch: 0.95,
      },
      palette: 'neogenesis',
      projection: 'cyber',
      fanStyle: 'dual',
      punchPattern: 'step',
      swingMode: 'whip',
      archMode: 'alternate',
      chaseMode: 'center-out',
      punchOnBeats: [0, 2],
      climax: true,
    },
    {
      // 3:15–3:46 Iconic 3:30 Dual Crossing Side Long Arches + 85-Nozzle Grand Finale!
      beat: 426,
      durationBeats: 72,
      banks: {
        punch: 1.0,
        fan: 1.0,
        matrix: 1.0,
        swing: 1.0,
        ring: 1.0,
        geyser: 1.0,
        screen: 1.0,
        arch: 1.0,
      },
      palette: 'neogenesis',
      projection: 'fireworks',
      fanStyle: 'dual',
      punchPattern: 'volley',
      swingMode: 'cross',
      archMode: 'bridge',
      chaseMode: 'alternate',
      punchOnBeats: [0, 2],
      strobe: true,
      climax: true,
      bannerTitle: 'DUAL CROSSING ARCH FINALE',
      bannerSubtitle: 'Both 35m Side Cannons × All 85 Nozzles',
    }
  );

  let cueId = 1;
  const push = (beat: number, bank: CueEvent['bank'], durationBeats: number, type: CueEvent['type']) => {
    cues.push({ id: cueId++, beat, bank, durationBeats, type });
  };

  for (let b = 8; b < 490; b += 6) {
    const seg = Math.floor(b / 6) % 9;
    if (b === 84 || b === 132 || b === 252 || b === 302 || b === 426 || b === 468) {
      push(b, 'climax', 2, 'climax');
    } else if (seg === 0) {
      push(b, 'fan', 3, 'hold');
    } else if (seg === 1) {
      push(b, 'punch', 1, 'tap');
    } else if (seg === 2) {
      push(b, 'arch', 4, 'hold');
    } else if (seg === 3) {
      push(b, 'matrix', 3, 'hold');
    } else if (seg === 4) {
      push(b, 'swing', 3.5, 'hold');
    } else if (seg === 5) {
      push(b, 'punch', 1, 'tap');
    } else if (seg === 6) {
      push(b, 'ring', 2.5, 'tap');
    } else if (seg === 7) {
      push(b, 'geyser', 3.5, 'hold');
    } else {
      push(b, 'arch', 4, 'hold');
    }
  }

  return {
    id: 'new-genesis',
    title: 'ADO — 新時代 (NEW GENESIS)',
    subtitle: '19:00 Aqua Panorama · Synced to Real YouTube Track',
    jpTitle: '新時代（Ado）',
    youtubeId: '__xQgvgZaLs',
    youtubeStartSec: 7,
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
      banks: { punch: 0.85, fan: 0.9, matrix: 0.85, swing: 0.95, ring: 0.75, screen: 0.8, arch: 0.82 },
      fanStyle: 'dual',
      punchPattern: 'alternate',
      swingMode: 'whip',
      archMode: 'alternate',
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
      },
      fanStyle: 'peacock',
      punchPattern: 'step',
      swingMode: 'cross',
      archMode: 'sweep',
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
      },
      fanStyle: 'dual',
      punchPattern: 'volley',
      swingMode: 'whip',
      archMode: 'bridge',
      chaseMode: 'alternate',
      punchOnBeats: [0, 2],
      strobe: false,
      climax: true,
      bannerTitle: 'GRAND BRASS FINALE',
      bannerSubtitle: 'All 85 Canal City Nozzles',
    }
  );

  let cueId = 1;
  const push = (beat: number, bank: CueEvent['bank'], durationBeats: number, type: CueEvent['type']) => {
    cues.push({ id: cueId++, beat, bank, durationBeats, type });
  };

  push(8, 'fan', 4, 'hold');
  push(12, 'swing', 4, 'hold');
  push(16, 'punch', 1, 'tap');
  push(20, 'matrix', 3, 'hold');
  push(24, 'arch', 4, 'hold');
  push(28, 'ring', 2, 'tap');
  push(32, 'climax', 2, 'climax');
  push(36, 'swing', 4, 'hold');
  push(42, 'punch', 1, 'tap');
  push(44, 'fan', 3, 'hold');
  push(48, 'punch', 1, 'tap');
  push(52, 'geyser', 4, 'hold');
  push(58, 'arch', 4, 'hold');
  push(64, 'climax', 2, 'climax');
  push(68, 'fan', 4, 'hold');
  push(74, 'punch', 1, 'tap');
  push(78, 'swing', 4, 'hold');
  push(84, 'ring', 2, 'tap');
  push(88, 'punch', 1, 'tap');
  push(96, 'climax', 2, 'climax');
  push(100, 'arch', 4, 'hold');
  push(106, 'fan', 2, 'tap');
  push(112, 'climax', 2, 'climax');
  push(116, 'punch', 1, 'tap');
  push(120, 'swing', 4, 'hold');
  push(126, 'arch', 4, 'hold');
  push(132, 'punch', 1, 'tap');
  push(136, 'geyser', 4, 'hold');
  push(144, 'climax', 2, 'climax');
  push(148, 'punch', 1, 'tap');

  return {
    id: 'valkyrie',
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
      },
      fanStyle: 'dual',
      swingMode: 'cross',
      archMode: 'sweep',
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
      },
      palette: 'valkyrie',
      projection: 'fireworks',
      fanStyle: 'dual',
      punchPattern: 'center-pair',
      swingMode: 'cross',
      archMode: 'bridge',
      chaseMode: 'center-out',
      punchOnBeats: [0, 2],
      climax: true,
      bannerTitle: 'SOARING ARIA FINALE',
      bannerSubtitle: 'Dual Side Bridges & Super Geyser',
    }
  );

  let cueId = 1;
  const push = (beat: number, bank: CueEvent['bank'], durationBeats: number, type: CueEvent['type']) => {
    cues.push({ id: cueId++, beat, bank, durationBeats, type });
  };
  for (let b = 8; b < 208; b += 4) {
    if (b === 56 || b === 128 || b === 176 || b === 200) push(b, 'climax', 2, 'climax');
    else if ((b / 4) % 6 === 0) push(b, 'fan', 3, 'hold');
    else if ((b / 4) % 6 === 1) push(b, 'arch', 3.5, 'hold');
    else if ((b / 4) % 6 === 2) push(b, 'geyser', 3, 'hold');
    else if ((b / 4) % 6 === 3) push(b, 'punch', 1, 'tap');
    else if ((b / 4) % 6 === 4) push(b, 'swing', 3, 'hold');
    else push(b, 'ring', 2, 'tap');
  }

  return {
    id: 'goodbye',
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
      banks: { fan: 0.88, matrix: 0.8, swing: 0.9, ring: 0.85, screen: 0.85, arch: 0.82 },
      fanStyle: 'peacock',
      swingMode: 'cross',
      archMode: 'sweep',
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
      },
      fanStyle: 'dual',
      punchPattern: 'center-pair',
      swingMode: 'wave',
      archMode: 'bridge',
      chaseMode: 'wave',
      punchOnBeats: [0],
      climax: true,
      bannerTitle: 'DANUBE FINALE',
      bannerSubtitle: 'Golden & Aqua Waltz Bloom × Side Bridges',
    }
  );

  let cueId = 1;
  const push = (beat: number, bank: CueEvent['bank'], durationBeats: number, type: CueEvent['type']) => {
    cues.push({ id: cueId++, beat, bank, durationBeats, type });
  };

  for (let b = 6; b < 180; b += 6) {
    const idx = (b / 6) % 7;
    if (b === 48 || b === 96 || b === 144 || b === 168) {
      push(b, 'climax', 2, 'climax');
    } else if (idx === 0) {
      push(b, 'fan', 4.5, 'hold');
    } else if (idx === 1) {
      push(b, 'swing', 4.5, 'hold');
    } else if (idx === 2) {
      push(b, 'arch', 4.5, 'hold');
    } else if (idx === 3) {
      push(b, 'ring', 3, 'hold');
    } else if (idx === 4) {
      push(b, 'matrix', 4.5, 'hold');
    } else if (idx === 5) {
      push(b, 'punch', 1.5, 'tap');
    } else {
      push(b, 'geyser', 4.5, 'hold');
    }
  }

  return {
    id: 'blue-danube',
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

export const SHOWS: readonly ShowDefinition[] = [
  buildNewGenesisShow(),
  buildValkyrieShow(),
  buildGoodbyeShow(),
  buildBlueDanubeShow(),
];

export function getShowById(id: string): ShowDefinition {
  return SHOWS.find((s) => s.id === id) ?? SHOWS[0];
}
