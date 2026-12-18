export type YouTubePlaybackState =
  | 'unstarted'
  | 'ended'
  | 'playing'
  | 'paused'
  | 'buffering'
  | 'cued'
  | 'unavailable';

export interface YouTubeSyncCallbacks {
  onStateChange?: (state: YouTubePlaybackState) => void;
  onError?: (code: number) => void;
  onReady?: () => void;
}

interface YTPlayerInstance {
  loadVideoById(opts: { videoId: string; startSeconds?: number }): void;
  cueVideoById(opts: { videoId: string; startSeconds?: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  setVolume(volume: number): void;
  mute(): void;
  unMute(): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlaybackRate(): number;
  getPlayerState(): number;
  getIframe(): HTMLIFrameElement;
}

interface YTNamespace {
  Player: new (
    elementId: string,
    options: {
      width?: string | number;
      height?: string | number;
      host?: string;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { target: YTPlayerInstance; data: number }) => void;
        onError?: (event: { target: YTPlayerInstance; data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState?: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiLoadPromise: Promise<void> | null = null;

function ensureYouTubeIframeAPI(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve();
  }
  if (apiLoadPromise) return apiLoadPromise;

  apiLoadPromise = new Promise<void>((resolve) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prevReady) {
        try {
          prevReady();
        } catch {
          // ignore chained callback errors
        }
      }
      resolve();
    };

    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      tag.referrerPolicy = 'strict-origin-when-cross-origin';
      tag.onerror = () => resolve();
      document.head.appendChild(tag);
    }
  });

  return apiLoadPromise;
}

export class YouTubeSync {
  private hostId = '';
  private callbacks: YouTubeSyncCallbacks = {};
  private player: YTPlayerInstance | null = null;
  private ready = false;
  private initialized = false;

  private currentVideoId = '';
  private pendingLoad: { videoId: string; startSeconds: number; autoplay: boolean } | null = null;
  private pendingVolume = 72;
  private pendingMuted = false;

  private state: YouTubePlaybackState = 'unstarted';
  private stateChangedAtMs = 0;
  private playedOnce = false;
  private lastKnownTime = 0;
  private lastRawTime = 0;
  private lastInterpolatedTime = 0;
  private lastTimeAdvanceAtMs = 0;

  init(hostId: string, callbacks: YouTubeSyncCallbacks = {}): void {
    this.hostId = hostId;
    this.callbacks = callbacks;
    if (this.initialized) return;
    this.initialized = true;

    void ensureYouTubeIframeAPI().then(() => {
      this.createPlayer();
    });
  }

  private createPlayer(): void {
    if (this.player || !this.hostId) return;
    const hostEl = document.getElementById(this.hostId);
    if (!hostEl) return;

    const YT = window.YT;
    if (!YT || typeof YT.Player !== 'function') {
      this.state = 'unavailable';
      this.callbacks.onStateChange?.('unavailable');
      return;
    }

    const initialVideoId = this.pendingLoad?.videoId || this.currentVideoId || '__xQgvgZaLs';
    const startSec =
      this.pendingLoad?.startSeconds ?? (initialVideoId === '__xQgvgZaLs' ? 8 : 0);
    this.lastKnownTime = startSec;
    this.lastRawTime = startSec;
    this.lastInterpolatedTime = startSec;

    try {
      this.player = new YT.Player(this.hostId, {
        width: '100%',
        height: '100%',
        host: 'https://www.youtube-nocookie.com',
        videoId: initialVideoId,
        playerVars: {
          enablejsapi: 1,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          start: Math.floor(Math.max(0, startSec)),
          origin: window.location.origin,
        },
        events: {
          onReady: (evt) => {
            this.ready = true;
            this.hardenIframeAttributes(evt.target);
            this.applyAudioSettings();

            if (this.pendingLoad) {
              const req = this.pendingLoad;
              this.pendingLoad = null;
              if (req.autoplay) {
                this.loadAndPlay(req.videoId, req.startSeconds);
              } else {
                this.cueVideo(req.videoId, req.startSeconds);
              }
            }
            this.callbacks.onReady?.();
          },
          onStateChange: (evt) => {
            const nextState = this.mapStateCode(evt.data);
            this.state = nextState;
            this.stateChangedAtMs = performance.now();
            if (nextState === 'playing') {
              this.playedOnce = true;
              this.lastTimeAdvanceAtMs = performance.now();
            }
            this.callbacks.onStateChange?.(nextState);
          },
          onError: (evt) => {
            this.state = 'unavailable';
            this.callbacks.onError?.(evt.data);
            this.callbacks.onStateChange?.('unavailable');
          },
        },
      });

      this.hardenIframeAttributes(this.player);
    } catch {
      this.state = 'unavailable';
      this.callbacks.onStateChange?.('unavailable');
    }
  }

  private hardenIframeAttributes(playerOrTarget?: YTPlayerInstance | null): void {
    try {
      const iframe =
        playerOrTarget && typeof playerOrTarget.getIframe === 'function'
          ? playerOrTarget.getIframe()
          : (document.getElementById(this.hostId)?.querySelector('iframe') ??
            (document.getElementById(this.hostId) as HTMLIFrameElement | null));

      if (iframe && iframe.tagName === 'IFRAME') {
        iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        iframe.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
        iframe.setAttribute('allowfullscreen', '');
      }
    } catch {
      // ignore sandbox attribute read issues
    }
  }

  private mapStateCode(code: number): YouTubePlaybackState {
    switch (code) {
      case 0:
        return 'ended';
      case 1:
        return 'playing';
      case 2:
        return 'paused';
      case 3:
        return 'buffering';
      case 5:
        return 'cued';
      default:
        return 'unstarted';
    }
  }

  private applyAudioSettings(): void {
    if (!this.player || !this.ready) return;
    try {
      this.player.setVolume(this.pendingVolume);
      if (this.pendingMuted) this.player.mute();
      else this.player.unMute();
    } catch {
      // ignore postMessage errors while unloading
    }
  }

  loadAndPlay(videoId: string, startSeconds = 0): void {
    this.currentVideoId = videoId;
    this.lastKnownTime = startSeconds;
    this.lastRawTime = startSeconds;
    this.lastInterpolatedTime = startSeconds;
    if (!this.player || !this.ready) {
      this.pendingLoad = { videoId, startSeconds, autoplay: true };
      return;
    }
    this.pendingLoad = null;
    try {
      this.player.loadVideoById({ videoId, startSeconds });
      this.applyAudioSettings();
      this.player.playVideo();
    } catch {
      // ignore transient API load error
    }
  }

  cueVideo(videoId: string, startSeconds = 0): void {
    this.currentVideoId = videoId;
    this.lastKnownTime = startSeconds;
    this.lastRawTime = startSeconds;
    this.lastInterpolatedTime = startSeconds;
    if (!this.player || !this.ready) {
      this.pendingLoad = { videoId, startSeconds, autoplay: false };
      return;
    }
    this.pendingLoad = null;
    try {
      this.player.cueVideoById({ videoId, startSeconds });
      this.applyAudioSettings();
    } catch {
      // ignore transient API cue error
    }
  }

  play(): void {
    if (!this.player || !this.ready) return;
    try {
      this.player.playVideo();
    } catch {
      // ignore
    }
  }

  pause(): void {
    if (!this.player || !this.ready) return;
    try {
      this.player.pauseVideo();
    } catch {
      // ignore
    }
  }

  stop(): void {
    if (!this.player || !this.ready) return;
    try {
      this.player.stopVideo();
    } catch {
      // ignore
    }
  }

  setVolume(vol01: number): void {
    this.pendingVolume = Math.round(Math.max(0, Math.min(1, vol01)) * 100);
    this.applyAudioSettings();
  }

  setMuted(muted: boolean): void {
    this.pendingMuted = muted;
    this.applyAudioSettings();
  }

  getCurrentTime(): number {
    if (!this.player || !this.ready) return this.lastKnownTime;
    try {
      const t = this.player.getCurrentTime();
      if (Number.isFinite(t)) {
        if (Math.abs(t - this.lastRawTime) > 0.001) {
          if (Math.abs(t - this.lastInterpolatedTime) > 0.65) {
            this.lastInterpolatedTime = t;
          }
          this.lastRawTime = t;
          this.lastKnownTime = t;
          this.lastTimeAdvanceAtMs = performance.now();
        }
        return t;
      }
    } catch {
      // ignore
    }
    return this.lastKnownTime;
  }

  getInterpolatedTime(): number {
    const raw = this.getCurrentTime();
    const st = this.getState();
    if (!this.player || !this.ready || st !== 'playing') {
      this.lastInterpolatedTime = raw;
      return raw;
    }
    const now = performance.now();
    const sinceTickSec = Math.max(0, (now - this.lastTimeAdvanceAtMs) / 1000);
    const sincePlaySec = Math.max(0, (now - this.stateChangedAtMs) / 1000);
    const elapsedSec = Math.min(sinceTickSec, sincePlaySec);
    let rate = 1;
    try {
      const r = this.player.getPlaybackRate();
      if (Number.isFinite(r) && r > 0) rate = r;
    } catch {
      // ignore
    }
    let candidate = raw + Math.min(0.45, elapsedSec) * rate;
    if (candidate < this.lastInterpolatedTime && this.lastInterpolatedTime - raw < 0.45) {
      candidate = this.lastInterpolatedTime;
    }
    this.lastInterpolatedTime = candidate;
    return candidate;
  }

  getDuration(): number {
    if (!this.player || !this.ready) return 0;
    try {
      const d = this.player.getDuration();
      return Number.isFinite(d) ? d : 0;
    } catch {
      return 0;
    }
  }

  getState(): YouTubePlaybackState {
    if (this.player && this.ready) {
      try {
        const mapped = this.mapStateCode(this.player.getPlayerState());
        if (mapped !== this.state) {
          this.state = mapped;
          this.stateChangedAtMs = performance.now();
        }
      } catch {
        // ignore
      }
    }
    return this.state;
  }

  isActivelyPlaying(): boolean {
    const st = this.getState();
    if (st !== 'playing') return false;
    // Trigger getCurrentTime() to update lastTimeAdvanceAtMs if moving
    this.getCurrentTime();
    const now = performance.now();
    return now - this.lastTimeAdvanceAtMs < 1500 || now - this.stateChangedAtMs < 1500;
  }

  hasUserPlayedOnce(): boolean {
    return this.playedOnce;
  }

  getCurrentVideoId(): string {
    return this.currentVideoId;
  }
}
