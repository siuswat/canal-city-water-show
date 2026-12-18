import {
  ChoreographyEvent,
  CueEvent,
  DrumHit,
  ShowDefinition,
  SynthNote,
} from '../types/fountain';

/**
 * 17:00 CANAL CITY CLASSIC: RIDE OF THE VALKYRIES (ワルキューレの騎行)
 * Transcribed B-minor Wagner leitmotif in soaring orchestral brass + galloping strings + timpani.
 */
function buildValkyrieShow(): ShowDefinition {
  const bpm = 138;
  const totalBeats = 160; // ~69.5s
  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  // B minor orchestral chord progression
  const chords = [
    [47, 59, 62, 66], // Bm
    [47, 59, 62, 66], // Bm
    [43, 55, 59, 62], // G
    [42, 54, 58, 61], // F#
  ];
  const bassRoots = [35, 35, 31, 30]; // B1, B1, G1, F#1

  // Iconic Valkyrie 8-beat brass phrases (triplet gallop pickup into long heroic hold)
  const phrase1 = [
    { off: 0.0, dur: 0.6, midi: 66 }, // F#4
    { off: 0.67, dur: 0.3, midi: 71 }, // B4
    { off: 1.0, dur: 0.6, midi: 66 }, // F#4
    { off: 1.67, dur: 0.3, midi: 71 }, // B4
    { off: 2.0, dur: 1.9, midi: 74 }, // D5
    { off: 4.0, dur: 2.8, midi: 71 }, // B4
  ];
  const phrase2 = [
    { off: 0.0, dur: 0.6, midi: 74 }, // D5
    { off: 0.67, dur: 0.3, midi: 78 }, // F#5
    { off: 1.0, dur: 0.6, midi: 74 }, // D5
    { off: 1.67, dur: 0.3, midi: 78 }, // F#5
    { off: 2.0, dur: 1.9, midi: 81 }, // A5
    { off: 4.0, dur: 2.8, midi: 78 }, // F#5
  ];
  const phrase3 = [
    { off: 0.0, dur: 0.6, midi: 78 }, // F#5
    { off: 0.67, dur: 0.3, midi: 83 }, // B5
    { off: 1.0, dur: 0.6, midi: 78 }, // F#5
    { off: 1.67, dur: 0.3, midi: 83 }, // B5
    { off: 2.0, dur: 1.9, midi: 86 }, // D6
    { off: 4.0, dur: 1.9, midi: 83 }, // B5
    { off: 6.0, dur: 1.8, midi: 78 }, // F#5
  ];
  const phrase4 = [
    { off: 0.0, dur: 1.4, midi: 76 }, // E5
    { off: 1.5, dur: 0.45, midi: 74 }, // D5
    { off: 2.0, dur: 1.4, midi: 73 }, // C#5
    { off: 3.5, dur: 0.45, midi: 71 }, // B4
    { off: 4.0, dur: 3.6, midi: 78 }, // F#5
  ];

  const phrases = [phrase1, phrase2, phrase3, phrase4];

  for (let bar = 0; bar < totalBeats / 4; bar++) {
    const b0 = bar * 4;
    const ch = chords[bar % 4];
    const root = bassRoots[bar % 4];
    const isHeroic = bar >= 4;

    // Swirling galloping strings ostinato in triplet 9/8 pulse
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
      // Timpani & low strings downbeat punch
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

    // Play heroic Wagner brass leitmotif every 2 bars (8 beats)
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
      chaseMode: 'wave',
      bannerTitle: 'RIDE OF THE VALKYRIES',
      bannerSubtitle: '17:00 Canal City Classic · Nozzle Choreography',
    },
    {
      beat: 16,
      durationBeats: 48,
      banks: { punch: 0.85, fan: 0.9, matrix: 0.85, swing: 0.95, ring: 0.75, screen: 0.8 },
      fanStyle: 'dual',
      punchPattern: 'alternate',
      swingMode: 'whip',
      chaseMode: 'center-out',
      punchOnBeats: [0, 2],
      climax: true,
    },
    {
      beat: 64,
      durationBeats: 48,
      banks: { punch: 0.95, fan: 0.95, matrix: 0.9, swing: 1.0, ring: 0.9, geyser: 0.85, screen: 0.85 },
      fanStyle: 'peacock',
      punchPattern: 'step',
      swingMode: 'cross',
      chaseMode: 'wave',
      punchOnBeats: [0, 2],
      bannerTitle: 'VALKYRIE CRESCENDO',
      bannerSubtitle: 'Strong Punch Shooters & Swing Whips',
    },
    {
      beat: 112,
      durationBeats: 48,
      banks: { punch: 1.0, fan: 1.0, matrix: 0.95, swing: 1.0, ring: 0.95, geyser: 1.0, screen: 0.95 },
      fanStyle: 'dual',
      punchPattern: 'volley',
      swingMode: 'whip',
      chaseMode: 'alternate',
      punchOnBeats: [0, 2],
      strobe: false,
      climax: true,
      bannerTitle: 'GRAND BRASS FINALE',
      bannerSubtitle: 'All 81 Canal City Nozzles',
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
  push(24, 'punch', 1, 'tap');
  push(28, 'ring', 2, 'tap');
  push(32, 'climax', 2, 'climax');
  push(36, 'swing', 4, 'hold');
  push(42, 'punch', 1, 'tap');
  push(44, 'fan', 3, 'hold');
  push(48, 'punch', 1, 'tap');
  push(52, 'geyser', 4, 'hold');
  push(58, 'matrix', 2, 'tap');
  push(64, 'climax', 2, 'climax');
  push(68, 'fan', 4, 'hold');
  push(74, 'punch', 1, 'tap');
  push(78, 'swing', 4, 'hold');
  push(84, 'ring', 2, 'tap');
  push(88, 'punch', 1, 'tap');
  push(96, 'climax', 2, 'climax');
  push(100, 'geyser', 4, 'hold');
  push(106, 'fan', 2, 'tap');
  push(112, 'climax', 2, 'climax');
  push(116, 'punch', 1, 'tap');
  push(120, 'swing', 4, 'hold');
  push(126, 'ring', 2, 'tap');
  push(128, 'punch', 1, 'tap');
  push(136, 'geyser', 4, 'hold');
  push(144, 'climax', 2, 'climax');
  push(148, 'punch', 1, 'tap');

  return {
    id: 'valkyrie',
    title: 'RIDE OF THE VALKYRIES',
    subtitle: '17:00 Classic · Wagner Brass & Punch Shooters',
    jpTitle: 'ワルキューレの騎行',
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Maestro',
    palette: 'valkyrie',
    projection: 'fireworks',
    description:
      'Canal City’s iconic 17:00 showpiece: soaring Wagner brass motifs, galloping strings, explosive Strong Punch Shooter volleys, and rapid S-curve Swing Whips.',
    cues,
    choreography,
    notes,
    drums,
  };
}

/**
 * 10:00 CANAL CITY MORNING/TWILIGHT CLASSIC: THE BLUE DANUBE (美しき碧きドナウ)
 * Transcribed Johann Strauss II D-major 3/4 Waltz theme in lush strings, harp, and brass accents.
 */
function buildBlueDanubeShow(): ShowDefinition {
  const bpm = 152;
  const totalBeats = 144; // 48 waltz bars (~57s? Let's make 192 beats = 64 bars ~75s!)
  const realTotalBeats = 192;
  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  // Strauss Waltz No. 1A + 1B (16-bar cycle = 48 beats)
  // Bars 0..3: D major (D4-F#4-A4-A4 -> A5-A5 -> F#5-F#5)
  // Bars 4..7: D major (D4-F#4-A4-A4 -> A5-A5 -> G5-G5)
  // Bars 8..11: A7 (C#4-E4-B4-B4 -> B5-B5 -> G5-G5)
  // Bars 12..15: A7 -> D (C#4-E4-B4-B4 -> B5-B5 -> F#5-F#5)
  const waltzMelody = [
    // Cycle bars 0..15 (1 note per beat or held)
    62, 66, 69, // bar 0: D4 F#4 A4
    69, -1, 81, // bar 1: A4 (hold) A5
    81, 78, -1, // bar 2: A5 F#5
    78, -1, -1, // bar 3: F#5

    62, 66, 69, // bar 4: D4 F#4 A4
    69, -1, 81, // bar 5: A4 A5
    81, 79, -1, // bar 6: A5 G5
    79, -1, -1, // bar 7: G5

    61, 64, 71, // bar 8: C#4 E4 B4
    71, -1, 83, // bar 9: B4 B5
    83, 79, -1, // bar 10: B5 G5
    79, -1, -1, // bar 11: G5

    61, 64, 71, // bar 12: C#4 E4 B4
    71, -1, 83, // bar 13: B4 B5
    83, 78, -1, // bar 14: B5 F#5
    78, -1, -1, // bar 15: F#5
  ];

  const chordCycle = [
    { root: 38, triad: [62, 66, 69] }, // D
    { root: 38, triad: [62, 66, 69] },
    { root: 38, triad: [62, 66, 69] },
    { root: 38, triad: [62, 66, 69] },
    { root: 38, triad: [62, 66, 69] },
    { root: 38, triad: [62, 66, 69] },
    { root: 45, triad: [61, 64, 67] }, // A7
    { root: 45, triad: [61, 64, 67] },
    { root: 45, triad: [61, 64, 67] },
    { root: 45, triad: [61, 64, 67] },
    { root: 45, triad: [61, 64, 67] },
    { root: 45, triad: [61, 64, 67] },
    { root: 45, triad: [61, 64, 67] },
    { root: 45, triad: [61, 64, 67] },
    { root: 38, triad: [62, 66, 69] }, // D
    { root: 38, triad: [62, 66, 69] },
  ];

  for (let bar = 0; bar < realTotalBeats / 3; bar++) {
    const b0 = bar * 3;
    const ch = chordCycle[bar % 16];
    const isGrand = bar >= 32;

    // 3/4 Oom-pah-pah waltz accompaniment
    notes.push({ beat: b0, durationBeats: 1.0, midi: ch.root, voice: 'timpani', velocity: isGrand ? 0.65 : 0.42 });
    notes.push({ beat: b0, durationBeats: 1.2, midi: ch.root + 12, voice: 'bass', velocity: 0.55 });
    for (const m of ch.triad) {
      notes.push({ beat: b0 + 1, durationBeats: 0.65, midi: m, voice: 'strings', velocity: 0.46 });
      notes.push({ beat: b0 + 2, durationBeats: 0.65, midi: m, voice: 'harp', velocity: 0.42 });
    }

    // Main Strauss melody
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
          notes.push({
            beat: b0 + beat,
            durationBeats: 1.35,
            midi: m,
            voice: 'brass',
            velocity: 0.62,
          });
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
      chaseMode: 'wave',
      bannerTitle: 'THE BLUE DANUBE',
      bannerSubtitle: '10:00 Dancing Water · Strauss 3/4 Waltz',
    },
    {
      beat: 48,
      durationBeats: 48,
      banks: { fan: 0.88, matrix: 0.8, swing: 0.9, ring: 0.85, screen: 0.85 },
      fanStyle: 'peacock',
      swingMode: 'cross',
      chaseMode: 'center-out',
      punchOnBeats: [0],
    },
    {
      beat: 96,
      durationBeats: 96,
      banks: { punch: 0.82, fan: 0.95, matrix: 0.9, swing: 0.95, ring: 0.9, geyser: 0.85, screen: 0.9 },
      fanStyle: 'dual',
      punchPattern: 'center-pair',
      swingMode: 'wave',
      chaseMode: 'wave',
      punchOnBeats: [0],
      climax: true,
      bannerTitle: 'DANUBE FINALE',
      bannerSubtitle: 'Golden & Aqua Waltz Bloom',
    }
  );

  let cueId = 1;
  const push = (beat: number, bank: CueEvent['bank'], durationBeats: number, type: CueEvent['type']) => {
    cues.push({ id: cueId++, beat, bank, durationBeats, type });
  };

  for (let b = 6; b < totalBeats + 36; b += 6) {
    const idx = (b / 6) % 6;
    if (b === 48 || b === 96 || b === 144 || b === 168) {
      push(b, 'climax', 2, 'climax');
    } else if (idx === 0) {
      push(b, 'fan', 4.5, 'hold');
    } else if (idx === 1) {
      push(b, 'swing', 4.5, 'hold');
    } else if (idx === 2) {
      push(b, 'ring', 3, 'hold');
    } else if (idx === 3) {
      push(b, 'matrix', 4.5, 'hold');
    } else if (idx === 4) {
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
    bpm,
    totalBeats: realTotalBeats,
    timeSignature: 3,
    difficulty: 'Standard',
    palette: 'hakata',
    projection: 'aurora',
    description:
      'Canal City’s timeless 3/4 waltz featuring Strauss’s authentic D-major strings & harp theme, sweeping V-Fan water sheets, Bouquet Rings, and waltz-beat Punch accents.',
    cues,
    choreography,
    notes,
    drums,
  };
}

/**
 * 11:00 CANAL CITY CLASSIC: POMP AND CIRCUMSTANCE (威風堂々 — Elgar)
 */
function buildPompShow(): ShowDefinition {
  const bpm = 108;
  const totalBeats = 128; // 32 bars (~71s)
  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  // Elgar "Land of Hope and Glory" Trio melody in G Major (G4=67, A4=69, B4=71, C5=72, D5=74, E5=76)
  const elgarPhraseA = [
    { off: 0, dur: 1.9, midi: 71 }, // B4
    { off: 2, dur: 0.9, midi: 69 }, // A4
    { off: 3, dur: 0.9, midi: 67 }, // G4
    { off: 4, dur: 1.4, midi: 66 }, // F#4
    { off: 5.5, dur: 0.45, midi: 67 }, // G4
    { off: 6, dur: 0.9, midi: 69 }, // A4
    { off: 7, dur: 0.9, midi: 62 }, // D4
    { off: 8, dur: 1.9, midi: 64 }, // E4
    { off: 10, dur: 1.9, midi: 72 }, // C5
    { off: 12, dur: 3.6, midi: 71 }, // B4
  ];
  const elgarPhraseB = [
    { off: 0, dur: 1.9, midi: 69 }, // A4
    { off: 2, dur: 0.9, midi: 67 }, // G4
    { off: 3, dur: 0.9, midi: 66 }, // F#4
    { off: 4, dur: 1.9, midi: 67 }, // G4
    { off: 6, dur: 0.9, midi: 74 }, // D5
    { off: 7, dur: 0.9, midi: 71 }, // B4
    { off: 8, dur: 1.9, midi: 69 }, // A4
    { off: 10, dur: 1.9, midi: 67 }, // G4
    { off: 12, dur: 3.6, midi: 74 }, // D5
  ];

  const chords = [
    [55, 59, 62], // G
    [50, 54, 57], // D
    [52, 55, 60], // C
    [55, 59, 62], // G
  ];
  const bass = [43, 38, 36, 43];

  for (let bar = 0; bar < totalBeats / 4; bar++) {
    const b0 = bar * 4;
    const ch = chords[bar % 4];
    const root = bass[bar % 4];
    const grand = bar >= 16;

    for (const m of ch) {
      notes.push({ beat: b0, durationBeats: 3.8, midi: m, voice: 'strings', velocity: grand ? 0.72 : 0.54 });
    }
    for (let s = 0; s < 4; s++) {
      notes.push({ beat: b0 + s, durationBeats: 0.85, midi: root, voice: 'bass', velocity: 0.6 });
      if (s === 0 || s === 2) {
        notes.push({ beat: b0 + s, durationBeats: 0.7, midi: root + 12, voice: 'timpani', velocity: grand ? 0.82 : 0.55 });
      }
      drums.push({ beat: b0 + s, type: 'kick', velocity: grand ? 0.78 : 0.55 });
      if (s === 1 || s === 3) drums.push({ beat: b0 + s, type: 'snare', velocity: grand ? 0.65 : 0.42 });
    }

    if (bar % 4 === 0) {
      const ph = (bar / 4) % 2 === 0 ? elgarPhraseA : elgarPhraseB;
      for (const n of ph) {
        notes.push({
          beat: b0 + n.off,
          durationBeats: n.dur,
          midi: n.midi,
          voice: grand ? 'brass' : 'strings',
          velocity: grand ? 0.88 : 0.7,
        });
      }
    }
    if (bar === 16 || bar === 24) {
      drums.push({ beat: b0, type: 'crash', velocity: 0.85 });
    }
  }

  choreography.push(
    {
      beat: 0,
      durationBeats: 32,
      banks: { fan: 0.85, matrix: 0.75, ring: 0.75, screen: 0.7 },
      palette: 'valkyrie',
      projection: 'hakata',
      fanStyle: 'peacock',
      swingMode: 'fan',
      chaseMode: 'center-out',
      bannerTitle: 'POMP & CIRCUMSTANCE',
      bannerSubtitle: '11:00 Royal March · Peacock Fans & Super Geyser',
    },
    {
      beat: 32,
      durationBeats: 48,
      banks: { punch: 0.9, fan: 0.95, matrix: 0.9, swing: 0.85, ring: 0.85, geyser: 0.9, screen: 0.85 },
      fanStyle: 'dual',
      punchPattern: 'step',
      swingMode: 'cross',
      chaseMode: 'wave',
      punchOnBeats: [0, 2],
      climax: true,
    },
    {
      beat: 80,
      durationBeats: 48,
      banks: { punch: 1.0, fan: 1.0, matrix: 0.95, swing: 0.95, ring: 0.95, geyser: 1.0, screen: 0.95 },
      fanStyle: 'dual',
      punchPattern: 'volley',
      swingMode: 'whip',
      chaseMode: 'center-out',
      punchOnBeats: [0, 2],
      climax: true,
      bannerTitle: 'ROYAL FINALE',
      bannerSubtitle: 'Canal City Hakata Grand Salute',
    }
  );

  let cueId = 1;
  const push = (beat: number, bank: CueEvent['bank'], durationBeats: number, type: CueEvent['type']) => {
    cues.push({ id: cueId++, beat, bank, durationBeats, type });
  };
  for (let b = 8; b < 120; b += 4) {
    if (b === 32 || b === 64 || b === 96 || b === 116) push(b, 'climax', 2, 'climax');
    else if ((b / 4) % 5 === 0) push(b, 'fan', 3, 'hold');
    else if ((b / 4) % 5 === 1) push(b, 'punch', 1, 'tap');
    else if ((b / 4) % 5 === 2) push(b, 'geyser', 3, 'hold');
    else if ((b / 4) % 5 === 3) push(b, 'swing', 3, 'hold');
    else push(b, 'ring', 2, 'tap');
  }

  return {
    id: 'pomp',
    title: 'POMP & CIRCUMSTANCE',
    subtitle: '11:00 Classic · Elgar Triumphal March',
    jpTitle: '威風堂々',
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Standard',
    palette: 'valkyrie',
    projection: 'hakata',
    description:
      'Elgar’s majestic 11:00 showpiece pairing warm ceremonial brass & strings with symmetrical Peacock Fan nozzles, a 26m Center Super Geyser, and timed Punch salutes.',
    cues,
    choreography,
    notes,
    drums,
  };
}

/**
 * 19:00 CANAL AQUA PANORAMA STYLE: NEW ERA ELECTRO-POP (新時代スタイル)
 */
function buildNewEraShow(): ShowDefinition {
  const bpm = 136;
  const totalBeats = 160; // ~70.5s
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

  for (let bar = 0; bar < totalBeats / 4; bar++) {
    const b0 = bar * 4;
    const ch = chords[bar % 4];
    const root = bassRoots[bar % 4];
    const isChorus = (bar >= 12 && bar < 24) || bar >= 28;
    const isBreak = bar >= 24 && bar < 28;

    for (const m of ch) {
      notes.push({ beat: b0, durationBeats: 3.8, midi: m, voice: 'pad', velocity: isChorus ? 0.65 : 0.45 });
    }

    if (!isBreak) {
      const step = isChorus ? 0.5 : 1;
      for (let s = 0; s < 4; s += step) {
        notes.push({
          beat: b0 + s,
          durationBeats: step * 0.82,
          midi: root + (s % 1 === 0.5 ? 12 : 0),
          voice: 'bass',
          velocity: isChorus ? 0.78 : 0.55,
        });
      }
    }

    for (let s = 0; s < 8; s++) {
      notes.push({
        beat: b0 + s * 0.5,
        durationBeats: 0.38,
        midi: ch[s % ch.length] + 12,
        voice: 'arp',
        velocity: isBreak ? 0.68 : 0.45,
      });
    }

    if (bar % 2 === 0 && bar >= 4 && !isBreak) {
      for (const m of hookMelody) {
        notes.push({
          beat: b0 + m.off,
          durationBeats: m.dur,
          midi: m.midi + (isChorus ? 0 : -12),
          voice: isChorus ? 'lead' : 'strings',
          velocity: isChorus ? 0.82 : 0.58,
        });
      }
    }

    for (let beat = 0; beat < 4; beat++) {
      if (!isBreak) {
        drums.push({ beat: b0 + beat, type: 'kick', velocity: isChorus ? 0.94 : 0.75 });
        if (beat === 1 || beat === 3) {
          drums.push({ beat: b0 + beat, type: 'snare', velocity: isChorus ? 0.84 : 0.62 });
        }
      }
      drums.push({ beat: b0 + beat + 0.5, type: 'hat', velocity: isChorus ? 0.68 : 0.42 });
    }
    if (bar === 12 || bar === 28 || bar === 36) {
      drums.push({ beat: b0, type: 'crash', velocity: 0.88 });
    }
  }

  choreography.push(
    {
      beat: 0,
      durationBeats: 16,
      banks: { screen: 0.85, fan: 0.75, matrix: 0.5 },
      palette: 'neogenesis',
      projection: 'cyber',
      fanStyle: 'sheet',
      swingMode: 'fan',
      chaseMode: 'center-out',
      bannerTitle: 'NEW ERA AQUA PANORAMA',
      bannerSubtitle: '19:00 Synth-Pop × Use YouTube Sync for Real Ado Audio',
    },
    {
      beat: 16,
      durationBeats: 32,
      banks: { matrix: 0.85, swing: 0.8, fan: 0.85, ring: 0.65, screen: 0.85 },
      fanStyle: 'dual',
      swingMode: 'whip',
      chaseMode: 'ltr',
      punchOnBeats: [0],
    },
    {
      beat: 48,
      durationBeats: 48,
      banks: { punch: 0.95, fan: 0.95, matrix: 0.9, swing: 0.95, ring: 0.85, geyser: 0.9, screen: 0.9 },
      fanStyle: 'dual',
      punchPattern: 'volley',
      swingMode: 'cross',
      chaseMode: 'center-out',
      punchOnBeats: [0, 2],
      climax: true,
      bannerTitle: 'CHORUS SURGE',
      bannerSubtitle: '81 Nozzles Full Synchronization',
    },
    {
      beat: 96,
      durationBeats: 16,
      banks: { screen: 0.9, ring: 0.8, swing: 0.75 },
      palette: 'hakata',
      projection: 'aurora',
      swingMode: 'wave',
    },
    {
      beat: 112,
      durationBeats: 48,
      banks: { punch: 1.0, fan: 1.0, matrix: 1.0, swing: 1.0, ring: 1.0, geyser: 1.0, screen: 1.0 },
      palette: 'neogenesis',
      projection: 'cyber',
      fanStyle: 'dual',
      punchPattern: 'alternate',
      swingMode: 'whip',
      chaseMode: 'alternate',
      punchOnBeats: [0, 2],
      strobe: true,
      climax: true,
      bannerTitle: 'GRAND FINALE',
      bannerSubtitle: 'Hakata Sun Plaza Climax',
    }
  );

  let cueId = 1;
  const push = (beat: number, bank: CueEvent['bank'], durationBeats: number, type: CueEvent['type']) => {
    cues.push({ id: cueId++, beat, bank, durationBeats, type });
  };
  push(8, 'screen', 4, 'hold');
  push(12, 'fan', 2, 'tap');
  push(16, 'matrix', 2, 'tap');
  push(20, 'fan', 2, 'tap');
  push(24, 'swing', 4, 'hold');
  push(28, 'ring', 2, 'tap');
  push(32, 'punch', 1, 'tap');
  push(36, 'geyser', 4, 'hold');
  push(40, 'matrix', 1, 'tap');
  push(42, 'fan', 1, 'tap');
  push(44, 'punch', 1, 'tap');
  push(48, 'climax', 2, 'climax');
  push(52, 'matrix', 1, 'tap');
  push(54, 'swing', 3, 'hold');
  push(58, 'punch', 1, 'tap');
  push(60, 'ring', 2, 'tap');
  push(64, 'punch', 1, 'tap');
  push(66, 'fan', 2, 'tap');
  push(70, 'geyser', 3, 'hold');
  push(74, 'matrix', 1, 'tap');
  push(76, 'punch', 1, 'tap');
  push(80, 'climax', 2, 'climax');
  push(84, 'swing', 4, 'hold');
  push(90, 'ring', 2, 'tap');
  push(92, 'punch', 1, 'tap');
  push(96, 'screen', 6, 'hold');
  push(100, 'fan', 4, 'hold');
  push(106, 'ring', 4, 'hold');
  push(112, 'climax', 2, 'climax');
  push(116, 'punch', 1, 'tap');
  push(118, 'matrix', 1, 'tap');
  push(120, 'swing', 4, 'hold');
  push(126, 'ring', 2, 'tap');
  push(128, 'punch', 1, 'tap');
  push(130, 'fan', 2, 'tap');
  push(134, 'geyser', 2, 'tap');
  push(140, 'punch', 1, 'tap');
  push(144, 'climax', 2, 'climax');
  push(148, 'punch', 1, 'tap');
  push(152, 'climax', 2, 'climax');

  return {
    id: 'new-era',
    title: 'NEW ERA AQUA PANORAMA',
    subtitle: '19:00 Synth-Pop · Pairs with Ado 新時代 YouTube Sync',
    jpTitle: '新時代アクアパノラマ',
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Energetic',
    palette: 'neogenesis',
    projection: 'cyber',
    description:
      'High-energy 19:00 Aqua Panorama choreography inspired by Ado’s New Genesis at Canal City. Open Music / YouTube Sync to play alongside the real YouTube track or your own MP3!',
    cues,
    choreography,
    notes,
    drums,
  };
}

export const SHOWS: readonly ShowDefinition[] = [
  buildValkyrieShow(),
  buildBlueDanubeShow(),
  buildPompShow(),
  buildNewEraShow(),
];

export function getShowById(id: string): ShowDefinition {
  return SHOWS.find((s) => s.id === id) ?? SHOWS[0];
}
