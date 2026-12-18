import {
  ChoreographyEvent,
  CueEvent,
  DrumHit,
  ShowDefinition,
  SynthNote,
} from '../types/fountain';

function buildNeoGenesisShow(): ShowDefinition {
  const bpm = 136;
  const totalBeats = 160; // ~70.5s
  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  // F minor / Ab major uplifting synth-pop progression: Fm7 -> DbMaj7 -> Eb -> Cm7
  const chords = [
    [53, 60, 65, 68], // Fm
    [49, 61, 65, 68], // Db
    [51, 63, 67, 70], // Eb
    [48, 60, 63, 67], // Cm
  ];
  const bassRoots = [41, 37, 39, 36]; // F2, Db2, Eb2, C2

  const melodyPhrase = [
    { off: 0, dur: 0.75, midi: 77 },
    { off: 0.75, dur: 0.75, midi: 75 },
    { off: 1.5, dur: 0.5, midi: 72 },
    { off: 2.0, dur: 1.0, midi: 75 },
    { off: 3.0, dur: 1.0, midi: 77 },
    { off: 4.0, dur: 0.75, midi: 80 },
    { off: 4.75, dur: 0.75, midi: 79 },
    { off: 5.5, dur: 0.5, midi: 75 },
    { off: 6.0, dur: 2.0, midi: 77 },
  ];

  for (let bar = 0; bar < totalBeats / 4; bar++) {
    const b0 = bar * 4;
    const ch = chords[bar % 4];
    const root = bassRoots[bar % 4];
    const isChorus = (bar >= 12 && bar < 24) || bar >= 28;
    const isBreak = bar >= 24 && bar < 28;

    // Pad chords every bar
    for (const m of ch) {
      notes.push({ beat: b0, durationBeats: 3.8, midi: m, voice: 'pad', velocity: isChorus ? 0.65 : 0.45 });
    }

    // Driving octave synth bass
    if (!isBreak) {
      const step = isChorus ? 0.5 : 1;
      for (let s = 0; s < 4; s += step) {
        const oct = s % 1 === 0.5 ? 12 : 0;
        notes.push({
          beat: b0 + s,
          durationBeats: step * 0.82,
          midi: root + oct,
          voice: 'bass',
          velocity: isChorus ? 0.75 : 0.55,
        });
      }
    }

    // Sparkling arpeggios
    for (let s = 0; s < 8; s++) {
      notes.push({
        beat: b0 + s * 0.5,
        durationBeats: 0.4,
        midi: ch[s % ch.length] + 12,
        voice: 'arp',
        velocity: isBreak ? 0.65 : 0.42,
      });
    }

    // Lead hook on 2-bar phrases
    if (bar % 2 === 0 && bar >= 4 && !isBreak) {
      for (const m of melodyPhrase) {
        notes.push({
          beat: b0 + m.off,
          durationBeats: m.dur * 0.9,
          midi: m.midi + (isChorus ? 0 : -12),
          voice: 'lead',
          velocity: isChorus ? 0.78 : 0.55,
        });
      }
    }

    // Drums
    for (let beat = 0; beat < 4; beat++) {
      if (!isBreak) {
        drums.push({ beat: b0 + beat, type: 'kick', velocity: isChorus ? 0.92 : 0.74 });
        if (beat === 1 || beat === 3) {
          drums.push({ beat: b0 + beat, type: 'snare', velocity: isChorus ? 0.82 : 0.6 });
        }
      }
      drums.push({ beat: b0 + beat + 0.5, type: 'hat', velocity: isChorus ? 0.65 : 0.4 });
    }
    if (bar === 12 || bar === 28 || bar === 36) {
      drums.push({ beat: b0, type: 'crash', velocity: 0.85 });
    }
  }

  // Choreography timeline for Showcase & Director ambient automation
  choreography.push(
    {
      beat: 0,
      durationBeats: 16,
      banks: { screen: 0.8, arches: 0.65, mini: 0.4 },
      palette: 'neogenesis',
      projection: 'cyber',
      chaseMode: 'center-out',
      oarsmenMode: 'fan',
      bannerTitle: 'NEO GENESIS',
      bannerSubtitle: 'Canal Aqua Panorama × Sun Plaza Stage',
    },
    {
      beat: 16,
      durationBeats: 32,
      banks: { mini: 0.8, oarsmen: 0.75, crown: 0.6, screen: 0.85 },
      oarsmenMode: 'wave',
      chaseMode: 'ltr',
    },
    {
      beat: 48,
      durationBeats: 48,
      banks: { shooters: 0.95, mini: 0.9, oarsmen: 0.95, crown: 0.85, arches: 0.8, screen: 0.95 },
      oarsmenMode: 'crisscross',
      chaseMode: 'center-out',
      climax: true,
      bannerTitle: 'CHORUS SURGE',
      bannerSubtitle: '81 Nozzles Full Synchronization',
    },
    {
      beat: 96,
      durationBeats: 16,
      banks: { screen: 0.9, arches: 0.85, spinners: 0.7 },
      oarsmenMode: 'helix',
      palette: 'hakata',
      projection: 'aurora',
    },
    {
      beat: 112,
      durationBeats: 48,
      banks: { shooters: 1.0, mini: 1.0, oarsmen: 1.0, crown: 1.0, arches: 0.95, spinners: 0.9, screen: 1.0 },
      palette: 'neogenesis',
      projection: 'cyber',
      oarsmenMode: 'crisscross',
      chaseMode: 'alternate',
      strobe: true,
      climax: true,
      bannerTitle: 'GRAND FINALE',
      bannerSubtitle: 'Hakata Sun Plaza Climax',
    }
  );

  // Fair, musical playable Beat Cue Chart
  let cueId = 1;
  const pushCue = (beat: number, bank: CueEvent['bank'], durationBeats: number, type: CueEvent['type']) => {
    cues.push({ id: cueId++, beat, bank, durationBeats, type });
  };

  // Intro & Verse (bars 2..11)
  pushCue(8, 'screen', 4, 'hold');
  pushCue(12, 'arches', 2, 'tap');
  pushCue(16, 'mini', 2, 'tap');
  pushCue(20, 'mini', 2, 'tap');
  pushCue(24, 'oarsmen', 4, 'hold');
  pushCue(28, 'crown', 2, 'tap');
  pushCue(32, 'shooters', 1, 'tap');
  pushCue(36, 'spinners', 4, 'hold');
  pushCue(40, 'mini', 1, 'tap');
  pushCue(42, 'arches', 1, 'tap');
  pushCue(44, 'shooters', 1, 'tap');

  // Chorus 1 (bars 12..23)
  pushCue(48, 'climax', 2, 'climax');
  pushCue(52, 'mini', 1, 'tap');
  pushCue(54, 'oarsmen', 3, 'hold');
  pushCue(58, 'shooters', 1, 'tap');
  pushCue(60, 'crown', 2, 'tap');
  pushCue(64, 'shooters', 1, 'tap');
  pushCue(66, 'arches', 2, 'tap');
  pushCue(70, 'spinners', 3, 'hold');
  pushCue(74, 'mini', 1, 'tap');
  pushCue(76, 'shooters', 1, 'tap');
  pushCue(80, 'climax', 2, 'climax');
  pushCue(84, 'oarsmen', 4, 'hold');
  pushCue(90, 'crown', 2, 'tap');
  pushCue(92, 'shooters', 1, 'tap');

  // Bridge (bars 24..27)
  pushCue(96, 'screen', 6, 'hold');
  pushCue(100, 'arches', 4, 'hold');
  pushCue(106, 'spinners', 4, 'hold');

  // Final Chorus & Climax (bars 28..39)
  pushCue(112, 'climax', 2, 'climax');
  pushCue(116, 'shooters', 1, 'tap');
  pushCue(118, 'mini', 1, 'tap');
  pushCue(120, 'oarsmen', 4, 'hold');
  pushCue(126, 'crown', 2, 'tap');
  pushCue(128, 'shooters', 1, 'tap');
  pushCue(130, 'arches', 2, 'tap');
  pushCue(134, 'spinners', 2, 'tap');
  pushCue(136, 'mini', 2, 'tap');
  pushCue(140, 'shooters', 1, 'tap');
  pushCue(144, 'climax', 2, 'climax');
  pushCue(148, 'shooters', 1, 'tap');
  pushCue(150, 'crown', 2, 'tap');
  pushCue(152, 'climax', 2, 'climax');

  return {
    id: 'neo-genesis',
    title: 'NEO GENESIS',
    subtitle: 'Canal Aqua Panorama × Cyber Pop',
    jpTitle: '新時代アクアパノラマ',
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Energetic',
    palette: 'neogenesis',
    projection: 'cyber',
    description:
      'High-voltage synth-pop tribute inspired by the Ado New Genesis Canal City fountain show. Features pneumatic Air Shooter drops and synchronized neon water curtains.',
    cues,
    choreography,
    notes,
    drums,
  };
}

function buildValkyrieShow(): ShowDefinition {
  const bpm = 128;
  const totalBeats = 152; // ~71s
  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  // Heroic minor fanfare: Am - F - Dm - E7
  const chords = [
    [57, 60, 64, 69], // Am
    [53, 57, 60, 65], // F
    [50, 53, 57, 62], // Dm
    [52, 56, 59, 64], // E
  ];
  const bassRoots = [45, 41, 38, 40];

  // Classic galloping motif intervals
  const motif = [
    { off: 0, dur: 0.75, midi: 69 },
    { off: 0.75, dur: 0.25, midi: 72 },
    { off: 1.0, dur: 1.0, midi: 76 },
    { off: 2.0, dur: 0.75, midi: 72 },
    { off: 2.75, dur: 0.25, midi: 76 },
    { off: 3.0, dur: 1.0, midi: 81 },
  ];

  for (let bar = 0; bar < totalBeats / 4; bar++) {
    const b0 = bar * 4;
    const ch = chords[bar % 4];
    const root = bassRoots[bar % 4];
    const isGrand = bar >= 8;

    for (const m of ch) {
      notes.push({ beat: b0, durationBeats: 3.7, midi: m, voice: 'pad', velocity: isGrand ? 0.65 : 0.45 });
    }

    // Galloping brass bass
    for (let s = 0; s < 4; s++) {
      notes.push({ beat: b0 + s, durationBeats: 0.65, midi: root, voice: 'bass', velocity: 0.7 });
      notes.push({ beat: b0 + s + 0.66, durationBeats: 0.28, midi: root + 12, voice: 'bass', velocity: 0.5 });
    }

    if (bar % 2 === 0 && bar >= 2) {
      for (const m of motif) {
        notes.push({
          beat: b0 + m.off,
          durationBeats: m.dur * 0.9,
          midi: m.midi,
          voice: 'lead',
          velocity: isGrand ? 0.8 : 0.58,
        });
      }
    }

    for (let beat = 0; beat < 4; beat++) {
      drums.push({ beat: b0 + beat, type: 'kick', velocity: isGrand ? 0.95 : 0.72 });
      drums.push({ beat: b0 + beat + 0.66, type: 'hat', velocity: 0.45 });
      if (beat === 1 || beat === 3) {
        drums.push({ beat: b0 + beat, type: 'snare', velocity: isGrand ? 0.85 : 0.62 });
      }
    }
    if (bar % 8 === 0 && bar > 0) {
      drums.push({ beat: b0, type: 'crash', velocity: 0.88 });
    }
  }

  choreography.push(
    {
      beat: 0,
      durationBeats: 32,
      banks: { crown: 0.7, oarsmen: 0.75, screen: 0.7 },
      palette: 'valkyrie',
      projection: 'fireworks',
      oarsmenMode: 'fan',
      chaseMode: 'center-out',
      bannerTitle: 'VALKYRIE OVERTURE',
      bannerSubtitle: 'Symphonic Brass & Gold Shooters',
    },
    {
      beat: 32,
      durationBeats: 48,
      banks: { shooters: 0.95, oarsmen: 0.95, mini: 0.85, crown: 0.8, arches: 0.75, screen: 0.85 },
      oarsmenMode: 'crisscross',
      chaseMode: 'alternate',
      climax: true,
    },
    {
      beat: 80,
      durationBeats: 72,
      banks: { shooters: 1.0, mini: 0.95, oarsmen: 1.0, crown: 1.0, arches: 0.9, spinners: 0.85, screen: 1.0 },
      oarsmenMode: 'helix',
      chaseMode: 'center-out',
      climax: true,
      bannerTitle: 'SYMPHONIC CLIMAX',
      bannerSubtitle: 'Sun Plaza Full Brass Volley',
    }
  );

  let cueId = 1;
  const push = (beat: number, bank: CueEvent['bank'], durationBeats: number, type: CueEvent['type']) => {
    cues.push({ id: cueId++, beat, bank, durationBeats, type });
  };

  push(8, 'crown', 4, 'hold');
  push(12, 'oarsmen', 4, 'hold');
  push(16, 'shooters', 1, 'tap');
  push(20, 'mini', 2, 'tap');
  push(24, 'arches', 3, 'hold');
  push(28, 'shooters', 1, 'tap');
  push(32, 'climax', 2, 'climax');
  push(36, 'oarsmen', 4, 'hold');
  push(42, 'shooters', 1, 'tap');
  push(44, 'crown', 2, 'tap');
  push(48, 'shooters', 1, 'tap');
  push(52, 'spinners', 4, 'hold');
  push(58, 'mini', 1, 'tap');
  push(60, 'shooters', 1, 'tap');
  push(64, 'climax', 2, 'climax');
  push(70, 'arches', 3, 'hold');
  push(76, 'mini', 2, 'tap');
  push(80, 'climax', 2, 'climax');
  push(84, 'shooters', 1, 'tap');
  push(88, 'oarsmen', 4, 'hold');
  push(94, 'crown', 2, 'tap');
  push(96, 'shooters', 1, 'tap');
  push(100, 'spinners', 4, 'hold');
  push(106, 'mini', 2, 'tap');
  push(112, 'climax', 2, 'climax');
  push(116, 'shooters', 1, 'tap');
  push(120, 'arches', 3, 'hold');
  push(126, 'crown', 2, 'tap');
  push(132, 'shooters', 1, 'tap');
  push(136, 'climax', 2, 'climax');
  push(142, 'shooters', 1, 'tap');

  return {
    id: 'valkyrie',
    title: 'VALKYRIE OVERTURE',
    subtitle: 'Ride of the Valkyries × Gold Volley',
    jpTitle: 'ワルキューレの騎行',
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Maestro',
    palette: 'valkyrie',
    projection: 'fireworks',
    description:
      'Dramatic orchestral tribute to Canal City’s legendary Ride of the Valkyries show, pairing towering golden Air Shooter salvos with crisscrossing Oarsmen.',
    cues,
    choreography,
    notes,
    drums,
  };
}

function buildHakataSplashShow(): ShowDefinition {
  const bpm = 144;
  const totalBeats = 168; // ~70s
  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  // Bright playful J-Pop progression: C - G - Am - F
  const chords = [
    [60, 64, 67, 72],
    [55, 59, 62, 67],
    [57, 60, 64, 69],
    [53, 57, 60, 65],
  ];
  const bassRoots = [36, 43, 45, 41];
  const bouncyLead = [72, 76, 79, 76, 81, 79, 76, 74];

  for (let bar = 0; bar < totalBeats / 4; bar++) {
    const b0 = bar * 4;
    const ch = chords[bar % 4];
    const root = bassRoots[bar % 4];
    const energyBar = bar >= 8;

    for (const m of ch) {
      notes.push({ beat: b0, durationBeats: 3.6, midi: m, voice: 'pad', velocity: 0.48 });
    }

    for (let s = 0; s < 8; s++) {
      notes.push({
        beat: b0 + s * 0.5,
        durationBeats: 0.38,
        midi: root + (s % 2 === 1 ? 12 : 0),
        voice: 'bass',
        velocity: energyBar ? 0.72 : 0.52,
      });
      notes.push({
        beat: b0 + s * 0.5,
        durationBeats: 0.35,
        midi: bouncyLead[s] + (bar % 2 === 1 ? 2 : 0),
        voice: s % 2 === 0 ? 'lead' : 'arp',
        velocity: energyBar ? 0.65 : 0.45,
      });
    }

    for (let beat = 0; beat < 4; beat++) {
      drums.push({ beat: b0 + beat, type: 'kick', velocity: 0.85 });
      drums.push({ beat: b0 + beat + 0.5, type: 'hat', velocity: 0.55 });
      if (beat === 1 || beat === 3) {
        drums.push({ beat: b0 + beat, type: 'snare', velocity: 0.76 });
      }
    }
    if (bar % 8 === 0) drums.push({ beat: b0, type: 'crash', velocity: 0.8 });
  }

  choreography.push(
    {
      beat: 0,
      durationBeats: 32,
      banks: { mini: 0.85, arches: 0.9, screen: 0.75 },
      palette: 'prism',
      projection: 'hakata',
      chaseMode: 'ltr',
      oarsmenMode: 'wave',
      bannerTitle: 'HAKATA SPLASH!',
      bannerSubtitle: 'Festival Colors & Laminar Leaps',
    },
    {
      beat: 32,
      durationBeats: 64,
      banks: { mini: 0.95, arches: 0.95, spinners: 0.85, crown: 0.8, oarsmen: 0.85, screen: 0.8 },
      chaseMode: 'alternate',
      oarsmenMode: 'helix',
      climax: true,
    },
    {
      beat: 96,
      durationBeats: 72,
      banks: { shooters: 0.95, mini: 1.0, oarsmen: 0.95, crown: 0.95, arches: 1.0, spinners: 0.95, screen: 0.95 },
      chaseMode: 'center-out',
      oarsmenMode: 'crisscross',
      climax: true,
      bannerTitle: 'RAINBOW FINALE',
      bannerSubtitle: 'Hakata Canal Splash',
    }
  );

  let cueId = 1;
  const push = (beat: number, bank: CueEvent['bank'], durationBeats: number, type: CueEvent['type']) => {
    cues.push({ id: cueId++, beat, bank, durationBeats, type });
  };

  for (let b = 8; b < 156; b += 4) {
    const step = (b / 4) % 7;
    if (b === 32 || b === 64 || b === 96 || b === 128 || b === 148) {
      push(b, 'climax', 2, 'climax');
    } else if (step === 0) {
      push(b, 'mini', 2, 'tap');
    } else if (step === 1) {
      push(b, 'arches', 3, 'hold');
    } else if (step === 2) {
      push(b, 'shooters', 1, 'tap');
    } else if (step === 3) {
      push(b, 'spinners', 3, 'hold');
    } else if (step === 4) {
      push(b, 'oarsmen', 3, 'hold');
    } else if (step === 5) {
      push(b, 'crown', 2, 'tap');
    } else {
      push(b, 'shooters', 1, 'tap');
    }
  }

  return {
    id: 'hakata-splash',
    title: 'HAKATA FESTIVAL SPLASH',
    subtitle: 'Upbeat Pop × Laminar Prism',
    jpTitle: '博多フェスティバル・スプラッシュ',
    bpm,
    totalBeats,
    timeSignature: 4,
    difficulty: 'Energetic',
    palette: 'prism',
    projection: 'hakata',
    description:
      'Playful high-tempo Fukuoka festival showcase bursting with jumping Laminar Arches, rapid alternating Mini-Shooter chases, and full-spectrum prism colors.',
    cues,
    choreography,
    notes,
    drums,
  };
}

function buildBlueDanubeShow(): ShowDefinition {
  const bpm = 108;
  const totalBeats = 132; // 44 waltz bars (~73s)
  const notes: SynthNote[] = [];
  const drums: DrumHit[] = [];
  const cues: CueEvent[] = [];
  const choreography: ChoreographyEvent[] = [];

  // Elegant D major / A7 3/4 Waltz
  const waltzBars = [
    { root: 38, chord: [62, 66, 69] }, // D
    { root: 38, chord: [62, 66, 69] }, // D
    { root: 45, chord: [61, 64, 69] }, // A
    { root: 45, chord: [61, 64, 69] }, // A
    { root: 43, chord: [62, 67, 71] }, // G
    { root: 38, chord: [62, 66, 69] }, // D
    { root: 45, chord: [61, 64, 67] }, // A7
    { root: 38, chord: [62, 66, 69] }, // D
  ];

  const waltzMelody = [62, 66, 69, 74, 74, 74, 69, 66, 62, 64, 67, 71, 74, 73, 71, 69];

  for (let bar = 0; bar < totalBeats / 3; bar++) {
    const b0 = bar * 3;
    const wb = waltzBars[bar % waltzBars.length];

    // Classic Oom-pah-pah 3/4 waltz pulse
    notes.push({ beat: b0, durationBeats: 0.9, midi: wb.root, voice: 'bass', velocity: 0.6 });
    for (const m of wb.chord) {
      notes.push({ beat: b0, durationBeats: 2.8, midi: m, voice: 'pad', velocity: 0.48 });
      notes.push({ beat: b0 + 1, durationBeats: 0.65, midi: m, voice: 'arp', velocity: 0.42 });
      notes.push({ beat: b0 + 2, durationBeats: 0.65, midi: m, voice: 'arp', velocity: 0.38 });
    }

    const melNote = waltzMelody[bar % waltzMelody.length];
    notes.push({
      beat: b0,
      durationBeats: 2.5,
      midi: melNote,
      voice: 'lead',
      velocity: bar >= 16 ? 0.65 : 0.48,
    });

    drums.push({ beat: b0, type: 'kick', velocity: 0.52 });
    drums.push({ beat: b0 + 1, type: 'hat', velocity: 0.35 });
    drums.push({ beat: b0 + 2, type: 'hat', velocity: 0.3 });
    if (bar === 16 || bar === 32) {
      drums.push({ beat: b0, type: 'crash', velocity: 0.65 });
    }
  }

  choreography.push(
    {
      beat: 0,
      durationBeats: 36,
      banks: { oarsmen: 0.72, screen: 0.85, arches: 0.65 },
      palette: 'hakata',
      projection: 'aurora',
      oarsmenMode: 'fan',
      chaseMode: 'center-out',
      bannerTitle: 'BLUE DANUBE SERENADE',
      bannerSubtitle: 'Graceful Waltz Along the Hakata Canal',
    },
    {
      beat: 36,
      durationBeats: 48,
      banks: { oarsmen: 0.9, crown: 0.85, arches: 0.85, spinners: 0.7, screen: 0.9 },
      oarsmenMode: 'wave',
      chaseMode: 'ltr',
    },
    {
      beat: 84,
      durationBeats: 48,
      banks: { shooters: 0.85, mini: 0.75, oarsmen: 0.95, crown: 0.95, arches: 0.9, spinners: 0.85, screen: 0.95 },
      oarsmenMode: 'fan',
      climax: true,
      bannerTitle: 'WALTZ CRESCENDO',
      bannerSubtitle: 'Golden & Aqua Harmony',
    }
  );

  let cueId = 1;
  const push = (beat: number, bank: CueEvent['bank'], durationBeats: number, type: CueEvent['type']) => {
    cues.push({ id: cueId++, beat, bank, durationBeats, type });
  };

  for (let b = 6; b < 123; b += 6) {
    const idx = (b / 6) % 6;
    if (b === 48 || b === 96 || b === 120) {
      push(b, 'climax', 2, 'climax');
    } else if (idx === 0) {
      push(b, 'oarsmen', 4.5, 'hold');
    } else if (idx === 1) {
      push(b, 'arches', 3, 'hold');
    } else if (idx === 2) {
      push(b, 'crown', 3, 'hold');
    } else if (idx === 3) {
      push(b, 'spinners', 4.5, 'hold');
    } else if (idx === 4) {
      push(b, 'shooters', 1.5, 'tap');
    } else {
      push(b, 'screen', 4.5, 'hold');
    }
  }

  return {
    id: 'blue-danube',
    title: 'BLUE DANUBE SERENADE',
    subtitle: 'Classical 3/4 Waltz × Graceful Oarsmen',
    jpTitle: '美しき青きドナウ',
    bpm,
    totalBeats,
    timeSignature: 3,
    difficulty: 'Standard',
    palette: 'hakata',
    projection: 'aurora',
    description:
      'Graceful waltz choreography inspired by Canal City’s classic daytime & twilight show—featuring fluid Oarsmen waves, blooming Crown Rings, and tranquil mist curtains.',
    cues,
    choreography,
    notes,
    drums,
  };
}

export const SHOWS: readonly ShowDefinition[] = [
  buildNeoGenesisShow(),
  buildValkyrieShow(),
  buildHakataSplashShow(),
  buildBlueDanubeShow(),
];

export function getShowById(id: string): ShowDefinition {
  return SHOWS.find((s) => s.id === id) ?? SHOWS[0];
}
