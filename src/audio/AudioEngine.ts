import { AudioEnergy, DrumHit, HitJudgment, ShowDefinition, SynthNote } from '../types/fountain';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private waterBedGain: GainNode | null = null;
  private waterBedFilter: BiquadFilterNode | null = null;

  private muted = false;
  private masterVolume = 0.72;

  // Sequencer state
  private currentShow: ShowDefinition | null = null;
  private isPlaying = false;
  private showStartCtxTime = 0;
  private schedulerTimer: number | null = null;
  private nextNoteIndex = 0;
  private nextDrumIndex = 0;
  private virtualBeatEnergy = { bass: 0, mid: 0, high: 0 };

  ensureStarted(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.18;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      this.buildImpulseAndNoise();
      this.startWaterBed();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private buildImpulseAndNoise(): void {
    if (!this.ctx || !this.compressor) return;

    // 3-second noise buffer for percussion, air cannons & water spray bed
    const len = this.ctx.sampleRate * 3;
    this.noiseBuffer = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = this.noiseBuffer.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.96 * b0 + white * 0.04;
        b1 = 0.72 * b1 + white * 0.28;
        data[i] = (b0 * 0.45 + b1 * 0.55) * 0.9;
      }
    }

    // 1.4s Canyon Atrium Hall Reverb impulse
    const revLen = Math.floor(this.ctx.sampleRate * 1.4);
    const revBuf = this.ctx.createBuffer(2, revLen, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const chData = revBuf.getChannelData(ch);
      for (let i = 0; i < revLen; i++) {
        const decay = Math.pow(1 - i / revLen, 2.4);
        chData[i] = (Math.random() * 2 - 1) * decay * 0.42;
      }
    }
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = revBuf;

    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 0.28;
    this.reverbSend.connect(this.reverbNode);
    this.reverbNode.connect(this.compressor);
  }

  private startWaterBed(): void {
    if (!this.ctx || !this.noiseBuffer || !this.compressor) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    this.waterBedFilter = this.ctx.createBiquadFilter();
    this.waterBedFilter.type = 'bandpass';
    this.waterBedFilter.frequency.value = 650;
    this.waterBedFilter.Q.value = 0.65;

    this.waterBedGain = this.ctx.createGain();
    this.waterBedGain.gain.value = 0.0;

    src.connect(this.waterBedFilter);
    this.waterBedFilter.connect(this.waterBedGain);
    this.waterBedGain.connect(this.compressor);
    src.start();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : this.masterVolume,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMasterVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.04);
    }
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  updateWaterBed(totalFlow: number): void {
    if (!this.ctx || !this.waterBedGain || !this.waterBedFilter) return;
    const now = this.ctx.currentTime;
    const targetGain = Math.min(0.24, totalFlow * 0.22);
    const targetFreq = 420 + totalFlow * 1300;
    this.waterBedGain.gain.setTargetAtTime(targetGain, now, 0.08);
    this.waterBedFilter.frequency.setTargetAtTime(targetFreq, now, 0.08);
  }

  playShooterBoom(intensity = 1.0): void {
    if (!this.ctx || !this.compressor || this.muted) return;
    const now = this.ctx.currentTime;

    // Pressurized air-cannon sub thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(74, now);
    osc.frequency.exponentialRampToValueAtTime(26, now + 0.26);

    g.gain.setValueAtTime(0.42 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(g);
    g.connect(this.compressor);
    if (this.reverbSend) g.connect(this.reverbSend);
    osc.start(now);
    osc.stop(now + 0.38);

    // Pneumatic water rush burst
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(950, now);
      filt.frequency.exponentialRampToValueAtTime(320, now + 0.28);
      filt.Q.value = 1.1;

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.28 * intensity, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

      nSrc.connect(filt);
      filt.connect(nGain);
      nGain.connect(this.compressor);
      if (this.reverbSend) nGain.connect(this.reverbSend);
      nSrc.start(now);
      nSrc.stop(now + 0.36);
    }
  }

  playMiniSnap(): void {
    if (!this.ctx || !this.compressor || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.08);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playHitFeedback(judgment: HitJudgment): void {
    if (!this.ctx || !this.compressor || this.muted) return;
    const now = this.ctx.currentTime;

    if (judgment === 'miss') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.12);
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.15);
      return;
    }

    const freq = judgment === 'perfect' ? 1046.5 : judgment === 'great' ? 880 : 659.25;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(judgment === 'perfect' ? 0.11 : 0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.compressor);
    if (this.reverbSend) g.connect(this.reverbSend);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playCrowdCheer(intensity = 0.8): void {
    if (!this.ctx || !this.noiseBuffer || !this.compressor || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1150, now);
    filt.Q.value = 0.9;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14 * intensity, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.4);

    src.connect(filt);
    filt.connect(g);
    g.connect(this.compressor);
    if (this.reverbSend) g.connect(this.reverbSend);
    src.start(now);
    src.stop(now + 1.45);
  }

  startShow(show: ShowDefinition, startBeat = 0): void {
    this.ensureStarted();
    this.stopShow();

    this.currentShow = show;
    this.isPlaying = true;
    const secPerBeat = 60 / show.bpm;
    this.showStartCtxTime = (this.ctx?.currentTime ?? 0) - startBeat * secPerBeat + 0.12;

    this.nextNoteIndex = show.notes.findIndex((n) => n.beat >= startBeat);
    if (this.nextNoteIndex === -1) this.nextNoteIndex = show.notes.length;

    this.nextDrumIndex = show.drums.findIndex((d) => d.beat >= startBeat);
    if (this.nextDrumIndex === -1) this.nextDrumIndex = show.drums.length;

    this.schedulerTimer = window.setInterval(() => this.scheduleAhead(), 25);
    this.scheduleAhead();
  }

  stopShow(): void {
    this.isPlaying = false;
    this.currentShow = null;
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  getPlaybackTime(): number {
    if (!this.isPlaying || !this.ctx) return 0;
    return Math.max(0, this.ctx.currentTime - this.showStartCtxTime);
  }

  getCurrentBeat(): number {
    if (!this.isPlaying || !this.currentShow || !this.ctx) return 0;
    const elapsed = this.ctx.currentTime - this.showStartCtxTime;
    return elapsed * (this.currentShow.bpm / 60);
  }

  private scheduleAhead(): void {
    if (!this.isPlaying || !this.currentShow || !this.ctx) return;

    const now = this.ctx.currentTime;
    const lookaheadSec = 0.14;
    const secPerBeat = 60 / this.currentShow.bpm;
    const horizonBeat = (now + lookaheadSec - this.showStartCtxTime) / secPerBeat;

    while (this.nextNoteIndex < this.currentShow.notes.length) {
      const note = this.currentShow.notes[this.nextNoteIndex];
      if (note.beat > horizonBeat) break;
      const playAt = Math.max(now, this.showStartCtxTime + note.beat * secPerBeat);
      this.scheduleSynthNote(note, playAt, note.durationBeats * secPerBeat);
      this.nextNoteIndex++;
    }

    while (this.nextDrumIndex < this.currentShow.drums.length) {
      const hit = this.currentShow.drums[this.nextDrumIndex];
      if (hit.beat > horizonBeat) break;
      const playAt = Math.max(now, this.showStartCtxTime + hit.beat * secPerBeat);
      this.scheduleDrumHit(hit, playAt);
      this.nextDrumIndex++;
    }
  }

  private scheduleSynthNote(note: SynthNote, startTime: number, durSec: number): void {
    if (!this.ctx || !this.compressor) return;
    const freq = midiToFreq(note.midi);
    const vel = note.velocity ?? 0.5;

    if (note.voice === 'bass') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, startTime);

      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(freq * 4.5, startTime);
      filt.frequency.exponentialRampToValueAtTime(Math.max(85, freq * 1.4), startTime + Math.min(0.25, durSec));

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, startTime);
      g.gain.linearRampToValueAtTime(0.24 * vel, startTime + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, startTime + durSec * 0.96);

      osc.connect(filt);
      filt.connect(g);
      g.connect(this.compressor);
      osc.start(startTime);
      osc.stop(startTime + durSec + 0.02);
      this.virtualBeatEnergy.bass = Math.max(this.virtualBeatEnergy.bass, 0.75 * vel);
      return;
    }

    if (note.voice === 'pad') {
      for (const detune of [-7, 7]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, startTime);
        osc.detune.value = detune;

        const filt = this.ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = 1550;

        const g = this.ctx.createGain();
        const atk = Math.min(0.18, durSec * 0.3);
        g.gain.setValueAtTime(0.001, startTime);
        g.gain.linearRampToValueAtTime(0.07 * vel, startTime + atk);
        g.gain.exponentialRampToValueAtTime(0.001, startTime + durSec);

        osc.connect(filt);
        filt.connect(g);
        g.connect(this.compressor);
        if (this.reverbSend) g.connect(this.reverbSend);
        osc.start(startTime);
        osc.stop(startTime + durSec + 0.03);
      }
      this.virtualBeatEnergy.mid = Math.max(this.virtualBeatEnergy.mid, 0.55 * vel);
      return;
    }

    if (note.voice === 'arp') {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, startTime);
      g.gain.linearRampToValueAtTime(0.14 * vel, startTime + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, startTime + durSec * 0.9);

      osc.connect(g);
      g.connect(this.compressor);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(startTime);
      osc.stop(startTime + durSec + 0.02);
      this.virtualBeatEnergy.high = Math.max(this.virtualBeatEnergy.high, 0.65 * vel);
      return;
    }

    // Lead voice: expressive dual-detuned synth brass/lead
    for (const detune of [-5, 5]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, startTime);
      osc.detune.value = detune;

      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(3400, startTime);
      filt.frequency.exponentialRampToValueAtTime(1600, startTime + durSec);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, startTime);
      g.gain.linearRampToValueAtTime(0.11 * vel, startTime + 0.018);
      g.gain.exponentialRampToValueAtTime(0.001, startTime + durSec * 0.98);

      osc.connect(filt);
      filt.connect(g);
      g.connect(this.compressor);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(startTime);
      osc.stop(startTime + durSec + 0.03);
    }
    this.virtualBeatEnergy.mid = Math.max(this.virtualBeatEnergy.mid, 0.8 * vel);
  }

  private scheduleDrumHit(hit: DrumHit, startTime: number): void {
    if (!this.ctx || !this.compressor) return;
    const vel = hit.velocity ?? 0.7;

    if (hit.type === 'kick') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, startTime);
      osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.14);
      g.gain.setValueAtTime(0.45 * vel, startTime);
      g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.24);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(startTime);
      osc.stop(startTime + 0.26);
      this.virtualBeatEnergy.bass = Math.max(this.virtualBeatEnergy.bass, 0.95 * vel);
    } else if (hit.type === 'snare') {
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(195, startTime);
      osc.frequency.exponentialRampToValueAtTime(90, startTime + 0.09);
      og.gain.setValueAtTime(0.22 * vel, startTime);
      og.gain.exponentialRampToValueAtTime(0.001, startTime + 0.11);
      osc.connect(og);
      og.connect(this.compressor);
      osc.start(startTime);
      osc.stop(startTime + 0.12);

      if (this.noiseBuffer) {
        const nSrc = this.ctx.createBufferSource();
        nSrc.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'highpass';
        filt.frequency.value = 1100;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.24 * vel, startTime);
        ng.gain.exponentialRampToValueAtTime(0.001, startTime + 0.16);
        nSrc.connect(filt);
        filt.connect(ng);
        ng.connect(this.compressor);
        if (this.reverbSend) ng.connect(this.reverbSend);
        nSrc.start(startTime);
        nSrc.stop(startTime + 0.17);
      }
      this.virtualBeatEnergy.mid = Math.max(this.virtualBeatEnergy.mid, 0.85 * vel);
    } else if (hit.type === 'hat' && this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'highpass';
      filt.frequency.value = 5500;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.09 * vel, startTime);
      ng.gain.exponentialRampToValueAtTime(0.001, startTime + 0.055);
      nSrc.connect(filt);
      filt.connect(ng);
      ng.connect(this.compressor);
      nSrc.start(startTime);
      nSrc.stop(startTime + 0.06);
      this.virtualBeatEnergy.high = Math.max(this.virtualBeatEnergy.high, 0.6 * vel);
    } else if (hit.type === 'crash' && this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 4200;
      filt.Q.value = 0.7;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.2 * vel, startTime);
      ng.gain.exponentialRampToValueAtTime(0.001, startTime + 0.95);
      nSrc.connect(filt);
      filt.connect(ng);
      ng.connect(this.compressor);
      if (this.reverbSend) ng.connect(this.reverbSend);
      nSrc.start(startTime);
      nSrc.stop(startTime + 0.98);
      this.virtualBeatEnergy.high = Math.max(this.virtualBeatEnergy.high, 0.95 * vel);
    }
  }

  getAudioEnergy(dt: number): AudioEnergy {
    this.virtualBeatEnergy.bass = Math.max(0, this.virtualBeatEnergy.bass - dt * 3.2);
    this.virtualBeatEnergy.mid = Math.max(0, this.virtualBeatEnergy.mid - dt * 3.5);
    this.virtualBeatEnergy.high = Math.max(0, this.virtualBeatEnergy.high - dt * 4.2);

    if (this.analyser && this.freqData && !this.muted && this.isPlaying) {
      this.analyser.getByteFrequencyData(this.freqData);
      let b = 0;
      let m = 0;
      let h = 0;
      for (let i = 0; i < 6; i++) b += this.freqData[i];
      for (let i = 6; i < 24; i++) m += this.freqData[i];
      for (let i = 24; i < 56; i++) h += this.freqData[i];
      const bass = Math.max(this.virtualBeatEnergy.bass, b / (6 * 255));
      const mid = Math.max(this.virtualBeatEnergy.mid, m / (18 * 255));
      const high = Math.max(this.virtualBeatEnergy.high, h / (32 * 255));
      return { bass, mid, high, overall: (bass + mid + high) / 3 };
    }

    const { bass, mid, high } = this.virtualBeatEnergy;
    return { bass, mid, high, overall: (bass + mid + high) / 3 };
  }
}
