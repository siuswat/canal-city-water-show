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
  FanStyle,
  FormationId,
  GameMode,
  PaletteId,
  ProjectionTheme,
  PunchPattern,
  RecordedEvent,
  ShowDefinition,
  SwingMode,
  WiggleMode,
} from '../types/fountain';
import { getShowById, SHOWS } from './shows';

export interface DirectorHUDState {
  mode: GameMode;
  show: ShowDefinition;
  playing: boolean;
  currentBeat: number;
  beatPhase: number;
  showProgress: number;
  manualLevels: number[];
  latchedBanks: boolean[];
  heldBanks: boolean[];
  isRecording: boolean;
  isReplaying: boolean;
  hasRecording: boolean;
  autoDanceEnabled: boolean;
}

export class ShowDirector {
  private readonly audio: AudioEngine;
  private readonly fountain: FountainEngine;
  private readonly env: CanalCityEnvironment;

  private mode: GameMode = 'sandbox';
  private show: ShowDefinition = SHOWS[0];
  private isShowRunning = false;
  private idleMode = true;
  private autoDanceEnabled = true;
  private projectionLockedOff = false;
  private lastEnabledProjection: ProjectionTheme = 'hakata';

  // Auto Show playback tracking
  private lastChoreoIdx = -1;
  private lastShowcaseBeat = -1;
  private prevShowBeat = 0;

  // 10-Channel DMX console state
  private manualLevels: number[] = new Array(BANK_ORDER.length).fill(0);
  private lastNonZeroLevels: number[] = new Array(BANK_ORDER.length).fill(1.0);
  private heldBanks: boolean[] = new Array(BANK_ORDER.length).fill(false);
  private latchedBanks: boolean[] = new Array(BANK_ORDER.length).fill(false);
  private waterPulseTimers: number[] = new Array(BANK_ORDER.length).fill(0);

  // Console Sequence Recorder
  private isRecording = false;
  private recordStartTime = 0;
  private recordedEvents: RecordedEvent[] = [];
  private isReplaying = false;
  private replayStartTime = 0;
  private replayCursor = 0;

  constructor(
    audio: AudioEngine,
    fountain: FountainEngine,
    env: CanalCityEnvironment
  ) {
    this.audio = audio;
    this.fountain = fountain;
    this.env = env;

    this.applyIdleAquaTree();
  }

  private applyIdleAquaTree(): void {
    this.idleMode = true;
    this.fountain.setPalette('hakata');
    if (!this.projectionLockedOff) {
      this.env.panorama.setTheme('hakata');
    }
    this.fountain.applyFormation('aquatree');
    this.syncLevelsFromFountainTargets();
  }

  private syncLevelsFromFountainTargets(): void {
    for (let i = 0; i < BANK_ORDER.length; i++) {
      const target = Math.max(0, Math.min(1, this.fountain.getBankTarget(BANK_ORDER[i])));
      this.manualLevels[i] = target;
      this.latchedBanks[i] = target > 0.01;
      if (target > 0.05) {
        this.lastNonZeroLevels[i] = target;
      }
    }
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
      this.startMode('showcase', showId);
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
    this.waterPulseTimers.fill(0);

    if (mode === 'sandbox') {
      this.audio.stopShow();
      this.isShowRunning = false;
      this.fountain.applyFormation('stop');
      this.syncLevelsFromFountainTargets();
      this.fountain.setChaseMode('wave');
      this.env.panorama.setBanner('FOUNTAIN CONSOLE', '144 Canal City Nozzles Ready', 2.4);
      return;
    }

    this.lastChoreoIdx = -1;
    this.lastShowcaseBeat = -1;
    this.prevShowBeat = 0;

    this.fountain.applyFormation('stop');
    this.syncLevelsFromFountainTargets();
    this.fountain.setPalette(this.show.palette);
    if (this.show.projection !== 'off') {
      this.lastEnabledProjection = this.show.projection;
    }
    if (!this.projectionLockedOff) {
      this.env.panorama.setTheme(this.show.projection);
    }
    this.env.panorama.setBanner(this.show.title, this.show.subtitle, 3.0);

    this.audio.startShow(this.show, 0);
    this.isShowRunning = true;
  }

  /**
   * Takes over live manual DMX control without interrupting active music or dropping active jets.
   */
  takeOverLiveControl(): void {
    if (this.mode !== 'showcase') return;
    this.syncLevelsFromFountainTargets();
    this.mode = 'sandbox';
    this.isShowRunning = false;
    this.syncManualBankPressures();
  }

  setManualBankLevel(bank: BankId, level: number): void {
    this.audio.ensureStarted();
    this.idleMode = false;
    const idx = BANK_ORDER.indexOf(bank);
    if (idx < 0) return;

    if (this.mode === 'showcase') {
      this.takeOverLiveControl();
    }

    const clamped = Math.max(0, Math.min(1, level));
    const prev = this.manualLevels[idx];
    this.manualLevels[idx] = clamped;
    this.latchedBanks[idx] = clamped > 0.01;
    if (clamped > 0.05) {
      this.lastNonZeroLevels[idx] = clamped;
    }
    if (prev <= 0.05 && clamped > 0.12) {
      this.playBankSfx(bank);
    }
    this.recordEvent({ kind: 'bank', bank, value: clamped });
    this.syncManualBankPressures();
  }

  toggleBankLatch(bank: BankId): void {
    const idx = BANK_ORDER.indexOf(bank);
    if (idx < 0) return;
    if (this.mode === 'showcase') {
      this.takeOverLiveControl();
    }
    const isOn = this.manualLevels[idx] > 0.01;
    this.setManualBankLevel(bank, isOn ? 0 : this.lastNonZeroLevels[idx]);
  }

  pulseBankDown(bank: BankId): void {
    this.audio.ensureStarted();
    this.idleMode = false;
    const idx = BANK_ORDER.indexOf(bank);
    if (idx < 0) return;

    if (!this.heldBanks[idx]) {
      this.heldBanks[idx] = true;
      if (bank === 'punch') {
        this.fountain.firePunch(
          this.fountain.getPunchPattern(),
          Math.max(0.85, this.manualLevels[idx] || 1.0)
        );
      }
      this.playBankSfx(bank);
      if (this.mode === 'sandbox') {
        this.recordEvent({ kind: 'bank', bank, value: 1.0 });
      }
    }

    if (this.mode === 'sandbox') {
      this.syncManualBankPressures();
    } else {
      this.fountain.setBankTarget(bank, 1.0);
    }
  }

  pulseBankUp(bank: BankId): void {
    const idx = BANK_ORDER.indexOf(bank);
    if (idx < 0) return;
    this.heldBanks[idx] = false;

    if (this.mode === 'sandbox') {
      this.recordEvent({ kind: 'bank', bank, value: this.manualLevels[idx] });
      this.syncManualBankPressures();
    } else {
      this.fountain.setBankTarget(bank, 0);
    }
  }

  triggerBankDown(bank: BankId): void {
    this.pulseBankDown(bank);
  }

  triggerBankUp(bank: BankId): void {
    this.pulseBankUp(bank);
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

    if (bank === 'punch') {
      this.fountain.setBankTarget('punch', 0);
    }
    if (playSfx) this.playBankSfx(bank);
    this.fountain.setBankTarget(bank, 1.0);
    this.waterPulseTimers[idx] = Math.max(this.waterPulseTimers[idx], 0.9);
    return bank;
  }

  triggerClimax(): void {
    this.audio.ensureStarted();
    this.idleMode = false;

    if (this.mode === 'sandbox') {
      this.recordEvent({ kind: 'climax' });
    }

    this.fountain.triggerClimaxSurge();
    this.audio.playPunchCannon(1.3, 8);
    this.audio.playArchRoar(1.1);
  }

  setBankLevel(bank: BankId, level: number): void {
    this.setManualBankLevel(bank, level);
  }

  applyFormation(formation: FormationId): void {
    this.audio.ensureStarted();
    this.idleMode = false;
    if (formation === 'stop') {
      this.heldBanks.fill(false);
      this.waterPulseTimers.fill(0);
    }
    this.fountain.applyFormation(formation);
    this.syncLevelsFromFountainTargets();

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

  // Console Sequence Recorder & Playback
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
      const target = this.heldBanks[i] ? 1.0 : this.manualLevels[i];
      this.fountain.setBankTarget(BANK_ORDER[i], target);
    }
  }

  private playBankSfx(bank: BankId): void {
    if (bank === 'punch') this.audio.playPunchCannon(1.05, 4);
    else if (bank === 'fan' || bank === 'wiggle') this.audio.playFanWhoosh();
    else if (bank === 'arch') this.audio.playArchRoar(1.0);
    else if (bank === 'matrix' || bank === 'swing' || bank === 'circle') this.audio.playMatrixSnap();
  }

  update(dt: number, elapsedTime: number, energy: AudioEnergy): void {
    // Handle recorded playback OR Custom Audio File FFT Auto-Dance in Console mode
    if (this.mode === 'sandbox') {
      if (this.isReplaying) {
        const t = performance.now() / 1000 - this.replayStartTime;
        while (
          this.replayCursor < this.recordedEvents.length &&
          this.recordedEvents[this.replayCursor].timeOffset <= t
        ) {
          const evt = this.recordedEvents[this.replayCursor++];
          if (evt.kind === 'bank' && evt.bank) {
            const val = evt.value ?? 0;
            const idx = BANK_ORDER.indexOf(evt.bank);
            if (idx >= 0) {
              this.manualLevels[idx] = val;
              this.latchedBanks[idx] = val > 0.01;
            }
            this.fountain.setBankTarget(evt.bank, val);
            if (val > 0.3) this.playBankSfx(evt.bank);
          } else if (evt.kind === 'climax') {
            this.fountain.triggerClimaxSurge();
            this.audio.playPunchCannon(1.2, 8);
          } else if (evt.kind === 'formation' && evt.strValue) {
            this.fountain.applyFormation(evt.strValue as FormationId);
            this.syncLevelsFromFountainTargets();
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
        const danceTargets: Partial<Record<BankId, number>> = {
          fan: Math.min(1, 0.25 + energy.mid * 0.95),
          matrix: Math.min(1, 0.2 + energy.high * 1.1),
          swing: Math.min(1, 0.3 + energy.mid * 0.85),
          ring: Math.min(1, energy.overall * 1.1),
          geyser: Math.min(1, energy.bass * 0.95),
          screen: Math.min(1, 0.4 + energy.overall * 0.6),
          arch: energy.overall > 0.42 ? Math.min(1, energy.overall * 1.15) : 0,
          wiggle: Math.min(1, 0.22 + energy.mid * 0.92),
          circle: Math.min(1, 0.28 + energy.overall * 1.0),
        };
        for (const [bId, val] of Object.entries(danceTargets) as [BankId, number][]) {
          const idx = BANK_ORDER.indexOf(bId);
          if (!this.heldBanks[idx]) {
            this.fountain.setBankTarget(bId, val);
          }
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
      if (this.waterPulseTimers[i] > 0) {
        this.waterPulseTimers[i] = Math.max(0, this.waterPulseTimers[i] - dt);
        if (this.waterPulseTimers[i] <= 0 && !this.heldBanks[i] && this.mode === 'sandbox') {
          this.syncManualBankPressures();
        }
      }
    }

    if (this.isShowRunning && this.mode === 'showcase') {
      const currentBeat = this.audio.getCurrentBeat();

      if (currentBeat < this.prevShowBeat - 0.75) {
        this.lastChoreoIdx = -1;
        this.lastShowcaseBeat = -1;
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
            if (ch.bannerTitle) {
              this.env.panorama.setBanner(ch.bannerTitle, ch.bannerSubtitle ?? '', 2.8);
            }
            if (ch.climax) {
              this.fountain.triggerClimaxSurge();
              this.audio.playPunchCannon(1.15, 6);
              if (ch.banks.arch && ch.banks.arch > 0.5) {
                this.audio.playArchRoar(1.0);
              }
            }
          }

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
          break;
        }
      }

      if (currentBeat >= this.show.totalBeats + 2) {
        this.finishShow();
      }
    }
  }

  private finishShow(): void {
    this.isShowRunning = false;
    this.audio.stopShow();
    this.audio.playCrowdCheer(1.0);
    this.fountain.applyFormation('aquatree');
    this.syncLevelsFromFountainTargets();
    this.env.panorama.setBanner('SHOW COMPLETE', 'Thank You for Visiting Canal City Hakata', 4.0);
  }

  getHUDState(): DirectorHUDState {
    const currentBeat = this.isShowRunning ? this.audio.getCurrentBeat() : 0;
    const beatPhase = this.isShowRunning
      ? ((currentBeat % 1) + 1) % 1
      : ((performance.now() / 1000) * 1.8) % 1;
    const showProgress =
      this.isShowRunning && this.show.totalBeats > 0
        ? Math.max(0, Math.min(1, currentBeat / this.show.totalBeats))
        : 0;

    return {
      mode: this.mode,
      show: this.show,
      playing: this.isShowRunning,
      currentBeat,
      beatPhase,
      showProgress,
      manualLevels: [...this.manualLevels],
      latchedBanks: [...this.latchedBanks],
      heldBanks: [...this.heldBanks],
      isRecording: this.isRecording,
      isReplaying: this.isReplaying,
      hasRecording: this.recordedEvents.length > 0,
      autoDanceEnabled: this.autoDanceEnabled,
    };
  }
}
