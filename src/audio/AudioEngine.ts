import { AudioEnergy, DrumHit, HitJudgment, ShowDefinition, SynthNote, VenueId } from '../types/fountain';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const PA_ANNOUNCEMENTS_BY_VENUE: Record<VenueId, readonly string[]> = {
  'canal-city': [
    'Ladies and gentlemen, welcome to Canal City Hakata. The Dancing Water Fountain Show is about to begin. Please gather around the Sun Plaza Stage and enjoy the performance.',
    'Attention please. The Sun Plaza fountain show is starting shortly. Please step up to the canal railing and enjoy the music and water lights.',
    'Welcome to Canal City Hakata. Our Aqua Panorama and Dancing Water Show is about to start. Get ready for the show!',
  ],
  'shatin-ntp': [
    'Ladies and gentlemen, welcome to Sha Tin New Town Plaza. The musical fountain show at the seventh-floor NTP Sky Garden is about to begin. Please gather around the Sky Mirror Plaza and enjoy the performance.',
    'Attention please. Waterlight Symphony at Sha Tin New Town Plaza is starting shortly. Please enjoy the music, lights, and dancing water at NTP Sky Garden.',
    'Welcome to Sha Tin New Town Plaza. Our NTP Sky Garden fountain performance is about to start. Get ready for the show!',
  ],
  'tung-chung': [
    'Ladies and gentlemen, welcome to Tung Chung Citygate Outlets. The Kinetica Interactive Fountain performance at The Square is about to begin. Please gather around the plaza and enjoy the dancing water and lights.',
    'Attention please. Our Citygate Outlets Kinetica Fountain show in Tung Chung is starting shortly. Watch your step on the wet granite deck and enjoy the show!',
    'Welcome to Tung Chung Citygate Outlets. The Kinetica Fountain Square water performance is about to start. Get ready for the show!',
  ],
  'tat-tung': [
    'Welcome to Tat Tung Road Garden, beside Ngong Ping Cable Car Tung Chung Station. Please relax by the sandstone reflecting pool and enjoy the peaceful water garden.',
    'Thank you for visiting Tat Tung Road Garden. Enjoy the tranquil bubblers and alcove water veil beneath the tensile pavilion canopy.',
    'Welcome to Tat Tung Road Garden in Tung Chung. Please keep behind the glass balustrade and enjoy the ambient garden fountain.',
  ],
  neyagawa: [
    'Welcome to Osaka Neyagawa Park Fountain Plaza. The 15-minute summer splash fountain cycle is about to begin. Please watch your step around the yellow boundary line and enjoy the water!',
    'Attention please. Our Neyagawa Park circular fountain display is starting shortly. Please stay outside the central safety guardrail while the big center geysers erupt.',
    'Welcome to Neyagawa Park in Osaka. The outer arching jets and towering center geysers are powering up now. Have fun cooling off!',
  ],
  ogimachi: [
    'Welcome to Osaka Ogimachi Park Fountain Plaza. The pop-up jets, mist emitters, and rock headwater basin cascade are starting now. Please enjoy the plaza and watch your step around the stream barrier!',
    'Attention please. The Ogimachi Park evening LED musical fountain show is about to begin. Enjoy the lights, mist, and towering rock-basin finale jet.',
    'Welcome to Ogimachi Park in Kita-ku, Osaka. Gather around the fountain plaza beside Botanico and Kids Plaza Osaka for our musical water performance!',
  ],
};

export interface AudioFileStatus {
  loaded: boolean;
  playing: boolean;
  name: string;
  currentTime: number;
  duration: number;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private synthGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private waterBedGain: GainNode | null = null;
  private waterBedFilter: BiquadFilterNode | null = null;

  // Custom MP3 / WAV Audio File Player
  private audioEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private audioObjectUrl: string | null = null;
  private audioFileName = '';
  private synthSilenced = true;

  private muted = false;
  private masterVolume = 0.72;

  // Sequencer state
  private currentShow: ShowDefinition | null = null;
  private isPlaying = false;
  private showStartCtxTime = 0;
  private externalTimeSec: number | null = null;
  private externalPaused = false;
  private schedulerTimer: number | null = null;
  private nextNoteIndex = 0;
  private nextDrumIndex = 0;
  private virtualBeatEnergy = { bass: 0, mid: 0, high: 0 };

  // Pre-show PA voice announcement state
  private paCursor = 0;
  private paSpeaking = false;
  private paFallbackTimer: number | null = null;
  private paOnEndCallback: (() => void) | null = null;

  // FFT Beat Onset Detection
  private prevBassEnergy = 0;
  private bassOnsetCooldown = 0;

  ensureStarted(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.004;
      this.compressor.release.value = 0.18;

      this.synthGain = this.ctx.createGain();
      this.synthGain.gain.value = this.synthSilenced ? 0 : 1;
      this.synthGain.connect(this.compressor);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.65;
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

    // 1.55s Canal City Canyon Atrium Hall Reverb
    const revLen = Math.floor(this.ctx.sampleRate * 1.55);
    const revBuf = this.ctx.createBuffer(2, revLen, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const chData = revBuf.getChannelData(ch);
      for (let i = 0; i < revLen; i++) {
        const decay = Math.pow(1 - i / revLen, 2.35);
        chData[i] = (Math.random() * 2 - 1) * decay * 0.44;
      }
    }
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = revBuf;

    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 0.3;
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
    this.waterBedFilter.frequency.value = 720;
    this.waterBedFilter.Q.value = 0.65;

    this.waterBedGain = this.ctx.createGain();
    this.waterBedGain.gain.value = 0.0;

    src.connect(this.waterBedFilter);
    this.waterBedFilter.connect(this.waterBedGain);
    this.waterBedGain.connect(this.compressor);
    src.start();
  }

  setSynthSilenced(silenced: boolean): void {
    this.synthSilenced = silenced;
    if (this.synthGain && this.ctx) {
      this.synthGain.gain.setTargetAtTime(silenced ? 0 : 1, this.ctx.currentTime, 0.04);
    }
  }

  isSynthSilenced(): boolean {
    return this.synthSilenced;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopAnnouncement();
    }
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
    const targetFreq = 460 + totalFlow * 1350;
    this.waterBedGain.gain.setTargetAtTime(targetGain, now, 0.08);
    this.waterBedFilter.frequency.setTargetAtTime(targetFreq, now, 0.08);
  }

  // --- Authentic Canal City Fountain SFX ---

  /**
   * Realistic Canal City Pneumatic Air-Shooter KA-BOOM!
   * Sharp compressed-air valve crack + chest sub-bass punch + pressurized water blast rush.
   */
  playPunchCannon(intensity = 1.0, count = 2): void {
    if (!this.ctx || !this.compressor || this.muted) return;
    const now = this.ctx.currentTime;
    const mult = Math.min(1.45, intensity * (0.85 + count * 0.07));

    // 1. Sub-bass pneumatic chest thump (68Hz -> 22Hz)
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(72, now);
    osc.frequency.exponentialRampToValueAtTime(22, now + 0.34);

    g.gain.setValueAtTime(0.55 * mult, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    osc.connect(g);
    g.connect(this.compressor);
    if (this.reverbSend) g.connect(this.reverbSend);
    osc.start(now);
    osc.stop(now + 0.46);

    // 2. Crisp compressed-air valve snap + pressurized blast roar
    if (this.noiseBuffer) {
      // Sharp valve transient crack (18ms)
      const snapSrc = this.ctx.createBufferSource();
      snapSrc.buffer = this.noiseBuffer;
      const snapFilt = this.ctx.createBiquadFilter();
      snapFilt.type = 'bandpass';
      snapFilt.frequency.setValueAtTime(1900, now);
      snapFilt.frequency.exponentialRampToValueAtTime(380, now + 0.06);
      snapFilt.Q.value = 1.4;
      const snapGain = this.ctx.createGain();
      snapGain.gain.setValueAtTime(0.46 * mult, now);
      snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      snapSrc.connect(snapFilt);
      snapFilt.connect(snapGain);
      snapGain.connect(this.compressor);
      snapSrc.start(now);
      snapSrc.stop(now + 0.1);

      // Pressurized water column roar
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(880, now);
      filt.frequency.exponentialRampToValueAtTime(260, now + 0.38);
      filt.Q.value = 0.85;

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.32 * mult, now + 0.01);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      nSrc.connect(filt);
      filt.connect(nGain);
      nGain.connect(this.compressor);
      if (this.reverbSend) nGain.connect(this.reverbSend);
      nSrc.start(now);
      nSrc.stop(now + 0.48);
    }
  }

  playFanWhoosh(): void {
    if (!this.ctx || !this.noiseBuffer || !this.compressor || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.setValueAtTime(1600, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.compressor);
    src.start(now);
    src.stop(now + 0.26);
  }

  playMatrixSnap(): void {
    if (!this.ctx || !this.compressor || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.exponentialRampToValueAtTime(72, now + 0.07);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  playArchRoar(intensity = 1.0): void {
    if (!this.ctx || !this.compressor || this.muted) return;
    const now = this.ctx.currentTime;
    const mult = Math.min(1.35, Math.max(0.5, intensity));

    // Deep hydraulic pump thump
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.32);
    og.gain.setValueAtTime(0.32 * mult, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(og);
    og.connect(this.compressor);
    if (this.reverbSend) og.connect(this.reverbSend);
    osc.start(now);
    osc.stop(now + 0.4);

    // Sweeping high-pressure water bridge surge
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(680, now);
      filt.frequency.exponentialRampToValueAtTime(1250, now + 0.16);
      filt.frequency.exponentialRampToValueAtTime(320, now + 0.56);
      filt.Q.value = 0.75;

      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.28 * mult, now + 0.045);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

      nSrc.connect(filt);
      filt.connect(ng);
      ng.connect(this.compressor);
      if (this.reverbSend) ng.connect(this.reverbSend);
      nSrc.start(now);
      nSrc.stop(now + 0.6);
    }
  }

  /**
   * Warm 4-note Canal City atrium chime played softly beneath pre-show PA voice announcements.
   */
  playAnnouncementChime(): void {
    if (!this.ctx || !this.compressor || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [659.25, 830.61, 987.77, 1318.51]; // E5, G#5, B5, E6
    const offsets = [0, 0.16, 0.32, 0.5];

    for (let i = 0; i < notes.length; i++) {
      const t0 = now + offsets[i];
      const freq = notes[i];

      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.11, t0 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.85);
      osc.connect(g);
      g.connect(this.compressor);
      if (this.reverbSend) g.connect(this.reverbSend);
      osc.start(t0);
      osc.stop(t0 + 0.88);

      const overtone = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2, t0);
      og.gain.setValueAtTime(0.0001, t0);
      og.gain.linearRampToValueAtTime(0.032, t0 + 0.02);
      og.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.55);
      overtone.connect(og);
      og.connect(this.compressor);
      if (this.reverbSend) og.connect(this.reverbSend);
      overtone.start(t0);
      overtone.stop(t0 + 0.58);
    }
  }

  isAnnouncementPlaying(): boolean {
    return this.paSpeaking;
  }

  stopAnnouncement(): void {
    if (this.paFallbackTimer !== null) {
      window.clearTimeout(this.paFallbackTimer);
      this.paFallbackTimer = null;
    }
    const wasSpeaking = this.paSpeaking;
    const cb = this.paOnEndCallback;
    this.paSpeaking = false;
    this.paOnEndCallback = null;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser cancel quirks
      }
    }

    if (wasSpeaking && cb) {
      cb();
    }
  }

  playShowStartAnnouncement(venue: VenueId = 'canal-city', onEnd?: () => void): {
    text: string;
    muted: boolean;
    speechSupported: boolean;
  } {
    this.ensureStarted();
    this.stopAnnouncement();

    const list = PA_ANNOUNCEMENTS_BY_VENUE[venue] ?? PA_ANNOUNCEMENTS_BY_VENUE['canal-city'];
    const text = list[this.paCursor % list.length];
    this.paCursor++;
    this.paOnEndCallback = onEnd ?? null;
    this.paSpeaking = true;

    const speechSupported =
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined';

    let finished = false;
    const finish = () => {
      if (finished || !this.paSpeaking) return;
      finished = true;
      if (this.paFallbackTimer !== null) {
        window.clearTimeout(this.paFallbackTimer);
        this.paFallbackTimer = null;
      }
      this.paSpeaking = false;
      const cb = this.paOnEndCallback;
      this.paOnEndCallback = null;
      cb?.();
    };

    if (!this.muted) {
      this.playAnnouncementChime();
      if (speechSupported) {
        try {
          const utter = new SpeechSynthesisUtterance(text);
          utter.lang = 'en-US';
          utter.rate = 0.96;
          utter.pitch = 1.04;
          utter.volume = Math.max(0.25, Math.min(1, this.masterVolume));

          const voices = window.speechSynthesis.getVoices();
          const preferred =
            voices.find(
              (v) =>
                v.lang.toLowerCase().startsWith('en-us') &&
                /natural|samantha|aria|google|jenny/i.test(v.name)
            ) ||
            voices.find((v) => v.lang.toLowerCase().startsWith('en-us')) ||
            voices.find((v) => v.lang.toLowerCase().startsWith('en'));
          if (preferred) utter.voice = preferred;

          utter.onend = () => finish();
          utter.onerror = () => finish();
          window.speechSynthesis.speak(utter);
        } catch {
          // Fallback timer clears announcing state if TTS is blocked or unsupported
        }
      }
    }

    this.paFallbackTimer = window.setTimeout(
      finish,
      this.muted || !speechSupported ? 5500 : 12000
    );

    return { text, muted: this.muted, speechSupported };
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
    g.gain.setValueAtTime(judgment === 'perfect' ? 0.1 : 0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.compressor);
    if (this.reverbSend) g.connect(this.reverbSend);
    osc.start(now);
    osc.stop(now + 0.16);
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
    g.gain.linearRampToValueAtTime(0.13 * intensity, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.4);

    src.connect(filt);
    filt.connect(g);
    g.connect(this.compressor);
    if (this.reverbSend) g.connect(this.reverbSend);
    src.start(now);
    src.stop(now + 1.45);
  }

  // --- Custom MP3 / WAV / OGG Audio File Player ---

  loadAudioFile(file: File): void {
    this.ensureStarted();
    this.stopAudioFile();
    if (this.audioObjectUrl) {
      URL.revokeObjectURL(this.audioObjectUrl);
      this.audioObjectUrl = null;
    }

    const url = URL.createObjectURL(file);
    this.audioObjectUrl = url;
    this.audioFileName = file.name;

    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.crossOrigin = 'anonymous';
      if (this.ctx && this.compressor) {
        this.mediaSource = this.ctx.createMediaElementSource(this.audioEl);
        this.mediaSource.connect(this.compressor);
      }
    }
    this.audioEl.src = url;
    this.audioEl.load();
  }

  playAudioFile(): void {
    if (!this.audioEl) return;
    this.ensureStarted();
    void this.audioEl.play();
  }

  pauseAudioFile(): void {
    if (this.audioEl) this.audioEl.pause();
  }

  stopAudioFile(): void {
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
    }
  }

  getAudioFileStatus(): AudioFileStatus {
    return {
      loaded: Boolean(this.audioEl && this.audioFileName),
      playing: Boolean(this.audioEl && !this.audioEl.paused && !this.audioEl.ended),
      name: this.audioFileName,
      currentTime: this.audioEl?.currentTime ?? 0,
      duration: Number.isFinite(this.audioEl?.duration) ? this.audioEl!.duration : 0,
    };
  }

  // --- Lookahead Show Sequencer ---

  setExternalClockTime(seconds: number | null, paused: boolean): void {
    const prevSec = this.externalTimeSec;
    this.externalTimeSec = seconds;
    this.externalPaused = paused;
    if (seconds !== null) {
      if (this.ctx) {
        this.showStartCtxTime = this.ctx.currentTime - seconds;
      }
      if (this.currentShow && (prevSec === null || Math.abs(seconds - prevSec) > 1.5)) {
        const beat = Math.max(0, seconds * (this.currentShow.bpm / 60));
        this.nextNoteIndex = this.currentShow.notes.findIndex((n) => n.beat >= beat);
        if (this.nextNoteIndex === -1) this.nextNoteIndex = this.currentShow.notes.length;
        this.nextDrumIndex = this.currentShow.drums.findIndex((d) => d.beat >= beat);
        if (this.nextDrumIndex === -1) this.nextDrumIndex = this.currentShow.drums.length;
      }
    }
  }

  startShow(show: ShowDefinition, startBeat = 0): void {
    this.ensureStarted();
    this.stopShow();

    this.currentShow = show;
    this.isPlaying = true;
    this.externalTimeSec = null;
    this.externalPaused = false;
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
    this.externalTimeSec = null;
    this.externalPaused = false;
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  isExternalClockPaused(): boolean {
    return this.externalTimeSec !== null && this.externalPaused;
  }

  getPlaybackTime(): number {
    if (!this.isPlaying) return 0;
    if (this.externalTimeSec !== null) return Math.max(0, this.externalTimeSec);
    if (!this.ctx) return 0;
    return Math.max(0, this.ctx.currentTime - this.showStartCtxTime);
  }

  getCurrentBeat(): number {
    if (!this.isPlaying || !this.currentShow) return 0;
    if (this.externalTimeSec !== null) {
      return this.externalTimeSec * (this.currentShow.bpm / 60);
    }
    if (!this.ctx) return 0;
    const elapsed = this.ctx.currentTime - this.showStartCtxTime;
    return elapsed * (this.currentShow.bpm / 60);
  }

  private scheduleAhead(): void {
    if (!this.isPlaying || !this.currentShow || !this.ctx) return;
    if (this.externalTimeSec !== null && this.externalPaused) return;

    const now = this.ctx.currentTime;
    const lookaheadSec = 0.14;
    const secPerBeat = 60 / this.currentShow.bpm;
    const currentBeat = this.getCurrentBeat();
    const horizonBeat =
      this.externalTimeSec !== null
        ? (this.externalTimeSec + lookaheadSec) / secPerBeat
        : (now + lookaheadSec - this.showStartCtxTime) / secPerBeat;

    while (this.nextNoteIndex < this.currentShow.notes.length) {
      const note = this.currentShow.notes[this.nextNoteIndex];
      if (note.beat > horizonBeat) break;
      if (note.beat >= currentBeat - 0.5) {
        const playAt = Math.max(now, this.showStartCtxTime + note.beat * secPerBeat);
        this.scheduleSynthNote(note, playAt, note.durationBeats * secPerBeat);
      }
      this.nextNoteIndex++;
    }

    while (this.nextDrumIndex < this.currentShow.drums.length) {
      const hit = this.currentShow.drums[this.nextDrumIndex];
      if (hit.beat > horizonBeat) break;
      if (hit.beat >= currentBeat - 0.5) {
        const playAt = Math.max(now, this.showStartCtxTime + hit.beat * secPerBeat);
        this.scheduleDrumHit(hit, playAt);
      }
      this.nextDrumIndex++;
    }
  }

  private scheduleSynthNote(note: SynthNote, startTime: number, durSec: number): void {
    if (!this.ctx || !this.synthGain) return;
    const vel = note.velocity ?? 0.55;
    if (note.voice === 'timpani' || note.voice === 'bass') {
      this.virtualBeatEnergy.bass = Math.max(this.virtualBeatEnergy.bass, 0.85 * vel);
    } else if (note.voice === 'harp' || note.voice === 'arp') {
      this.virtualBeatEnergy.high = Math.max(this.virtualBeatEnergy.high, 0.68 * vel);
    } else {
      this.virtualBeatEnergy.mid = Math.max(this.virtualBeatEnergy.mid, 0.82 * vel);
    }
    if (this.synthSilenced) return;

    const freq = midiToFreq(note.midi);

    if (note.voice === 'brass') {
      // Heroic orchestral horn/trumpet section (saw + sub triangle + brass filter flare)
      for (const detune of [-6, 6]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, startTime);
        osc.detune.value = detune;

        const filt = this.ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(650, startTime);
        filt.frequency.exponentialRampToValueAtTime(Math.min(5200, freq * 5.2), startTime + Math.min(0.08, durSec * 0.35));
        filt.frequency.exponentialRampToValueAtTime(Math.max(700, freq * 2.4), startTime + durSec);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, startTime);
        g.gain.linearRampToValueAtTime(0.11 * vel, startTime + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, startTime + durSec * 0.98);

        osc.connect(filt);
        filt.connect(g);
        g.connect(this.synthGain);
        if (this.reverbSend && !this.synthSilenced) g.connect(this.reverbSend);
        osc.start(startTime);
        osc.stop(startTime + durSec + 0.04);
      }
      this.virtualBeatEnergy.mid = Math.max(this.virtualBeatEnergy.mid, 0.85 * vel);
      return;
    }

    if (note.voice === 'strings') {
      // Warm lush orchestral strings ensemble
      for (const detune of [-9, 0, 9]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, startTime);
        osc.detune.value = detune;

        const filt = this.ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = Math.min(2800, freq * 3.5);

        const g = this.ctx.createGain();
        const atk = Math.min(0.09, durSec * 0.32);
        g.gain.setValueAtTime(0.001, startTime);
        g.gain.linearRampToValueAtTime(0.055 * vel, startTime + atk);
        g.gain.exponentialRampToValueAtTime(0.001, startTime + durSec * 0.98);

        osc.connect(filt);
        filt.connect(g);
        g.connect(this.synthGain);
        if (this.reverbSend && !this.synthSilenced) g.connect(this.reverbSend);
        osc.start(startTime);
        osc.stop(startTime + durSec + 0.04);
      }
      this.virtualBeatEnergy.mid = Math.max(this.virtualBeatEnergy.mid, 0.65 * vel);
      return;
    }

    if (note.voice === 'timpani') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 1.4, startTime);
      osc.frequency.exponentialRampToValueAtTime(freq, startTime + 0.09);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.32 * vel, startTime);
      g.gain.exponentialRampToValueAtTime(0.001, startTime + Math.max(0.28, durSec));

      osc.connect(g);
      g.connect(this.synthGain);
      if (this.reverbSend && !this.synthSilenced) g.connect(this.reverbSend);
      osc.start(startTime);
      osc.stop(startTime + Math.max(0.32, durSec) + 0.03);
      this.virtualBeatEnergy.bass = Math.max(this.virtualBeatEnergy.bass, 0.9 * vel);
      return;
    }

    if (note.voice === 'harp') {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, startTime);
      g.gain.linearRampToValueAtTime(0.14 * vel, startTime + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, startTime + Math.max(0.25, durSec * 1.1));
      osc.connect(g);
      g.connect(this.synthGain);
      if (this.reverbSend && !this.synthSilenced) g.connect(this.reverbSend);
      osc.start(startTime);
      osc.stop(startTime + Math.max(0.28, durSec * 1.1) + 0.02);
      this.virtualBeatEnergy.high = Math.max(this.virtualBeatEnergy.high, 0.7 * vel);
      return;
    }

    if (note.voice === 'bass') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, startTime);

      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(freq * 4.5, startTime);
      filt.frequency.exponentialRampToValueAtTime(
        Math.max(85, freq * 1.4),
        startTime + Math.min(0.25, durSec)
      );

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, startTime);
      g.gain.linearRampToValueAtTime(0.22 * vel, startTime + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, startTime + durSec * 0.96);

      osc.connect(filt);
      filt.connect(g);
      g.connect(this.synthGain);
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
        g.gain.linearRampToValueAtTime(0.065 * vel, startTime + atk);
        g.gain.exponentialRampToValueAtTime(0.001, startTime + durSec);

        osc.connect(filt);
        filt.connect(g);
        g.connect(this.synthGain);
        if (this.reverbSend && !this.synthSilenced) g.connect(this.reverbSend);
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
      g.gain.linearRampToValueAtTime(0.13 * vel, startTime + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, startTime + durSec * 0.9);

      osc.connect(g);
      g.connect(this.synthGain);
      if (this.reverbSend && !this.synthSilenced) g.connect(this.reverbSend);
      osc.start(startTime);
      osc.stop(startTime + durSec + 0.02);
      this.virtualBeatEnergy.high = Math.max(this.virtualBeatEnergy.high, 0.65 * vel);
      return;
    }

    // Lead voice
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
      g.connect(this.synthGain);
      if (this.reverbSend && !this.synthSilenced) g.connect(this.reverbSend);
      osc.start(startTime);
      osc.stop(startTime + durSec + 0.03);
    }
    this.virtualBeatEnergy.mid = Math.max(this.virtualBeatEnergy.mid, 0.8 * vel);
  }

  private scheduleDrumHit(hit: DrumHit, startTime: number): void {
    if (!this.ctx || !this.synthGain) return;
    const vel = hit.velocity ?? 0.7;
    if (hit.type === 'kick') {
      this.virtualBeatEnergy.bass = Math.max(this.virtualBeatEnergy.bass, 0.95 * vel);
    } else if (hit.type === 'snare') {
      this.virtualBeatEnergy.mid = Math.max(this.virtualBeatEnergy.mid, 0.85 * vel);
    } else {
      this.virtualBeatEnergy.high = Math.max(this.virtualBeatEnergy.high, (hit.type === 'crash' ? 0.95 : 0.6) * vel);
    }
    if (this.synthSilenced) return;

    if (hit.type === 'kick') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, startTime);
      osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.14);
      g.gain.setValueAtTime(0.45 * vel, startTime);
      g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.24);
      osc.connect(g);
      g.connect(this.synthGain);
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
      og.connect(this.synthGain);
      osc.start(startTime);
      osc.stop(startTime + 0.12);

      if (this.noiseBuffer) {
        const nSrc = this.ctx.createBufferSource();
        nSrc.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'highpass';
        filt.frequency.value = 1100;
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.22 * vel, startTime);
        ng.gain.exponentialRampToValueAtTime(0.001, startTime + 0.16);
        nSrc.connect(filt);
        filt.connect(ng);
        ng.connect(this.synthGain);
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
      ng.gain.setValueAtTime(0.08 * vel, startTime);
      ng.gain.exponentialRampToValueAtTime(0.001, startTime + 0.055);
      nSrc.connect(filt);
      filt.connect(ng);
      ng.connect(this.synthGain);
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
      ng.gain.setValueAtTime(0.18 * vel, startTime);
      ng.gain.exponentialRampToValueAtTime(0.001, startTime + 0.95);
      nSrc.connect(filt);
      filt.connect(ng);
      ng.connect(this.synthGain);
      if (this.reverbSend && !this.synthSilenced) ng.connect(this.reverbSend);
      nSrc.start(startTime);
      nSrc.stop(startTime + 0.98);
      this.virtualBeatEnergy.high = Math.max(this.virtualBeatEnergy.high, 0.95 * vel);
    }
  }

  getAudioEnergy(dt: number): AudioEnergy {
    this.virtualBeatEnergy.bass = Math.max(0, this.virtualBeatEnergy.bass - dt * 3.2);
    this.virtualBeatEnergy.mid = Math.max(0, this.virtualBeatEnergy.mid - dt * 3.5);
    this.virtualBeatEnergy.high = Math.max(0, this.virtualBeatEnergy.high - dt * 4.2);
    if (this.bassOnsetCooldown > 0) {
      this.bassOnsetCooldown = Math.max(0, this.bassOnsetCooldown - dt);
    }

    const filePlaying = this.getAudioFileStatus().playing;

    if (this.analyser && this.freqData && !this.muted && (this.isPlaying || filePlaying)) {
      this.analyser.getByteFrequencyData(this.freqData);
      let b = 0;
      let m = 0;
      let h = 0;
      for (let i = 0; i < 8; i++) b += this.freqData[i];
      for (let i = 8; i < 32; i++) m += this.freqData[i];
      for (let i = 32; i < 80; i++) h += this.freqData[i];
      const bass = Math.max(this.virtualBeatEnergy.bass, b / (8 * 255));
      const mid = Math.max(this.virtualBeatEnergy.mid, m / (24 * 255));
      const high = Math.max(this.virtualBeatEnergy.high, h / (48 * 255));

      const bassJump = bass - this.prevBassEnergy;
      this.prevBassEnergy = this.prevBassEnergy * 0.72 + bass * 0.28;
      const bassOnset = bassJump > 0.14 && bass > 0.56 && this.bassOnsetCooldown <= 0;
      if (bassOnset) this.bassOnsetCooldown = 0.26;

      return { bass, mid, high, overall: (bass + mid + high) / 3, bassOnset };
    }

    const { bass, mid, high } = this.virtualBeatEnergy;
    return { bass, mid, high, overall: (bass + mid + high) / 3, bassOnset: false };
  }
}
