import { AudioEngine } from '../audio/AudioEngine';
import { FountainEngine } from '../fountain/FountainEngine';
import { CanalCityEnvironment } from '../scene/CanalCityEnvironment';
import {
  ArchMode,
  AudioEnergy,
  BANK_ORDER,
  BankId,
  ChaseMode,
  CircleMode,
  CueEvent,
  FanStyle,
  FormationId,
  GameMode,
  HitJudgment,
  JudgmentCallout,
  PaletteId,
  ProjectionTheme,
  PunchPattern,
  RecordedEvent,
  ShowDefinition,
  ShowResults,
  SwingMode,
  VenueId,
  WiggleMode,
  getVenueById,
} from '../types/fountain';
import { getShowById, SHOWS } from './shows';

export interface ActiveCueState extends CueEvent {
  resolved: boolean;
  holding: boolean;
  holdAwardedBeats: number;
}

export interface DirectorHUDState {
  mode: GameMode;
  show: ShowDefinition;
  playing: boolean;
  currentBeat: number;
  beatPhase: number;
  score: number;
  combo: number;
  maxCombo: number;
  hype: number;
  accuracy: number;
  latchedBanks: boolean[];
  heldBanks: boolean[];
  triggerLatchMode: boolean;
  isRecording: boolean;
  isReplaying: boolean;
  hasRecording: boolean;
  autoDanceEnabled: boolean;
}

export class ShowDirector {
  private readonly audio: AudioEngine;
  private readonly fountain: FountainEngine;
  private readonly env: CanalCityEnvironment;
  private readonly onShowComplete: (results: ShowResults) => void;

  private mode: GameMode = 'sandbox';
  private show: ShowDefinition = SHOWS[0];
  private isShowRunning = false;
  private idleMode = true;
  private autoDanceEnabled = true;
  private projectionLockedOff = false;
  private lastEnabledProjection: ProjectionTheme = 'hakata';

  // Rhythm state
  private cues: ActiveCueState[] = [];
  private callouts: JudgmentCallout[] = [];
  private calloutId = 1;
  private score = 0;
  private combo = 0;
  private maxCombo = 0;
  private hype = 0.35;
  private peakHype = 0.35;
  private perfectCount = 0;
  private greatCount = 0;
  private goodCount = 0;
  private missCount = 0;
  private lastChoreoIdx = -1;
  private lastShowcaseBeat = -1;
  private prevShowBeat = 0;

  // Manual & Director sustain bank state (10 banks)
  private triggerLatchMode = false;
  private heldBanks: boolean[] = new Array(BANK_ORDER.length).fill(false);
  private latchedBanks: boolean[] = new Array(BANK_ORDER.length).fill(false);
  private manualLevels: number[] = new Array(BANK_ORDER.length).fill(1.0);
  private directorSustainTimers: number[] = new Array(BANK_ORDER.length).fill(0);

  // Sandbox Recorder
  private isRecording = false;
  private recordStartTime = 0;
  private recordedEvents: RecordedEvent[] = [];
  private isReplaying = false;
  private replayStartTime = 0;
  private replayCursor = 0;

  constructor(
    audio: AudioEngine,
    fountain: FountainEngine,
    env: CanalCityEnvironment,
    onShowComplete: (results: ShowResults) => void
  ) {
    this.audio = audio;
    this.fountain = fountain;
    this.env = env;
    this.onShowComplete = onShowComplete;

    this.applyIdleAquaTree();
  }

  setVenue(venue: VenueId): void {
    const spec = getVenueById(venue);
    this.audio.stopShow();
    this.stopRecording();
    this.stopReplay();
    this.isShowRunning = false;
    this.heldBanks.fill(false);
    this.latchedBanks.fill(false);
    this.callouts = [];
    this.mode = 'sandbox';

    this.env.setVenue(venue);
    this.fountain.setVenue(venue);
    this.show = getShowById(spec.defaultShowId);
    this.env.setTimeOfDay(spec.defaultTimeOfDay, true);
    this.applyIdleAquaTree();
  }

  getVenue(): VenueId {
    return this.env.getVenue();
  }

  private applyIdleAquaTree(): void {
    const spec = getVenueById(this.env.getVenue());
    this.idleMode = true;
    this.fountain.setPalette(spec.defaultPalette);
    if (!spec.hasPanorama) {
      this.env.panorama.setTheme('off');
    } else if (!this.projectionLockedOff) {
      this.env.panorama.setTheme('hakata');
      this.env.panorama.setBanner(spec.name.toUpperCase(), spec.subtitle, 2.5);
    }
    this.fountain.applyFormation('aquatree');
  }

  getMode(): GameMode {
    return this.mode;
  }

  getShow(): ShowDefinition {
    return this.show;
  }

  isRunning(): boolean {
    return this.isShowRunning;
  }

  setAutoDanceEnabled(enabled: boolean): void {
    this.autoDanceEnabled = enabled;
  }

  isAutoDanceEnabled(): boolean {
    return this.autoDanceEnabled;
  }

  setTriggerLatchMode(latch: boolean): void {
    this.triggerLatchMode = latch;
    if (!latch) {
      this.latchedBanks.fill(false);
      this.syncManualBankPressures();
    }
  }

  getTriggerLatchMode(): boolean {
    return this.triggerLatchMode;
  }

  selectShow(showId: string, autoStart = false): void {
    this.show = getShowById(showId);
    this.fountain.setPalette(this.show.palette);
    if (this.show.projection !== 'off') {
      this.lastEnabledProjection = this.show.projection;
    }
    if (!this.projectionLockedOff) {
      this.env.panorama.setTheme(this.show.projection);
    }
    if (autoStart) {
      this.startMode(this.mode === 'sandbox' ? 'director' : this.mode, showId);
    }
  }

  startMode(mode: GameMode, showId?: string): void {
    this.audio.ensureStarted();
    this.idleMode = false;
    this.mode = mode;
    if (showId) {
      this.show = getShowById(showId);
    }
    if (this.show.venue !== this.env.getVenue()) {
      this.env.setVenue(this.show.venue);
      this.fountain.setVenue(this.show.venue);
    }

    this.stopRecording();
    this.stopReplay();
    this.heldBanks.fill(false);
    this.latchedBanks.fill(false);
    this.callouts = [];

    if (mode === 'sandbox') {
      this.audio.stopShow();
      this.isShowRunning = false;
      this.fountain.applyFormation('stop');
      this.fountain.setChaseMode('wave');
      const spec = getVenueById(this.env.getVenue());
      if (spec.hasPanorama) {
        this.env.panorama.setBanner('LIVE CONSOLE', `${spec.name} Ready`, 2.4);
      }
      return;
    }

    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.hype = mode === 'showcase' ? 0.65 : 0.4;
    this.peakHype = this.hype;
    this.perfectCount = 0;
    this.greatCount = 0;
    this.goodCount = 0;
    this.missCount = 0;
    this.lastChoreoIdx = -1;
    this.lastShowcaseBeat = -1;
    this.prevShowBeat = 0;
    this.heldBanks.fill(false);
    this.directorSustainTimers.fill(0);

    this.cues = this.show.cues.map((c) => ({
      ...c,
      resolved: false,
      holding: false,
      holdAwardedBeats: 0,
    }));

    this.fountain.applyFormation('stop');
    this.fountain.setPalette(this.show.palette);
    if (this.show.projection !== 'off') {
      this.lastEnabledProjection = this.show.projection;
    }
    if (!this.projectionLockedOff) {
      this.env.panorama.setTheme(this.show.projection);
    }
    if (getVenueById(this.env.getVenue()).hasPanorama) {
      this.env.panorama.setBanner(this.show.title, this.show.subtitle, 3.0);
    }

    this.audio.startShow(this.show, 0);
    this.isShowRunning = true;
  }

  triggerBankDown(bank: BankId): void {
    this.audio.ensureStarted();
    this.idleMode = false;
    const idx = BANK_ORDER.indexOf(bank);
    if (idx < 0) return;

    if (this.mode === 'sandbox') {
      if (this.triggerLatchMode) {
        this.latchedBanks[idx] = !this.latchedBanks[idx];
        const active = this.latchedBanks[idx];
        if (active) this.playBankSfx(bank);
        this.recordEvent({ kind: 'bank', bank, value: active ? this.manualLevels[idx] : 0 });
      } else {
        if (!this.heldBanks[idx]) {
          this.heldBanks[idx] = true;
          this.playBankSfx(bank);
          this.recordEvent({ kind: 'bank', bank, value: this.manualLevels[idx] });
        }
      }
      this.syncManualBankPressures();
      return;
    }

    if (this.mode === 'showcase') {
      this.heldBanks[idx] = true;
      if (bank === 'punch') this.fountain.setBankTarget('punch', 0);
      this.playBankSfx(bank);
      this.fountain.setBankTarget(bank, 1.0);
      return;
    }

    // Director mode: evaluate cue hit FIRST so its movement style overrides are active before jet fires
    const canRetrigger = bank === 'punch' || !this.heldBanks[idx];
    if (canRetrigger) {
      this.heldBanks[idx] = true;
      const hitCue = this.evaluateCueHit(bank, idx);
      const secPerBeat = 60 / this.show.bpm;
      const defaultTapSec =
        bank === 'arch'
          ? 2.6
          : bank === 'screen'
            ? 2.4
            : bank === 'circle'
              ? 2.2
              : bank === 'swing' ||
                  bank === 'fan' ||
                  bank === 'geyser' ||
                  bank === 'matrix' ||
                  bank === 'wiggle'
                ? 2.1
                : bank === 'ring'
                  ? 1.8
                  : 0.42;
      const cueSustainSec = hitCue
        ? Math.max(defaultTapSec, Math.min(3.8, hitCue.durationBeats * secPerBeat))
        : defaultTapSec;
      this.directorSustainTimers[idx] = Math.max(this.directorSustainTimers[idx], cueSustainSec);

      if (bank === 'punch') {
        this.fountain.setBankTarget('punch', 0);
      }
      this.playBankSfx(bank);
      this.fountain.setBankTarget(bank, 1.0);
    }
  }

  triggerBankUp(bank: BankId): void {
    const idx = BANK_ORDER.indexOf(bank);
    if (idx < 0) return;
    this.heldBanks[idx] = false;

    if (this.mode === 'sandbox') {
      if (!this.triggerLatchMode) {
        this.recordEvent({ kind: 'bank', bank, value: 0 });
        this.syncManualBankPressures();
      }
      return;
    }

    if (this.mode === 'director') {
      for (const cue of this.cues) {
        if (cue.holding && cue.bank === bank) {
          cue.holding = false;
        }
      }
      if (this.directorSustainTimers[idx] <= 0) {
        this.fountain.setBankTarget(bank, 0);
      }
    } else if (this.mode === 'showcase') {
      this.fountain.setBankTarget(bank, 0);
    }
  }

  triggerWaterPoint(worldX: number, worldZ: number, playSfx = true): BankId | null {
    this.audio.ensureStarted();
    this.idleMode = false;
    const bank = this.fountain.pulseNearestNozzles(worldX, worldZ);
    if (!bank) {
      if (playSfx) this.audio.playMatrixSnap();
      return null;
    }

    const idx = BANK_ORDER.indexOf(bank);
    if (idx < 0) return null;

    if (this.mode === 'director') {
      const hitCue = this.evaluateCueHit(bank, idx);
      const secPerBeat = 60 / this.show.bpm;
      const defaultTapSec =
        bank === 'arch'
          ? 2.6
          : bank === 'screen'
            ? 2.4
            : bank === 'circle'
              ? 2.2
              : bank === 'swing' ||
                  bank === 'fan' ||
                  bank === 'geyser' ||
                  bank === 'matrix' ||
                  bank === 'wiggle'
                ? 2.1
                : bank === 'ring'
                  ? 1.8
                  : 0.42;
      const cueSustainSec = hitCue
        ? Math.max(defaultTapSec, Math.min(3.5, hitCue.durationBeats * secPerBeat))
        : defaultTapSec;
      this.directorSustainTimers[idx] = Math.max(this.directorSustainTimers[idx], cueSustainSec);
      if (bank === 'punch') {
        this.fountain.setBankTarget('punch', 0);
      }
      if (playSfx) this.playBankSfx(bank);
      this.fountain.setBankTarget(bank, 1.0);
    } else {
      if (bank === 'punch') {
        this.fountain.setBankTarget('punch', 0);
      }
      if (playSfx) this.playBankSfx(bank);
      this.fountain.setBankTarget(bank, 1.0);
      this.directorSustainTimers[idx] = Math.max(this.directorSustainTimers[idx], 0.9);
    }
    return bank;
  }

  triggerClimax(): void {
    this.audio.ensureStarted();
    this.idleMode = false;

    if (this.mode === 'sandbox') {
      this.recordEvent({ kind: 'climax' });
    } else if (this.mode === 'director' && this.isShowRunning) {
      this.evaluateCueHit('climax', BANK_ORDER.length);
    }

    this.fountain.triggerClimaxSurge();
    this.audio.playPunchCannon(1.3, 8);
    this.audio.playArchRoar(1.1);
  }

  setBankLevel(bank: BankId, level: number): void {
    const idx = BANK_ORDER.indexOf(bank);
    if (idx < 0) return;
    this.manualLevels[idx] = Math.max(0, Math.min(1, level));
    if (this.mode === 'sandbox') {
      this.syncManualBankPressures();
    }
  }

  applyFormation(formation: FormationId): void {
    this.audio.ensureStarted();
    this.idleMode = false;
    if (formation === 'stop') {
      this.heldBanks.fill(false);
      this.latchedBanks.fill(false);
    } else if (this.mode === 'sandbox' && this.triggerLatchMode) {
      const map: Record<Exclude<FormationId, 'stop'>, boolean[]> = {
        finale: [true, true, true, true, true, true, true, true, true, true],
        'fan-punch': [true, true, true, false, true, false, true, false, true, true],
        'side-arch': [false, true, true, false, true, true, true, true, true, true],
        'whip-cross': [false, true, true, true, true, true, false, true, true, true],
        aquatree: [false, true, true, false, true, true, true, false, false, true],
      };
      this.latchedBanks = [...map[formation]];
    }
    this.fountain.applyFormation(formation);
    if (formation === 'finale') {
      this.audio.playPunchCannon(1.25, 8);
      this.audio.playArchRoar(1.15);
      this.audio.playCrowdCheer(0.85);
    } else if (formation === 'side-arch') {
      this.audio.playArchRoar(1.2);
      this.audio.playFanWhoosh();
    } else if (formation === 'fan-punch') {
      this.audio.playPunchCannon(1.1, 6);
      this.audio.playFanWhoosh();
    } else if (formation !== 'stop') {
      this.audio.playMatrixSnap();
    }
    if (this.mode === 'sandbox') {
      this.recordEvent({ kind: 'formation', strValue: formation });
    }
  }

  setPalette(paletteId: PaletteId): void {
    this.fountain.setPalette(paletteId);
    if (this.mode === 'sandbox') {
      this.recordEvent({ kind: 'palette', strValue: paletteId });
    }
  }

  setFanStyle(style: FanStyle): void {
    this.fountain.setFanStyle(style);
    if (this.mode === 'sandbox') {
      this.recordEvent({ kind: 'fanStyle', strValue: style });
    }
  }

  setPunchPattern(pattern: PunchPattern): void {
    this.fountain.setPunchPattern(pattern);
    if (this.mode === 'sandbox') {
      this.recordEvent({ kind: 'punchPattern', strValue: pattern });
    }
  }

  setSwingMode(mode: SwingMode): void {
    this.fountain.setSwingMode(mode);
    if (this.mode === 'sandbox') {
      this.recordEvent({ kind: 'swingMode', strValue: mode });
    }
  }

  setArchMode(mode: ArchMode): void {
    this.fountain.setArchMode(mode);
    if (this.mode === 'sandbox') {
      this.recordEvent({ kind: 'archMode', strValue: mode });
    }
  }

  setWiggleMode(mode: WiggleMode): void {
    this.fountain.setWiggleMode(mode);
    if (this.mode === 'sandbox') {
      this.recordEvent({ kind: 'wiggleMode', strValue: mode });
    }
  }

  setCircleMode(mode: CircleMode): void {
    this.fountain.setCircleMode(mode);
    if (this.mode === 'sandbox') {
      this.recordEvent({ kind: 'circleMode', strValue: mode });
    }
  }

  setChaseMode(mode: ChaseMode): void {
    this.fountain.setChaseMode(mode);
    if (this.mode === 'sandbox') {
      this.recordEvent({ kind: 'chaseMode', strValue: mode });
    }
  }

  setManualAim(aim: number): void {
    this.fountain.setManualAim(aim);
    if (this.mode === 'sandbox') {
      this.recordEvent({ kind: 'aim', value: aim });
    }
  }

  setProjectionTheme(theme: ProjectionTheme): void {
    if (theme === 'off') {
      this.projectionLockedOff = true;
    } else {
      this.projectionLockedOff = false;
      this.lastEnabledProjection = theme;
    }
    this.env.panorama.setTheme(theme);
  }

  toggleProjectionScreen(): ProjectionTheme {
    if (this.env.panorama.getTheme() === 'off') {
      const target =
        this.show.projection !== 'off' ? this.show.projection : this.lastEnabledProjection;
      this.setProjectionTheme(target);
      return target;
    }
    this.setProjectionTheme('off');
    return 'off';
  }

  // Sandbox Sequence Recorder & Playback
  toggleRecording(): boolean {
    if (this.isRecording) {
      this.stopRecording();
      return false;
    }
    this.stopReplay();
    this.recordedEvents = [];
    this.isRecording = true;
    this.recordStartTime = performance.now() / 1000;
    return true;
  }

  stopRecording(): void {
    this.isRecording = false;
  }

  playRecording(): boolean {
    if (this.recordedEvents.length === 0) return false;
    this.stopRecording();
    this.isReplaying = true;
    this.replayStartTime = performance.now() / 1000;
    this.replayCursor = 0;
    return true;
  }

  stopReplay(): void {
    this.isReplaying = false;
  }

  hasRecording(): boolean {
    return this.recordedEvents.length > 0;
  }

  private recordEvent(evt: Omit<RecordedEvent, 'timeOffset'>): void {
    if (!this.isRecording) return;
    this.recordedEvents.push({
      ...evt,
      timeOffset: performance.now() / 1000 - this.recordStartTime,
    });
  }

  private syncManualBankPressures(): void {
    for (let i = 0; i < BANK_ORDER.length; i++) {
      const active = this.triggerLatchMode ? this.latchedBanks[i] : this.heldBanks[i];
      this.fountain.setBankTarget(BANK_ORDER[i], active ? this.manualLevels[i] : 0);
    }
  }

  private playBankSfx(bank: BankId): void {
    if (bank === 'punch') this.audio.playPunchCannon(1.05, 4);
    else if (bank === 'fan' || bank === 'wiggle') this.audio.playFanWhoosh();
    else if (bank === 'arch') this.audio.playArchRoar(1.0);
    else if (bank === 'matrix' || bank === 'swing' || bank === 'circle') this.audio.playMatrixSnap();
  }

  private applyCueStyleOverrides(cue: ActiveCueState): void {
    if (cue.fanStyle) this.fountain.setFanStyle(cue.fanStyle);
    if (cue.punchPattern) this.fountain.setPunchPattern(cue.punchPattern);
    if (cue.swingMode) this.fountain.setSwingMode(cue.swingMode);
    if (cue.archMode) this.fountain.setArchMode(cue.archMode);
    if (cue.wiggleMode) this.fountain.setWiggleMode(cue.wiggleMode);
    if (cue.circleMode) this.fountain.setCircleMode(cue.circleMode);
    if (cue.chaseMode) this.fountain.setChaseMode(cue.chaseMode);
  }

  private evaluateCueHit(target: BankId | 'climax', laneIndex: number): ActiveCueState | null {
    if (!this.isShowRunning) return null;
    const currentBeat = this.audio.getCurrentBeat();
    const secPerBeat = 60 / this.show.bpm;

    let bestCue: ActiveCueState | null = null;
    let bestAbsDiffSec = Infinity;

    for (const cue of this.cues) {
      if (cue.resolved || cue.bank !== target) continue;
      const diffSec = Math.abs((cue.beat - currentBeat) * secPerBeat);
      if (diffSec <= 0.36 && diffSec < bestAbsDiffSec) {
        bestAbsDiffSec = diffSec;
        bestCue = cue;
      }
    }

    if (!bestCue) return null;

    bestCue.resolved = true;
    if (bestCue.type === 'hold') {
      bestCue.holding = true;
    }
    this.applyCueStyleOverrides(bestCue);

    let judgment: HitJudgment = 'good';
    let basePts = 100;
    if (bestAbsDiffSec <= 0.125) {
      judgment = 'perfect';
      basePts = 300;
      this.perfectCount++;
      this.hype = Math.min(1, this.hype + 0.06);
      const pal = this.fountain.getPalette();
      const normX = laneIndex === 8 ? 0.5 : (laneIndex + 0.5) / 8;
      this.env.panorama.triggerBurst(normX, pal.colors[laneIndex % 3], target === 'climax' ? 1.4 : 0.9);
    } else if (bestAbsDiffSec <= 0.23) {
      judgment = 'great';
      basePts = 180;
      this.greatCount++;
      this.hype = Math.min(1, this.hype + 0.035);
    } else {
      this.goodCount++;
      this.hype = Math.min(1, this.hype + 0.015);
    }

    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.peakHype = Math.max(this.peakHype, this.hype);
    const mult = 1 + Math.min(3, Math.floor(this.combo / 5) * 0.5);
    this.score += Math.round(basePts * mult);

    this.audio.playHitFeedback(judgment);
    if (this.combo > 0 && this.combo % 10 === 0) {
      this.audio.playCrowdCheer(0.65);
    }

    const label = judgment === 'perfect' ? 'PERFECT!' : judgment === 'great' ? 'GREAT!' : 'GOOD';
    this.pushCallout(judgment, label, laneIndex);
    return bestCue;
  }

  private pushCallout(judgment: HitJudgment, text: string, laneIndex: number): void {
    this.callouts.push({
      id: this.calloutId++,
      judgment,
      text,
      laneIndex,
      timestamp: performance.now(),
    });
    if (this.callouts.length > 14) {
      this.callouts.shift();
    }
  }

  update(dt: number, elapsedTime: number, energy: AudioEnergy): void {
    // Handle recorded playback OR Custom Audio File FFT Auto-Dance in Sandbox
    if (this.mode === 'sandbox') {
      if (this.isReplaying) {
        const t = performance.now() / 1000 - this.replayStartTime;
        while (
          this.replayCursor < this.recordedEvents.length &&
          this.recordedEvents[this.replayCursor].timeOffset <= t
        ) {
          const evt = this.recordedEvents[this.replayCursor++];
          if (evt.kind === 'bank' && evt.bank) {
            this.fountain.setBankTarget(evt.bank, evt.value ?? 0);
            if ((evt.value ?? 0) > 0.3) this.playBankSfx(evt.bank);
          } else if (evt.kind === 'climax') {
            this.fountain.triggerClimaxSurge();
            this.audio.playPunchCannon(1.2, 8);
          } else if (evt.kind === 'formation' && evt.strValue) {
            this.fountain.applyFormation(evt.strValue as FormationId);
          } else if (evt.kind === 'palette' && evt.strValue) {
            this.fountain.setPalette(evt.strValue as PaletteId);
          } else if (evt.kind === 'fanStyle' && evt.strValue) {
            this.fountain.setFanStyle(evt.strValue as FanStyle);
          } else if (evt.kind === 'punchPattern' && evt.strValue) {
            this.fountain.setPunchPattern(evt.strValue as PunchPattern);
          } else if (evt.kind === 'swingMode' && evt.strValue) {
            this.fountain.setSwingMode(evt.strValue as SwingMode);
          } else if (evt.kind === 'archMode' && evt.strValue) {
            this.fountain.setArchMode(evt.strValue as ArchMode);
          } else if (evt.kind === 'wiggleMode' && evt.strValue) {
            this.fountain.setWiggleMode(evt.strValue as WiggleMode);
          } else if (evt.kind === 'circleMode' && evt.strValue) {
            this.fountain.setCircleMode(evt.strValue as CircleMode);
          } else if (evt.kind === 'chaseMode' && evt.strValue) {
            this.fountain.setChaseMode(evt.strValue as ChaseMode);
          } else if (evt.kind === 'aim' && evt.value !== undefined) {
            this.fountain.setManualAim(evt.value);
          }
        }
        if (this.replayCursor >= this.recordedEvents.length) {
          this.isReplaying = false;
        }
      } else if (this.autoDanceEnabled && this.audio.getAudioFileStatus().playing) {
        // Real-time FFT Auto-Dance for uploaded MP3/WAV tracks
        if (energy.bassOnset && !this.heldBanks[0]) {
          this.fountain.firePunch(this.fountain.getPunchPattern(), Math.min(1.2, 0.75 + energy.bass * 0.5));
          this.audio.playPunchCannon(0.85, 4);
        }
        if (!this.heldBanks[1]) this.fountain.setBankTarget('fan', Math.min(1, 0.25 + energy.mid * 0.95));
        if (!this.heldBanks[2]) this.fountain.setBankTarget('matrix', Math.min(1, 0.2 + energy.high * 1.1));
        if (!this.heldBanks[3]) this.fountain.setBankTarget('swing', Math.min(1, 0.3 + energy.mid * 0.85));
        if (!this.heldBanks[4]) this.fountain.setBankTarget('ring', Math.min(1, energy.overall * 1.1));
        if (!this.heldBanks[5]) this.fountain.setBankTarget('geyser', Math.min(1, energy.bass * 0.95));
        if (!this.heldBanks[6]) this.fountain.setBankTarget('screen', Math.min(1, 0.4 + energy.overall * 0.6));
        if (!this.heldBanks[7]) {
          this.fountain.setBankTarget('arch', energy.overall > 0.42 ? Math.min(1, energy.overall * 1.15) : 0);
        }
        if (!this.heldBanks[8]) {
          this.fountain.setBankTarget('wiggle', Math.min(1, 0.22 + energy.mid * 0.92));
        }
        if (!this.heldBanks[9]) {
          this.fountain.setBankTarget('circle', Math.min(1, 0.28 + energy.overall * 1.0));
        }
      }
    }

    // Gentle breathing variation during idle Aqua Tree welcome scene
    if (this.idleMode) {
      const breathe = 0.68 + Math.sin(elapsedTime * 0.9) * 0.16;
      this.fountain.setBankTarget('fan', 0.62);
      this.fountain.setBankTarget('matrix', breathe * 0.75);
      this.fountain.setBankTarget('ring', breathe);
      this.fountain.setBankTarget('geyser', 0.65);
      this.fountain.setBankTarget('screen', 0.68);
      this.fountain.setBankTarget('circle', breathe * 0.85);
    }

    for (let i = 0; i < BANK_ORDER.length; i++) {
      if (this.directorSustainTimers[i] > 0) {
        this.directorSustainTimers[i] = Math.max(0, this.directorSustainTimers[i] - dt);
        if (this.directorSustainTimers[i] <= 0 && !this.heldBanks[i]) {
          if (this.mode === 'director') {
            this.fountain.setBankTarget(BANK_ORDER[i], 0);
          } else if (this.mode === 'sandbox') {
            this.syncManualBankPressures();
          }
        }
      }
    }

    if (this.isShowRunning) {
      const currentBeat = this.audio.getCurrentBeat();
      const secPerBeat = 60 / this.show.bpm;
      const clockPaused = this.audio.isExternalClockPaused();

      if (currentBeat < this.prevShowBeat - 0.75) {
        this.lastChoreoIdx = -1;
        this.lastShowcaseBeat = -1;
        for (const cue of this.cues) {
          if (cue.beat >= currentBeat - 0.5) {
            cue.resolved = false;
            cue.holding = false;
            cue.holdAwardedBeats = 0;
          }
        }
      }
      this.prevShowBeat = currentBeat;

      for (let i = 0; i < this.show.choreography.length; i++) {
        const ch = this.show.choreography[i];
        if (currentBeat >= ch.beat && currentBeat < ch.beat + ch.durationBeats) {
          if (this.lastChoreoIdx !== i) {
            this.lastChoreoIdx = i;
            if (ch.palette) this.fountain.setPalette(ch.palette);
            if (ch.projection) {
              if (ch.projection !== 'off') {
                this.lastEnabledProjection = ch.projection;
              }
              if (!this.projectionLockedOff) {
                this.env.panorama.setTheme(ch.projection);
              }
            }
            if (ch.fanStyle) this.fountain.setFanStyle(ch.fanStyle);
            if (ch.punchPattern) this.fountain.setPunchPattern(ch.punchPattern);
            if (ch.swingMode) this.fountain.setSwingMode(ch.swingMode);
            if (ch.archMode) this.fountain.setArchMode(ch.archMode);
            if (ch.wiggleMode) this.fountain.setWiggleMode(ch.wiggleMode);
            if (ch.circleMode) this.fountain.setCircleMode(ch.circleMode);
            if (ch.chaseMode) this.fountain.setChaseMode(ch.chaseMode);
            if (ch.strobe !== undefined) this.fountain.setStrobe(ch.strobe);
            if (ch.bannerTitle && getVenueById(this.env.getVenue()).hasPanorama) {
              this.env.panorama.setBanner(ch.bannerTitle, ch.bannerSubtitle ?? '', 2.8);
            }
            if (this.mode === 'showcase' && ch.climax) {
              this.fountain.triggerClimaxSurge();
              this.audio.playPunchCannon(1.15, 6);
              if (ch.banks.arch && ch.banks.arch > 0.5) {
                this.audio.playArchRoar(1.0);
              }
            }
          }

          if (this.mode === 'showcase') {
            for (const bId of BANK_ORDER) {
              const idx = BANK_ORDER.indexOf(bId);
              if (!this.heldBanks[idx] && bId !== 'punch') {
                this.fountain.setBankTarget(bId, ch.banks[bId] ?? 0);
              }
            }
            const wholeBeat = Math.floor(currentBeat);
            if (wholeBeat !== this.lastShowcaseBeat) {
              this.lastShowcaseBeat = wholeBeat;
              const beatInBar = wholeBeat % this.show.timeSignature;
              const punchTriggers = ch.punchOnBeats ?? [0];
              if (ch.banks.punch && ch.banks.punch > 0.5 && punchTriggers.includes(beatInBar)) {
                this.fountain.firePunch(ch.punchPattern ?? 'alternate', ch.banks.punch);
                this.audio.playPunchCannon(0.95, 4);
                this.env.panorama.triggerBurst(
                  0.2 + ((wholeBeat % 16) / 16) * 0.6,
                  this.fountain.getPalette().colors[wholeBeat % 3],
                  0.9
                );
              }
            }
          }
          break;
        }
      }

      if (this.mode === 'director') {
        if (!clockPaused) {
          for (const cue of this.cues) {
            if (cue.holding) {
              const elapsedHold = Math.min(cue.durationBeats, currentBeat - cue.beat);
              if (elapsedHold > cue.holdAwardedBeats + 0.25) {
                cue.holdAwardedBeats = elapsedHold;
                this.score += 25;
                this.hype = Math.min(1, this.hype + 0.008);
              }
              if (currentBeat >= cue.beat + cue.durationBeats) {
                cue.holding = false;
              }
            }

            if (!cue.resolved) {
              const pastSec = (currentBeat - cue.beat) * secPerBeat;
              if (pastSec > 0.38) {
                cue.resolved = true;
                this.missCount++;
                this.combo = 0;
                this.hype = Math.max(0.1, this.hype - 0.05);
                const lane = cue.bank === 'climax' ? BANK_ORDER.length : BANK_ORDER.indexOf(cue.bank);
                this.pushCallout('miss', 'MISS', lane);
                this.audio.playHitFeedback('miss');
              }
            }
          }
        }
      } else if (this.mode === 'showcase') {
        this.hype = Math.min(0.95, this.hype + dt * 0.02);
      }

      if (currentBeat >= this.show.totalBeats + 2) {
        this.finishShow();
      }
    }

    const nowMs = performance.now();
    this.callouts = this.callouts.filter((c) => nowMs - c.timestamp < 850);
  }

  private finishShow(): void {
    const wasDirector = this.mode === 'director';
    this.isShowRunning = false;
    this.audio.stopShow();
    this.audio.playCrowdCheer(1.0);
    this.fountain.applyFormation('aquatree');
    const venueSpec = getVenueById(this.env.getVenue());
    if (venueSpec.hasPanorama) {
      this.env.panorama.setBanner('SHOW COMPLETE', `Thank You for Visiting ${venueSpec.name}`, 4.0);
    }

    if (!wasDirector) return;

    const total = this.perfectCount + this.greatCount + this.goodCount + this.missCount;
    const weighted =
      this.perfectCount * 1.0 + this.greatCount * 0.78 + this.goodCount * 0.5;
    const accuracy = total > 0 ? Math.round((weighted / total) * 100) : 100;

    let rank: 'S' | 'A' | 'B' | 'C' = 'C';
    if (accuracy >= 88) rank = 'S';
    else if (accuracy >= 74) rank = 'A';
    else if (accuracy >= 55) rank = 'B';

    this.onShowComplete({
      showId: this.show.id,
      showTitle: this.show.title,
      score: this.score,
      maxCombo: this.maxCombo,
      accuracy,
      peakHype: Math.round(this.peakHype * 100),
      rank,
      perfectCount: this.perfectCount,
      greatCount: this.greatCount,
      goodCount: this.goodCount,
      missCount: this.missCount,
    });
  }

  getActiveCues(): readonly ActiveCueState[] {
    return this.cues;
  }

  getCallouts(): readonly JudgmentCallout[] {
    return this.callouts;
  }

  getHUDState(): DirectorHUDState {
    const currentBeat = this.isShowRunning ? this.audio.getCurrentBeat() : 0;
    const beatPhase = this.isShowRunning
      ? ((currentBeat % 1) + 1) % 1
      : ((performance.now() / 1000) * 1.8) % 1;

    const total = this.perfectCount + this.greatCount + this.goodCount + this.missCount;
    const weighted =
      this.perfectCount * 1.0 + this.greatCount * 0.78 + this.goodCount * 0.5;
    const accuracy = total > 0 ? Math.round((weighted / total) * 100) : 100;

    return {
      mode: this.mode,
      show: this.show,
      playing: this.isShowRunning,
      currentBeat,
      beatPhase,
      score: this.score,
      combo: this.combo,
      maxCombo: this.maxCombo,
      hype: this.hype,
      accuracy,
      latchedBanks: [...this.latchedBanks],
      heldBanks: [...this.heldBanks],
      triggerLatchMode: this.triggerLatchMode,
      isRecording: this.isRecording,
      isReplaying: this.isReplaying,
      hasRecording: this.recordedEvents.length > 0,
      autoDanceEnabled: this.autoDanceEnabled,
    };
  }
}
