import { AudioEngine } from '../audio/AudioEngine';
import { FountainEngine } from '../fountain/FountainEngine';
import { CanalCityEnvironment } from '../scene/CanalCityEnvironment';
import {
  BANK_ORDER,
  BankId,
  ChaseMode,
  CueEvent,
  FormationId,
  GameMode,
  HitJudgment,
  JudgmentCallout,
  OarsmenMode,
  PaletteId,
  ProjectionTheme,
  RecordedEvent,
  ShowDefinition,
  ShowResults,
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

  // Manual bank state
  private triggerLatchMode = false;
  private heldBanks: boolean[] = new Array(7).fill(false);
  private latchedBanks: boolean[] = new Array(7).fill(false);
  private manualLevels: number[] = new Array(7).fill(1.0);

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

    // Start gently in tranquil Aqua Tree idle illumination
    this.applyIdleAquaTree();
  }

  private applyIdleAquaTree(): void {
    this.idleMode = true;
    this.fountain.setPalette('hakata');
    this.env.panorama.setTheme('hakata');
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
    this.env.panorama.setTheme(this.show.projection);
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

    this.stopRecording();
    this.stopReplay();
    this.heldBanks.fill(false);
    this.latchedBanks.fill(false);
    this.callouts = [];

    if (mode === 'sandbox') {
      this.audio.stopShow();
      this.isShowRunning = false;
      this.fountain.applyFormation('stop');
      this.env.panorama.setBanner('LIVE CONSOLE', '81 Nozzles Ready — Conduct Your Own Show', 2.4);
      return;
    }

    // Initialize Director or Showcase run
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

    this.cues = this.show.cues.map((c) => ({
      ...c,
      resolved: false,
      holding: false,
      holdAwardedBeats: 0,
    }));

    this.fountain.applyFormation('stop');
    this.fountain.setPalette(this.show.palette);
    this.env.panorama.setTheme(this.show.projection);
    this.env.panorama.setBanner(this.show.title, this.show.subtitle, 3.0);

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
      // Allow interactive overlay firing even while watching showcase
      this.heldBanks[idx] = true;
      this.playBankSfx(bank);
      this.fountain.setBankTarget(bank, 1.0);
      return;
    }

    // Director mode
    if (!this.heldBanks[idx]) {
      this.heldBanks[idx] = true;
      this.playBankSfx(bank);
      this.fountain.setBankTarget(bank, 1.0);
      this.evaluateCueHit(bank, idx);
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
      this.fountain.setBankTarget(bank, 0);
    } else if (this.mode === 'showcase') {
      this.fountain.setBankTarget(bank, 0);
    }
  }

  triggerClimax(): void {
    this.audio.ensureStarted();
    this.idleMode = false;
    this.fountain.triggerClimaxSurge();
    this.audio.playShooterBoom(1.25);

    if (this.mode === 'sandbox') {
      this.recordEvent({ kind: 'climax' });
    } else if (this.mode === 'director' && this.isShowRunning) {
      this.evaluateCueHit('climax', 7);
    }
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
      // Sync latch pills visually with formation defaults
      const map: Record<Exclude<FormationId, 'stop'>, boolean[]> = {
        finale: [true, true, true, true, true, true, true],
        peacock: [true, true, true, true, true, false, true],
        domino: [true, true, true, true, true, true, false],
        aquatree: [true, true, false, true, true, true, true],
      };
      this.latchedBanks = [...map[formation]];
    }
    this.fountain.applyFormation(formation);
    if (formation === 'finale') {
      this.audio.playShooterBoom(1.2);
      this.audio.playCrowdCheer(0.9);
    } else if (formation !== 'stop') {
      this.audio.playMiniSnap();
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

  setOarsmenMode(mode: OarsmenMode): void {
    this.fountain.setOarsmenMode(mode);
    if (this.mode === 'sandbox') {
      this.recordEvent({ kind: 'oarsmenMode', strValue: mode });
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
    this.env.panorama.setTheme(theme);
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
    for (let i = 0; i < 7; i++) {
      const active = this.triggerLatchMode ? this.latchedBanks[i] : this.heldBanks[i];
      this.fountain.setBankTarget(BANK_ORDER[i], active ? this.manualLevels[i] : 0);
    }
  }

  private playBankSfx(bank: BankId): void {
    if (bank === 'shooters') this.audio.playShooterBoom(1.0);
    else if (bank === 'mini' || bank === 'arches') this.audio.playMiniSnap();
  }

  private evaluateCueHit(target: BankId | 'climax', laneIndex: number): void {
    if (!this.isShowRunning) return;
    const currentBeat = this.audio.getCurrentBeat();
    const secPerBeat = 60 / this.show.bpm;

    let bestCue: ActiveCueState | null = null;
    let bestAbsDiffSec = Infinity;

    for (const cue of this.cues) {
      if (cue.resolved || cue.bank !== target) continue;
      const diffSec = Math.abs((cue.beat - currentBeat) * secPerBeat);
      if (diffSec <= 0.34 && diffSec < bestAbsDiffSec) {
        bestAbsDiffSec = diffSec;
        bestCue = cue;
      }
    }

    if (!bestCue) return;

    bestCue.resolved = true;
    if (bestCue.type === 'hold') {
      bestCue.holding = true;
    }

    let judgment: HitJudgment = 'good';
    let basePts = 100;
    if (bestAbsDiffSec <= 0.125) {
      judgment = 'perfect';
      basePts = 300;
      this.perfectCount++;
      this.hype = Math.min(1, this.hype + 0.06);
      const pal = this.fountain.getPalette();
      const normX = laneIndex === 7 ? 0.5 : (laneIndex + 0.5) / 7;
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

    const label =
      judgment === 'perfect'
        ? 'PERFECT!'
        : judgment === 'great'
        ? 'GREAT!'
        : 'GOOD';
    this.pushCallout(judgment, label, laneIndex);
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

  update(dt: number, elapsedTime: number): void {
    // Handle recorded playback in Sandbox
    if (this.mode === 'sandbox' && this.isReplaying) {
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
          this.audio.playShooterBoom(1.2);
        } else if (evt.kind === 'formation' && evt.strValue) {
          this.fountain.applyFormation(evt.strValue as FormationId);
        } else if (evt.kind === 'palette' && evt.strValue) {
          this.fountain.setPalette(evt.strValue as PaletteId);
        } else if (evt.kind === 'oarsmenMode' && evt.strValue) {
          this.fountain.setOarsmenMode(evt.strValue as OarsmenMode);
        } else if (evt.kind === 'chaseMode' && evt.strValue) {
          this.fountain.setChaseMode(evt.strValue as ChaseMode);
        } else if (evt.kind === 'aim' && evt.value !== undefined) {
          this.fountain.setManualAim(evt.value);
        }
      }
      if (this.replayCursor >= this.recordedEvents.length) {
        this.isReplaying = false;
      }
    }

    // Gentle breathing variation during idle Aqua Tree welcome scene
    if (this.idleMode) {
      const breathe = 0.72 + Math.sin(elapsedTime * 0.9) * 0.18;
      this.fountain.setBankTarget('crown', breathe);
      this.fountain.setBankTarget('screen', 0.65 + Math.cos(elapsedTime * 0.6) * 0.15);
      this.fountain.setBankTarget('arches', 0.55);
    }

    if (this.isShowRunning) {
      const currentBeat = this.audio.getCurrentBeat();
      const secPerBeat = 60 / this.show.bpm;

      // Apply show choreography sections (palette, projection, patterns, and full banks in Showcase)
      for (let i = 0; i < this.show.choreography.length; i++) {
        const ch = this.show.choreography[i];
        if (currentBeat >= ch.beat && currentBeat < ch.beat + ch.durationBeats) {
          if (this.lastChoreoIdx !== i) {
            this.lastChoreoIdx = i;
            if (ch.palette) this.fountain.setPalette(ch.palette);
            if (ch.projection) this.env.panorama.setTheme(ch.projection);
            if (ch.oarsmenMode) this.fountain.setOarsmenMode(ch.oarsmenMode);
            if (ch.chaseMode) this.fountain.setChaseMode(ch.chaseMode);
            if (ch.strobe !== undefined) this.fountain.setStrobe(ch.strobe);
            if (ch.bannerTitle) {
              this.env.panorama.setBanner(ch.bannerTitle, ch.bannerSubtitle ?? '', 2.8);
            }
            if (this.mode === 'showcase' && ch.climax) {
              this.fountain.triggerClimaxSurge();
              this.audio.playShooterBoom(1.1);
            }
          }

          if (this.mode === 'showcase') {
            for (const bId of BANK_ORDER) {
              if (!this.heldBanks[BANK_ORDER.indexOf(bId)]) {
                this.fountain.setBankTarget(bId, ch.banks[bId] ?? 0);
              }
            }
            const wholeBeat = Math.floor(currentBeat);
            if (wholeBeat !== this.lastShowcaseBeat) {
              this.lastShowcaseBeat = wholeBeat;
              if (ch.banks.shooters && ch.banks.shooters > 0.7 && wholeBeat % 4 === 0) {
                this.audio.playShooterBoom(0.85);
                this.env.panorama.triggerBurst(
                  0.2 + ((wholeBeat % 16) / 16) * 0.6,
                  this.fountain.getPalette().colors[wholeBeat % 3],
                  0.9
                );
              }
            }
          } else if (this.mode === 'director') {
            // Subtle ambient mist & background accent behind player's active controls
            const bgScreen = ch.banks.screen ? ch.banks.screen * 0.42 : 0.25;
            if (!this.heldBanks[6]) {
              this.fountain.setBankTarget('screen', bgScreen);
            }
          }
          break;
        }
      }

      // Director mode cue misses & hold sustain scoring
      if (this.mode === 'director') {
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
            if (pastSec > 0.35) {
              cue.resolved = true;
              this.missCount++;
              this.combo = 0;
              this.hype = Math.max(0.1, this.hype - 0.05);
              const lane = cue.bank === 'climax' ? 7 : BANK_ORDER.indexOf(cue.bank);
              this.pushCallout('miss', 'MISS', lane);
              this.audio.playHitFeedback('miss');
            }
          }
        }
      } else if (this.mode === 'showcase') {
        this.hype = Math.min(0.95, this.hype + dt * 0.02);
      }

      // Check Show Completion
      if (currentBeat >= this.show.totalBeats + 2) {
        this.finishShow();
      }
    }

    // Prune expired callouts (> 850ms)
    const nowMs = performance.now();
    this.callouts = this.callouts.filter((c) => nowMs - c.timestamp < 850);
  }

  private finishShow(): void {
    const wasDirector = this.mode === 'director';
    this.isShowRunning = false;
    this.audio.stopShow();
    this.audio.playCrowdCheer(1.0);
    this.fountain.applyFormation('aquatree');
    this.env.panorama.setBanner('SHOW COMPLETE', 'Thank You for Visiting Canal City Hakata', 4.0);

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
    };
  }
}
