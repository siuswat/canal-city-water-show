import { AudioEngine } from '../audio/AudioEngine';
import { YouTubeSync } from '../audio/YouTubeSync';
import { FountainEngine } from '../fountain/FountainEngine';
import { ShowDirector } from '../game/ShowDirector';
import { SHOWS } from '../game/shows';
import { CanalCityEnvironment } from '../scene/CanalCityEnvironment';
import {
  ArchMode,
  BANK_ORDER,
  CameraPreset,
  ChaseMode,
  CircleMode,
  COLOR_PALETTES,
  FanStyle,
  FormationId,
  FOUNTAIN_BANKS,
  GameMode,
  MusicSourceMode,
  PaletteId,
  ProjectionTheme,
  PunchPattern,
  ShowDefinition,
  SwingMode,
  TimeOfDay,
  TOTAL_NOZZLES,
  WiggleMode,
  YOUTUBE_PRESETS,
} from '../types/fountain';

interface PatternOption {
  value: string;
  label: string;
}

const CHANNEL_PATTERNS: Partial<Record<typeof BANK_ORDER[number], readonly PatternOption[]>> = {
  punch: [
    { value: 'volley', label: 'Volley' },
    { value: 'center-pair', label: 'Center Pair' },
    { value: 'sweep-lr', label: 'Sweep' },
    { value: 'alternate', label: 'Alternate' },
    { value: 'step', label: 'Step' },
  ],
  fan: [
    { value: 'dual', label: 'Dual Fan' },
    { value: 'sheet', label: 'V-Sheet' },
    { value: 'peacock', label: 'Peacock' },
  ],
  matrix: [
    { value: 'wave', label: 'Wave' },
    { value: 'ltr', label: 'L → R' },
    { value: 'rtl', label: 'R → L' },
    { value: 'center-out', label: 'Center' },
    { value: 'all', label: 'Sync' },
    { value: 'alternate', label: 'Stagger' },
  ],
  swing: [
    { value: 'whip', label: 'S-Whip' },
    { value: 'cross', label: 'Cross' },
    { value: 'fan', label: 'Fan' },
    { value: 'wave', label: 'Wave' },
    { value: 'manual', label: 'Manual' },
  ],
  arch: [
    { value: 'bridge', label: 'Bridge' },
    { value: 'sweep', label: 'Sweep' },
    { value: 'left', label: 'Left' },
    { value: 'right', label: 'Right' },
    { value: 'alternate', label: 'Alt' },
  ],
  wiggle: [
    { value: 'wave', label: 'Wave' },
    { value: 'mirror', label: 'Mirror' },
    { value: 'twist', label: 'Twist' },
  ],
  circle: [
    { value: 'crown', label: 'Crown' },
    { value: 'spin', label: 'Spin' },
    { value: 'spiral', label: 'Spiral' },
    { value: 'bloom', label: 'Bloom' },
  ],
};

const CHANNEL_SPEC_TAGS: Partial<Record<typeof BANK_ORDER[number], string>> = {
  ring: '12 Jets',
  geyser: '26m Spire',
  screen: 'Mist Veil',
};

interface DmxChannelUI {
  root: HTMLDivElement;
  track: HTMLDivElement;
  fill: HTMLDivElement;
  thumb: HTMLDivElement;
  pct: HTMLSpanElement;
  latchBtn: HTMLButtonElement;
  fireBtn: HTMLButtonElement;
  modeSelect?: HTMLSelectElement;
}

export interface ConsoleCallbacks {
  onSelectCamera: (preset: CameraPreset) => void;
  onCycleCamera: () => void;
  onSetTimeOfDay: (tod: TimeOfDay) => void;
}

export class ConsoleUI {
  private readonly director: ShowDirector;
  private readonly fountain: FountainEngine;
  private readonly env: CanalCityEnvironment;
  private readonly audio: AudioEngine;
  private readonly yt = new YouTubeSync();
  private readonly callbacks: ConsoleCallbacks;

  private dmxChannels: DmxChannelUI[] = [];
  private masterTrackEl!: HTMLDivElement;
  private masterFillEl!: HTMLDivElement;
  private masterThumbEl!: HTMLDivElement;
  private masterPctEl!: HTMLSpanElement;
  private surgeBtn!: HTMLButtonElement;

  private liveStatusEl!: HTMLElement;
  private showHudEl!: HTMLElement;
  private showSelectEl!: HTMLSelectElement;
  private hudShowTimeEl!: HTMLElement;
  private hudShowProgressFillEl!: HTMLDivElement;
  private takeoverBtn!: HTMLButtonElement;

  private controlDeckEl!: HTMLElement;
  private deckToggleBtn!: HTMLButtonElement;
  private mixerDrawerEl!: HTMLElement;
  private drawerToggleBtn!: HTMLButtonElement;
  private muteBtn!: HTMLButtonElement;
  private recBtn!: HTMLButtonElement;
  private playRecBtn!: HTMLButtonElement;
  private strobeBtn!: HTMLButtonElement;

  // Real Music & YouTube Sync Dock elements
  private screenBtn!: HTMLButtonElement;
  private paAnnounceBtn!: HTMLButtonElement;
  private paToastEl!: HTMLElement;
  private paToastTextEl!: HTMLElement;
  private paToastCloseBtn!: HTMLButtonElement;
  private paHideTimer: number | null = null;
  private paPendingAutoHide = false;
  private paReturnFocusEl: HTMLElement | null = null;

  private musicBtn!: HTMLButtonElement;
  private musicDockEl!: HTMLElement;
  private dockSizeBtn!: HTMLButtonElement;
  private closeMusicDockBtn!: HTMLButtonElement;
  private paneBuiltinEl!: HTMLElement;
  private paneYoutubeEl!: HTMLElement;
  private paneAudioFileEl!: HTMLElement;
  private ytPresetsEl!: HTMLElement;
  private ytUrlInput!: HTMLInputElement;
  private ytLoadBtn!: HTMLButtonElement;
  private ytStatusEl!: HTMLElement;
  private audioFileInput!: HTMLInputElement;
  private mp3PlayBtn!: HTMLButtonElement;
  private mp3PauseBtn!: HTMLButtonElement;
  private mp3StopBtn!: HTMLButtonElement;
  private autoDanceBtn!: HTMLButtonElement;
  private mp3NameEl!: HTMLElement;
  private mp3TimeEl!: HTMLElement;

  private welcomeDialog!: HTMLDialogElement;
  private guideDialog!: HTMLDialogElement;

  private sliderPressure!: HTMLInputElement;
  private sliderAim!: HTMLInputElement;
  private sliderChase!: HTMLInputElement;
  private sliderVolume!: HTMLInputElement;

  private selectedWelcomeShowId = SHOWS[0].id;
  private currentMusicSource: MusicSourceMode = 'youtube';
  private currentYtId = SHOWS[0].youtubeId;
  private ytBufferingStallSec = 0;
  private isDockCompact = false;
  private deckVisible = true;
  private climaxFlashTimer = 0;
  private activeQKey = false;
  private activeEKey = false;

  constructor(
    director: ShowDirector,
    fountain: FountainEngine,
    env: CanalCityEnvironment,
    audio: AudioEngine,
    callbacks: ConsoleCallbacks
  ) {
    this.director = director;
    this.fountain = fountain;
    this.env = env;
    this.audio = audio;
    this.callbacks = callbacks;

    this.queryDom();
    this.buildDynamicContent();
    this.setupModernWebGuidanceFallbacks();
    this.bindEvents();
    this.syncAllSliders();
    this.refreshModeLayout();

    // Default to Real YouTube track audio (silent electronic synth)
    this.audio.setSynthSilenced(true);
    this.yt.setVolume(this.audio.getMasterVolume());
    this.yt.setMuted(this.audio.isMuted());
    this.yt.cueVideo(SHOWS[0].youtubeId, SHOWS[0].youtubeStartSec);
    this.yt.init('yt-player-host', {
      onReady: () => {
        this.ytStatusEl.textContent = 'Ready · Real YouTube Track';
      },
      onError: () => {
        this.ytStatusEl.textContent = 'YouTube unavailable here · Use MP3 or Offline Synth';
      },
    });
    this.ytUrlInput.value = `https://www.youtube.com/watch?v=${this.currentYtId}`;

    // Open atmospheric Welcome dialog on initial load
    this.welcomeDialog.showModal();
  }

  private queryDom(): void {
    this.liveStatusEl = document.getElementById('live-status')!;
    this.showHudEl = document.getElementById('show-hud')!;
    this.showSelectEl = document.getElementById('show-select') as HTMLSelectElement;
    this.hudShowTimeEl = document.getElementById('hud-show-time')!;
    this.hudShowProgressFillEl = document.getElementById('hud-show-progress-fill') as HTMLDivElement;
    this.takeoverBtn = document.getElementById('takeover-btn') as HTMLButtonElement;

    this.controlDeckEl = document.getElementById('control-deck')!;
    this.deckToggleBtn = document.getElementById('deck-toggle-btn') as HTMLButtonElement;
    this.mixerDrawerEl = document.getElementById('mixer-drawer')!;
    this.drawerToggleBtn = document.getElementById('drawer-toggle-btn') as HTMLButtonElement;
    this.muteBtn = document.getElementById('mute-btn') as HTMLButtonElement;
    this.recBtn = document.getElementById('rec-btn') as HTMLButtonElement;
    this.playRecBtn = document.getElementById('play-rec-btn') as HTMLButtonElement;
    this.strobeBtn = document.getElementById('strobe-btn') as HTMLButtonElement;

    this.screenBtn = document.getElementById('screen-btn') as HTMLButtonElement;
    this.paAnnounceBtn = document.getElementById('pa-announce-btn') as HTMLButtonElement;
    this.paToastEl = document.getElementById('pa-toast')!;
    this.paToastTextEl = document.getElementById('pa-toast-text')!;
    this.paToastCloseBtn = document.getElementById('pa-toast-close') as HTMLButtonElement;
    this.musicBtn = document.getElementById('music-btn') as HTMLButtonElement;
    this.musicDockEl = document.getElementById('music-dock')!;
    this.dockSizeBtn = document.getElementById('dock-size-btn') as HTMLButtonElement;
    this.closeMusicDockBtn = document.getElementById('close-music-dock-btn') as HTMLButtonElement;
    this.paneBuiltinEl = document.getElementById('pane-builtin')!;
    this.paneYoutubeEl = document.getElementById('pane-youtube')!;
    this.paneAudioFileEl = document.getElementById('pane-audiofile')!;
    this.ytPresetsEl = document.getElementById('yt-presets')!;
    this.ytUrlInput = document.getElementById('yt-url-input') as HTMLInputElement;
    this.ytLoadBtn = document.getElementById('yt-load-btn') as HTMLButtonElement;
    this.ytStatusEl = document.getElementById('yt-status')!;
    this.audioFileInput = document.getElementById('audio-file-input') as HTMLInputElement;
    this.mp3PlayBtn = document.getElementById('mp3-play-btn') as HTMLButtonElement;
    this.mp3PauseBtn = document.getElementById('mp3-pause-btn') as HTMLButtonElement;
    this.mp3StopBtn = document.getElementById('mp3-stop-btn') as HTMLButtonElement;
    this.autoDanceBtn = document.getElementById('auto-dance-btn') as HTMLButtonElement;
    this.mp3NameEl = document.getElementById('mp3-name')!;
    this.mp3TimeEl = document.getElementById('mp3-time')!;

    this.welcomeDialog = document.getElementById('welcome-dialog') as HTMLDialogElement;
    this.guideDialog = document.getElementById('guide-dialog') as HTMLDialogElement;

    this.sliderPressure = document.getElementById('slider-pressure') as HTMLInputElement;
    this.sliderAim = document.getElementById('slider-aim') as HTMLInputElement;
    this.sliderChase = document.getElementById('slider-chase') as HTMLInputElement;
    this.sliderVolume = document.getElementById('slider-volume') as HTMLInputElement;
  }

  private buildDynamicContent(): void {
    // Populate Show selector in top bar & Welcome show cards
    const welcomeShowsEl = document.getElementById('welcome-shows')!;
    for (const s of SHOWS) {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = `${s.title} (${s.bpm} BPM)`;
      this.showSelectEl.appendChild(opt);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'show-card';
      card.dataset.showId = s.id;
      card.setAttribute('aria-pressed', String(s.id === this.selectedWelcomeShowId));
      card.innerHTML = `
        <div class="show-card-top">
          <span class="show-card-title">${s.title}</span>
          <span class="show-card-meta">${s.bpm} BPM · ${s.difficulty}</span>
        </div>
        <span class="show-card-sub">${s.subtitle}</span>
        <span class="show-card-desc">${s.description}</span>
      `;
      card.addEventListener('click', () => {
        this.selectedWelcomeShowId = s.id;
        this.showSelectEl.value = s.id;
        welcomeShowsEl.querySelectorAll('.show-card').forEach((el) => {
          el.setAttribute('aria-pressed', String((el as HTMLElement).dataset.showId === s.id));
        });
      });
      welcomeShowsEl.appendChild(card);
    }

    // Build YouTube preset buttons inside Music Sync dock
    YOUTUBE_PRESETS.forEach((preset, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pill-btn';
      btn.dataset.ytId = preset.id;
      btn.title = preset.title;
      btn.textContent = preset.label;
      btn.setAttribute('aria-pressed', String(idx === 0));
      btn.addEventListener('click', () => {
        this.switchMusicSource('youtube');
        this.loadYouTubeVideo(preset.id, preset.id === '__xQgvgZaLs' ? 7 : 0, true);
      });
      this.ytPresetsEl.appendChild(btn);
    });

    // Build 10-Channel DMX Fountain Fader Desk + Master/Surge Strip
    const dmxDesk = document.getElementById('dmx-desk')!;
    const compactNames = ['Punch', 'Fans', 'Matrix', 'Swing', 'Ring', 'Geyser', 'Screen', 'Arches', 'Wiggle', 'Circle'];

    const attachVerticalFader = (
      track: HTMLDivElement,
      onNormalized: (norm: number) => void,
      onDoubleClick?: () => void,
      onStep?: (delta: number) => void
    ) => {
      const computeFromPointer = (clientY: number) => {
        const rect = track.getBoundingClientRect();
        if (rect.height <= 0) return 0;
        return Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
      };
      let dragging = false;
      track.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        dragging = true;
        track.setPointerCapture(e.pointerId);
        this.nudgeYouTubePlayIfWaiting();
        onNormalized(computeFromPointer(e.clientY));
      });
      track.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        onNormalized(computeFromPointer(e.clientY));
      });
      const stopDrag = () => {
        dragging = false;
      };
      track.addEventListener('pointerup', stopDrag);
      track.addEventListener('pointercancel', stopDrag);
      if (onDoubleClick) {
        track.addEventListener('dblclick', (e) => {
          e.preventDefault();
          onDoubleClick();
        });
      }
      if (onStep) {
        track.addEventListener('keydown', (e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            e.preventDefault();
            onStep(0.05);
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            e.preventDefault();
            onStep(-0.05);
          } else if (e.key === 'PageUp') {
            e.preventDefault();
            onStep(0.2);
          } else if (e.key === 'PageDown') {
            e.preventDefault();
            onStep(-0.2);
          }
        });
      }
    };

    for (let i = 0; i < FOUNTAIN_BANKS.length; i++) {
      const spec = FOUNTAIN_BANKS[i];
      const ch = document.createElement('div');
      ch.className = 'dmx-channel';
      ch.dataset.bank = spec.id;
      ch.style.setProperty('--ch-color', spec.defaultColor);

      const head = document.createElement('div');
      head.className = 'dmx-head';
      const nameEl = document.createElement('span');
      nameEl.className = 'dmx-name';
      nameEl.textContent = compactNames[i] ?? spec.shortName;
      nameEl.title = `${spec.name} (${spec.count} nozzles, key ${spec.key})`;
      const pctEl = document.createElement('span');
      pctEl.className = 'dmx-pct mono';
      pctEl.textContent = '0%';
      head.append(nameEl, pctEl);

      const track = document.createElement('div');
      track.className = 'dmx-fader-track';
      track.setAttribute('role', 'slider');
      track.tabIndex = 0;
      track.setAttribute('aria-valuemin', '0');
      track.setAttribute('aria-valuemax', '100');
      track.setAttribute('aria-valuenow', '0');
      track.setAttribute('aria-label', `${spec.name} height percent`);
      const fill = document.createElement('div');
      fill.className = 'dmx-fader-fill';
      const thumb = document.createElement('div');
      thumb.className = 'dmx-fader-thumb';
      track.append(fill, thumb);

      const setLevel = (level: number) => {
        const clamped = Math.max(0, Math.min(1, level));
        this.director.setManualBankLevel(spec.id, clamped);
        if (this.director.getMode() === 'sandbox') {
          this.refreshModeLayout();
        }
      };

      attachVerticalFader(
        track,
        setLevel,
        () => {
          const cur = this.director.getHUDState().manualLevels[i] ?? 0;
          setLevel(cur > 0.5 ? 0 : 1);
        },
        (delta) => {
          const cur = this.director.getHUDState().manualLevels[i] ?? 0;
          setLevel(cur + delta);
        }
      );

      ch.append(head, track);

      let modeSelect: HTMLSelectElement | undefined;
      const patternOptions = CHANNEL_PATTERNS[spec.id];
      if (patternOptions) {
        modeSelect = document.createElement('select');
        modeSelect.className = 'dmx-mode-select';
        modeSelect.setAttribute('aria-label', `${spec.name} pattern`);
        for (const optDef of patternOptions) {
          const opt = document.createElement('option');
          opt.value = optDef.value;
          opt.textContent = optDef.label;
          modeSelect.appendChild(opt);
        }
        modeSelect.addEventListener('change', () => {
          const val = modeSelect!.value;
          if (spec.id === 'punch') {
            this.director.setPunchPattern(val as PunchPattern);
            this.syncPunchButtons(val as PunchPattern);
          } else if (spec.id === 'fan') {
            this.director.setFanStyle(val as FanStyle);
            this.syncFanButtons(val as FanStyle);
          } else if (spec.id === 'matrix') {
            this.director.setChaseMode(val as ChaseMode);
            this.syncChaseButtons(val as ChaseMode);
          } else if (spec.id === 'swing') {
            this.director.setSwingMode(val as SwingMode);
            this.syncSwingButtons(val as SwingMode);
          } else if (spec.id === 'arch') {
            this.director.setArchMode(val as ArchMode);
            this.syncArchButtons(val as ArchMode);
          } else if (spec.id === 'wiggle') {
            this.director.setWiggleMode(val as WiggleMode);
            this.syncWiggleButtons(val as WiggleMode);
          } else if (spec.id === 'circle') {
            this.director.setCircleMode(val as CircleMode);
            this.syncCircleButtons(val as CircleMode);
          }
        });
        ch.appendChild(modeSelect);
      } else {
        const tag = document.createElement('div');
        tag.className = 'dmx-spec-tag';
        tag.textContent = CHANNEL_SPEC_TAGS[spec.id] ?? `${spec.count} Jets`;
        ch.appendChild(tag);
      }

      const actions = document.createElement('div');
      actions.className = 'dmx-actions';
      const latchBtn = document.createElement('button');
      latchBtn.type = 'button';
      latchBtn.className = 'dmx-latch-btn';
      latchBtn.textContent = 'ON';
      latchBtn.setAttribute('aria-pressed', 'false');
      latchBtn.title = `Toggle ${spec.name} on/off at last height`;
      latchBtn.addEventListener('click', () => {
        this.nudgeYouTubePlayIfWaiting();
        this.director.toggleBankLatch(spec.id);
        this.refreshModeLayout();
      });

      const fireBtn = document.createElement('button');
      fireBtn.type = 'button';
      fireBtn.className = 'dmx-fire-btn';
      fireBtn.textContent = 'FIRE';
      fireBtn.title = `Momentary full-pressure pulse for ${spec.name} (key ${spec.key})`;
      fireBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        fireBtn.setPointerCapture(e.pointerId);
        fireBtn.classList.add('active');
        this.nudgeYouTubePlayIfWaiting();
        this.director.pulseBankDown(spec.id);
      });
      const releaseFire = () => {
        fireBtn.classList.remove('active');
        this.director.pulseBankUp(spec.id);
      };
      fireBtn.addEventListener('pointerup', releaseFire);
      fireBtn.addEventListener('pointercancel', releaseFire);

      actions.append(latchBtn, fireBtn);
      ch.appendChild(actions);
      dmxDesk.appendChild(ch);

      this.dmxChannels.push({ root: ch, track, fill, thumb, pct: pctEl, latchBtn, fireBtn, modeSelect });
    }

    // 11th strip: Master Pressure Fader + Surge / All Off
    const masterCh = document.createElement('div');
    masterCh.className = 'dmx-master-channel';
    const masterHead = document.createElement('div');
    masterHead.className = 'dmx-head';
    const masterName = document.createElement('span');
    masterName.className = 'dmx-name';
    masterName.textContent = 'Master';
    this.masterPctEl = document.createElement('span');
    this.masterPctEl.className = 'dmx-pct mono';
    this.masterPctEl.textContent = '100%';
    masterHead.append(masterName, this.masterPctEl);

    this.masterTrackEl = document.createElement('div');
    this.masterTrackEl.className = 'dmx-fader-track';
    this.masterTrackEl.setAttribute('role', 'slider');
    this.masterTrackEl.tabIndex = 0;
    this.masterTrackEl.setAttribute('aria-valuemin', '25');
    this.masterTrackEl.setAttribute('aria-valuemax', '135');
    this.masterTrackEl.setAttribute('aria-valuenow', '100');
    this.masterTrackEl.setAttribute('aria-label', 'Master pressure percent');
    this.masterFillEl = document.createElement('div');
    this.masterFillEl.className = 'dmx-fader-fill';
    this.masterThumbEl = document.createElement('div');
    this.masterThumbEl.className = 'dmx-fader-thumb';
    this.masterTrackEl.append(this.masterFillEl, this.masterThumbEl);

    const setMasterPct = (pctVal: number) => {
      const clamped = Math.round(Math.max(25, Math.min(135, pctVal)));
      this.fountain.setMasterPressure(clamped / 100);
      this.sliderPressure.value = String(clamped);
      this.sliderPressure.style.setProperty('--control-value', String(clamped));
      this.sliderPressure.setAttribute('aria-valuetext', `${clamped} percent`);
      document.getElementById('out-pressure')!.textContent = `${clamped}%`;
    };
    attachVerticalFader(
      this.masterTrackEl,
      (norm) => setMasterPct(25 + norm * 110),
      () => setMasterPct(100),
      (delta) => setMasterPct(this.fountain.getMasterPressure() * 100 + delta * 100)
    );

    const masterActions = document.createElement('div');
    masterActions.className = 'dmx-master-actions';
    this.surgeBtn = document.createElement('button');
    this.surgeBtn.type = 'button';
    this.surgeBtn.className = 'dmx-surge-btn';
    this.surgeBtn.textContent = 'SURGE';
    this.surgeBtn.title = `Climax Surge (All ${TOTAL_NOZZLES} nozzles, Spacebar)`;
    this.surgeBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.nudgeYouTubePlayIfWaiting();
      this.triggerClimaxUI();
    });

    const stopBtn = document.createElement('button');
    stopBtn.type = 'button';
    stopBtn.className = 'dmx-stop-btn';
    stopBtn.textContent = 'ALL OFF';
    stopBtn.title = 'Close all valves and zero all faders';
    stopBtn.addEventListener('click', () => {
      this.director.applyFormation('stop');
      this.announce('All fountain valves closed');
    });

    masterActions.append(this.surgeBtn, stopBtn);
    masterCh.append(masterHead, this.masterTrackEl, masterActions);
    dmxDesk.appendChild(masterCh);

    // Palette Pills in Mixer Drawer
    const palWrap = document.getElementById('palette-pills')!;
    for (const pal of Object.values(COLOR_PALETTES)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pill-btn';
      btn.dataset.palette = pal.id;
      btn.setAttribute('aria-pressed', String(pal.id === 'hakata'));
      btn.innerHTML = `<span class="palette-swatch" style="background: linear-gradient(135deg, ${pal.colors[0]}, ${pal.colors[1]})"></span>${pal.name}`;
      btn.addEventListener('click', () => {
        this.director.setPalette(pal.id);
        this.syncPaletteButtons(pal.id);
        this.announce(`LED palette set to ${pal.name}`);
      });
      palWrap.appendChild(btn);
    }

    // Guide Modal Hardware Specifications
    const specsWrap = document.getElementById('guide-specs')!;
    for (const spec of FOUNTAIN_BANKS) {
      const row = document.createElement('div');
      row.className = 'spec-row';
      row.innerHTML = `
        <div class="spec-row-head">
          <span>[${spec.key}] ${spec.name} · ${spec.jpName}</span>
          <span class="mono" style="color:${spec.defaultColor}">${spec.count} units · ${spec.maxHeightMeters}m</span>
        </div>
        <p>${spec.description}</p>
      `;
      specsWrap.appendChild(row);
    }
  }

  private setupModernWebGuidanceFallbacks(): void {
    // 1. Focusgroup roving-tabindex fallback for role="toolbar"
    if (!('focusGroup' in HTMLElement.prototype)) {
      const bar = document.querySelector('.venue-toolbar') as HTMLElement | null;
      if (bar) {
        const items = Array.from(bar.querySelectorAll<HTMLButtonElement>('button'));
        items.forEach((b, i) => (b.tabIndex = i === 0 ? 0 : -1));
        bar.addEventListener('focusin', (e) => {
          const t = e.target as HTMLButtonElement;
          if (items.includes(t)) {
            items.forEach((b) => (b.tabIndex = b === t ? 0 : -1));
          }
        });
        bar.addEventListener('keydown', (e) => {
          const idx = items.indexOf(document.activeElement as HTMLButtonElement);
          if (idx === -1) return;
          let next = -1;
          if (e.key === 'ArrowRight') next = (idx + 1) % items.length;
          else if (e.key === 'ArrowLeft') next = (idx - 1 + items.length) % items.length;
          else if (e.key === 'Home') next = 0;
          else if (e.key === 'End') next = items.length - 1;
          if (next >= 0) {
            e.preventDefault();
            items[next].focus();
          }
        });
      }
    }

    // 2. Invoker commands fallback for Guide button
    if (!('commandForElement' in HTMLButtonElement.prototype)) {
      const guideBtn = document.getElementById('guide-btn')!;
      guideBtn.addEventListener('click', () => {
        if (!this.guideDialog.open) this.guideDialog.showModal();
      });
    }

    // 3. <dialog closedby="any"> fallback + returnValue reset on close
    const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[closedby="any"]');
    const needsClosedByFallback = !('closedBy' in HTMLDialogElement.prototype);
    const outside = (e: PointerEvent, d: HTMLDialogElement) => {
      const r = d.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    for (const d of dialogs) {
      d.addEventListener('close', () => {
        d.returnValue = '';
      });
      if (needsClosedByFallback) {
        let pressedOutside = false;
        d.addEventListener('pointerdown', (e) => {
          pressedOutside = outside(e, d);
        });
        d.addEventListener('pointerup', (e) => {
          if (pressedOutside && outside(e, d)) d.close();
        });
      }
    }
  }

  private bindEvents(): void {
    // Mode switcher
    document.querySelectorAll<HTMLButtonElement>('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.mode as GameMode;
        this.switchMode(mode);
      });
    });

    // Show select dropdown
    this.showSelectEl.addEventListener('change', () => {
      const id = this.showSelectEl.value;
      this.selectedWelcomeShowId = id;
      this.director.startMode('showcase', id);
      this.refreshModeLayout();
      this.syncControllerPills();
      this.syncShowMusic(this.director.getShow(), true);
      this.announce(`Started auto show ${this.director.getShow().title}`);
    });

    // Take Over Faders in Auto Show mode (preserve active YouTube/MP3 music and current jet levels!)
    this.takeoverBtn.addEventListener('click', () => {
      this.director.takeOverLiveControl();
      this.refreshModeLayout();
      this.syncControllerPills();
      this.announce('Took over live DMX faders while music keeps playing');
    });

    // Camera presets in toolbar
    document.querySelectorAll<HTMLButtonElement>('[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.dataset.cam as CameraPreset;
        this.callbacks.onSelectCamera(preset);
        this.syncCameraButtons(preset);
        this.announce(`Camera view switched to ${btn.textContent?.trim()}`);
      });
    });

    // Time of Day in toolbar
    document.querySelectorAll<HTMLButtonElement>('[data-tod]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tod = btn.dataset.tod as TimeOfDay;
        this.callbacks.onSetTimeOfDay(tod);
        this.syncTimeButtons(tod);
        this.announce(`Atmosphere switched to ${tod}`);
      });
    });

    // Music / YouTube dock toggle & compact/full switcher
    this.musicBtn.addEventListener('click', () => {
      const open = this.musicDockEl.hasAttribute('hidden');
      this.setMusicDockOpen(open, false);
    });
    this.dockSizeBtn.addEventListener('click', () => {
      this.setMusicDockCompact(!this.isDockCompact);
    });
    this.closeMusicDockBtn.addEventListener('click', () => {
      this.setMusicDockOpen(false, this.isDockCompact);
    });

    document.querySelectorAll<HTMLButtonElement>('[data-music-src]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const src = btn.dataset.musicSrc as MusicSourceMode;
        this.switchMusicSource(src);
      });
    });

    const handleYtInput = () => {
      const id = this.extractYouTubeId(this.ytUrlInput.value);
      if (id) {
        this.switchMusicSource('youtube');
        this.loadYouTubeVideo(id, id === '__xQgvgZaLs' ? 7 : 0, true);
      } else {
        this.announce('Invalid YouTube URL or 11-character video ID');
      }
    };
    this.ytLoadBtn.addEventListener('click', handleYtInput);
    this.ytUrlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleYtInput();
      }
    });

    // Custom MP3 / WAV uploader & transport
    this.audioFileInput.addEventListener('change', () => {
      const file = this.audioFileInput.files?.[0];
      if (!file) return;
      this.audio.loadAudioFile(file);
      this.switchMusicSource('audiofile');
      this.audio.playAudioFile();
      this.syncAudioFileButtons();
      this.announce(`Loaded audio file ${file.name}`);
    });

    this.mp3PlayBtn.addEventListener('click', () => {
      if (this.mp3PlayBtn.getAttribute('aria-disabled') === 'true') return;
      this.switchMusicSource('audiofile');
      this.audio.playAudioFile();
      this.syncAudioFileButtons();
    });

    this.mp3PauseBtn.addEventListener('click', () => {
      if (this.mp3PauseBtn.getAttribute('aria-disabled') === 'true') return;
      this.audio.pauseAudioFile();
      this.syncAudioFileButtons();
    });

    this.mp3StopBtn.addEventListener('click', () => {
      if (this.mp3StopBtn.getAttribute('aria-disabled') === 'true') return;
      this.audio.stopAudioFile();
      this.syncAudioFileButtons();
    });

    this.autoDanceBtn.addEventListener('click', () => {
      const next = !this.director.isAutoDanceEnabled();
      this.director.setAutoDanceEnabled(next);
      this.autoDanceBtn.setAttribute('aria-pressed', String(next));
      this.announce(next ? 'Auto-dance beat sync enabled' : 'Auto-dance beat sync disabled');
    });

    // Background projection screen toggle
    this.screenBtn.addEventListener('click', () => {
      const next = this.director.toggleProjectionScreen();
      this.syncPanoramaButtons(next);
      this.announce(next === 'off' ? 'Background screen turned off' : 'Background screen set to soft ambient');
    });

    // Top-right pre-show PA voice announcement button & toast dismissal
    this.paAnnounceBtn.addEventListener('click', () => {
      this.triggerShowStartAnnouncement();
    });

    this.paToastCloseBtn.addEventListener('click', () => {
      this.audio.stopAnnouncement();
      this.setPaButtonState(false);
      this.hidePaToast(true);
    });

    this.paToastEl.addEventListener('focusout', () => {
      queueMicrotask(() => {
        if (!this.paToastEl.contains(document.activeElement) && this.paPendingAutoHide) {
          this.hidePaToast(false);
        }
      });
    });

    this.paToastEl.addEventListener('toggle', (e) => {
      const te = e as Event & { newState?: string };
      if (te.newState === 'closed') {
        if (this.paHideTimer !== null) {
          window.clearTimeout(this.paHideTimer);
          this.paHideTimer = null;
        }
        this.paPendingAutoHide = false;
      }
    });

    // Mute toggle
    this.muteBtn.addEventListener('click', () => {
      this.toggleMuteUI();
    });

    // Bottom deck visibility toggle (Pads: On/Off)
    this.deckToggleBtn.addEventListener('click', () => {
      this.setDeckVisible(!this.deckVisible);
    });

    // Mixer drawer toggle
    this.drawerToggleBtn.addEventListener('click', () => {
      const open = this.mixerDrawerEl.hasAttribute('hidden');
      if (open) this.mixerDrawerEl.removeAttribute('hidden');
      else this.mixerDrawerEl.setAttribute('hidden', '');
      this.drawerToggleBtn.setAttribute('aria-expanded', String(open));
    });

    // Range sliders with Modern Web Guidance custom CSS prop sync
    this.bindSlider(this.sliderPressure, (val) => {
      this.fountain.setMasterPressure(val / 100);
      const txt = `${val}%`;
      document.getElementById('out-pressure')!.textContent = txt;
      this.sliderPressure.setAttribute('aria-valuetext', `${val} percent`);
    });

    this.bindSlider(this.sliderAim, (val) => {
      const norm = val / 100;
      this.director.setManualAim(norm);
      if (this.fountain.getSwingMode() !== 'manual') {
        this.director.setSwingMode('manual');
        this.syncSwingButtons('manual');
      }
      const deg = Math.round(norm * 45);
      document.getElementById('out-aim')!.textContent = `${deg}°`;
      this.sliderAim.setAttribute('aria-valuetext', `${deg} degrees`);
    });

    this.bindSlider(this.sliderChase, (val) => {
      const mult = val / 100;
      this.fountain.setChaseSpeed(mult);
      const txt = `${mult.toFixed(1)}x`;
      document.getElementById('out-chase')!.textContent = txt;
      this.sliderChase.setAttribute('aria-valuetext', `${mult.toFixed(1)}x speed`);
    });

    this.bindSlider(this.sliderVolume, (val) => {
      this.audio.ensureStarted();
      const vol = val / 100;
      this.audio.setMasterVolume(vol);
      this.yt.setVolume(vol);
      document.getElementById('out-volume')!.textContent = `${val}%`;
      this.sliderVolume.setAttribute('aria-valuetext', `${val} percent`);
    });

    // Fan nozzle style pills (V-Sheet, Peacock, Dual)
    document.querySelectorAll<HTMLButtonElement>('[data-fan]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const style = btn.dataset.fan as FanStyle;
        this.director.setFanStyle(style);
        this.syncFanButtons(style);
        this.announce(`Fan nozzles switched to ${btn.textContent?.trim()}`);
      });
    });

    // Punch shooter pattern pills
    document.querySelectorAll<HTMLButtonElement>('[data-punch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pattern = btn.dataset.punch as PunchPattern;
        this.director.setPunchPattern(pattern);
        this.syncPunchButtons(pattern);
        this.announce(`Punch shooter pattern set to ${btn.textContent?.trim()}`);
      });
    });

    // Side Long Arch mode pills
    document.querySelectorAll<HTMLButtonElement>('[data-arch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.arch as ArchMode;
        this.director.setArchMode(mode);
        this.syncArchButtons(mode);
        this.announce(`Side Long Arches set to ${btn.textContent?.trim()}`);
      });
    });

    // Wiggle Fan mode pills
    document.querySelectorAll<HTMLButtonElement>('[data-wiggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.wiggle as WiggleMode;
        this.director.setWiggleMode(mode);
        this.syncWiggleButtons(mode);
        this.announce(`Wiggle Fans set to ${btn.textContent?.trim()}`);
      });
    });

    // Circle Crown mode pills
    document.querySelectorAll<HTMLButtonElement>('[data-circle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.circle as CircleMode;
        this.director.setCircleMode(mode);
        this.syncCircleButtons(mode);
        this.announce(`Circle Crown set to ${btn.textContent?.trim()}`);
      });
    });

    // Swing Whip mode pills
    document.querySelectorAll<HTMLButtonElement>('[data-swing]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = btn.dataset.swing as SwingMode;
        this.director.setSwingMode(m);
        this.syncSwingButtons(m);
        this.announce(`Swing whips set to ${btn.textContent?.trim()}`);
      });
    });

    // Straight Matrix Chase mode pills
    document.querySelectorAll<HTMLButtonElement>('[data-chase]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = btn.dataset.chase as ChaseMode;
        this.director.setChaseMode(m);
        this.syncChaseButtons(m);
      });
    });

    // Aqua Panorama projection theme pills
    document.querySelectorAll<HTMLButtonElement>('[data-pano]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.pano as ProjectionTheme;
        this.director.setProjectionTheme(t);
        this.syncPanoramaButtons(t);
      });
    });

    // Strobe button
    this.strobeBtn.addEventListener('click', () => {
      const next = !this.fountain.getStrobe();
      this.fountain.setStrobe(next);
      this.strobeBtn.setAttribute('aria-pressed', String(next));
    });

    // Formation macros
    document.querySelectorAll<HTMLButtonElement>('[data-formation]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const f = btn.dataset.formation as FormationId;
        if (this.director.getMode() !== 'sandbox') {
          this.switchMode('sandbox', true);
        }
        this.director.applyFormation(f);
        this.syncControllerPills();
        this.announce(`Applied ${btn.textContent?.trim()} formation`);
      });
    });

    // Recorder & Replay buttons
    this.recBtn.addEventListener('click', () => {
      if (this.director.getMode() !== 'sandbox') this.switchMode('sandbox', true);
      const nowRec = this.director.toggleRecording();
      this.recBtn.setAttribute('aria-pressed', String(nowRec));
      this.recBtn.textContent = nowRec ? 'Stop Rec' : 'Record';
      this.playRecBtn.setAttribute('aria-disabled', String(!this.director.hasRecording()));
      this.announce(nowRec ? 'Recording fountain sequence' : 'Sequence saved');
    });

    this.playRecBtn.addEventListener('click', () => {
      if (this.playRecBtn.getAttribute('aria-disabled') === 'true') return;
      if (this.director.getMode() !== 'sandbox') this.switchMode('sandbox', true);
      const started = this.director.playRecording();
      this.playRecBtn.setAttribute('aria-pressed', String(started));
      this.announce(started ? 'Replaying recorded sequence' : 'No sequence recorded');
    });

    // Welcome Modal Actions
    document.getElementById('start-sandbox-btn')!.addEventListener('click', () => {
      this.welcomeDialog.close('sandbox');
      this.startFromWelcome('sandbox');
    });
    document.getElementById('start-showcase-btn')!.addEventListener('click', () => {
      this.welcomeDialog.close('showcase');
      this.startFromWelcome('showcase');
    });

    // Keyboard bindings (keys 1..9, 0 + Space)
    const keyToBankIdx = (key: string): number => {
      if (key >= '1' && key <= '9') return Number(key) - 1;
      if (key === '0') return 9;
      return -1;
    };

    window.addEventListener('keydown', (e) => {
      if (document.querySelector('dialog[open]')) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      const bankIdx = keyToBankIdx(e.key);
      if (bankIdx >= 0) {
        if (e.repeat) return;
        this.nudgeYouTubePlayIfWaiting();
        this.director.triggerBankDown(BANK_ORDER[bankIdx]);
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (e.repeat) return;
        this.nudgeYouTubePlayIfWaiting();
        this.triggerClimaxUI();
      } else if (e.key === 'q' || e.key === 'Q') {
        this.activeQKey = true;
      } else if (e.key === 'e' || e.key === 'E') {
        this.activeEKey = true;
      } else if ((e.key === 'v' || e.key === 'V') && !e.repeat) {
        this.callbacks.onCycleCamera();
      } else if ((e.key === 'h' || e.key === 'H') && !e.repeat) {
        this.setDeckVisible(!this.deckVisible);
      } else if ((e.key === 'm' || e.key === 'M') && !e.repeat) {
        this.toggleMuteUI();
      } else if ((e.key === 'a' || e.key === 'A') && !e.repeat) {
        this.triggerShowStartAnnouncement();
      }
    });

    window.addEventListener('keyup', (e) => {
      const bankIdx = keyToBankIdx(e.key);
      if (bankIdx >= 0) {
        this.director.triggerBankUp(BANK_ORDER[bankIdx]);
      } else if (e.key === 'q' || e.key === 'Q') {
        this.activeQKey = false;
      } else if (e.key === 'e' || e.key === 'E') {
        this.activeEKey = false;
      }
    });
  }

  private setMusicDockOpen(open: boolean, compact = this.isDockCompact): void {
    this.setMusicDockCompact(compact);
    if (open) {
      this.musicDockEl.removeAttribute('hidden');
    } else {
      this.musicDockEl.setAttribute('hidden', '');
    }
    this.musicBtn.setAttribute('aria-pressed', String(open));
    this.musicBtn.setAttribute('aria-expanded', String(open));
    this.announce(open ? 'Music and YouTube Sync dock opened' : 'Music and YouTube Sync dock closed');
  }

  private setMusicDockCompact(compact: boolean): void {
    this.isDockCompact = compact;
    this.musicDockEl.classList.toggle('compact', compact);
    this.dockSizeBtn.setAttribute('aria-pressed', String(compact));
    this.dockSizeBtn.textContent = compact ? 'Controls' : 'Compact';
  }

  private nudgeYouTubePlayIfWaiting(): void {
    if (this.currentMusicSource !== 'youtube' || !this.director.isRunning()) return;
    const st = this.yt.getState();
    if (st === 'cued' || st === 'unstarted' || st === 'paused') {
      this.yt.play();
    }
  }

  private syncShowMusic(show: ShowDefinition, autoplay: boolean): void {
    // Daytime shows (e.g. Ob-La-Di) switch the atmosphere to match the real recording
    if (show.timeOfDay) {
      this.callbacks.onSetTimeOfDay(show.timeOfDay);
      this.syncTimeButtons(show.timeOfDay);
    }
    if (this.currentMusicSource === 'youtube') {
      this.audio.setSynthSilenced(true);
      this.setMusicDockOpen(true, true);
      this.loadYouTubeVideo(show.youtubeId, show.youtubeStartSec, autoplay);
    } else if (this.currentMusicSource === 'builtin') {
      this.audio.setSynthSilenced(false);
    }
  }

  private switchMusicSource(src: MusicSourceMode): void {
    this.currentMusicSource = src;
    this.ytBufferingStallSec = 0;
    document.querySelectorAll<HTMLButtonElement>('[data-music-src]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.musicSrc === src));
    });

    this.paneBuiltinEl.toggleAttribute('hidden', src !== 'builtin');
    this.paneYoutubeEl.toggleAttribute('hidden', src !== 'youtube');
    this.paneAudioFileEl.toggleAttribute('hidden', src !== 'audiofile');

    if (src === 'builtin') {
      this.yt.pause();
      this.audio.pauseAudioFile();
      this.audio.setExternalClockTime(null, false);
      this.audio.setSynthSilenced(false);
    } else if (src === 'youtube') {
      this.audio.pauseAudioFile();
      this.audio.setSynthSilenced(true);
      if (this.director.isRunning()) {
        const show = this.director.getShow();
        this.loadYouTubeVideo(show.youtubeId, show.youtubeStartSec, true);
      } else if (!this.yt.getCurrentVideoId()) {
        this.loadYouTubeVideo(this.currentYtId, SHOWS[0].youtubeStartSec, false);
      }
    } else {
      this.yt.pause();
      this.audio.setExternalClockTime(null, false);
      this.audio.setSynthSilenced(true);
      this.syncAudioFileButtons();
    }

    this.announce(`Music source set to ${src}`);
  }

  private loadYouTubeVideo(videoId: string, startSeconds = 0, autoplay = true): void {
    this.currentYtId = videoId;
    this.ytBufferingStallSec = 0;
    if (autoplay) {
      this.yt.loadAndPlay(videoId, startSeconds);
    } else {
      this.yt.cueVideo(videoId, startSeconds);
    }
    document.querySelectorAll<HTMLButtonElement>('[data-yt-id]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.ytId === videoId));
    });
    this.ytUrlInput.value = `https://www.youtube.com/watch?v=${videoId}`;
    this.announce(`Loaded YouTube video ${videoId}`);
  }

  private extractYouTubeId(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
    try {
      const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      const u = new URL(normalized);
      const v = u.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      if (u.hostname.includes('youtu.be')) {
        const seg = u.pathname.split('/').filter(Boolean)[0];
        if (seg && /^[A-Za-z0-9_-]{11}$/.test(seg)) return seg;
      }
      const match = u.pathname.match(/\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/);
      if (match) return match[1];
    } catch {
      return null;
    }
    return null;
  }

  private formatAudioTime(sec: number): string {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const total = Math.floor(sec);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  private syncAudioFileButtons(): void {
    const st = this.audio.getAudioFileStatus();
    this.mp3NameEl.textContent = st.loaded ? st.name : 'No audio loaded';
    this.mp3TimeEl.textContent = `${this.formatAudioTime(st.currentTime)} / ${this.formatAudioTime(st.duration)}`;
    this.mp3PlayBtn.setAttribute('aria-disabled', String(!st.loaded));
    this.mp3PauseBtn.setAttribute('aria-disabled', String(!st.loaded || !st.playing));
    this.mp3StopBtn.setAttribute('aria-disabled', String(!st.loaded));
    this.mp3PlayBtn.setAttribute('aria-pressed', String(st.loaded && st.playing));
    this.autoDanceBtn.setAttribute('aria-pressed', String(this.director.isAutoDanceEnabled()));
  }

  private bindSlider(slider: HTMLInputElement, onInput: (val: number) => void): void {
    const sync = () => {
      slider.style.setProperty('--attr-min', slider.min || '0');
      slider.style.setProperty('--attr-max', slider.max || '100');
      slider.style.setProperty('--control-value', slider.value);
    };
    slider.addEventListener('input', () => {
      sync();
      onInput(Number(slider.value));
    });
    sync();
  }

  private syncAllSliders(): void {
    for (const s of [this.sliderPressure, this.sliderAim, this.sliderChase, this.sliderVolume]) {
      s.style.setProperty('--attr-min', s.min || '0');
      s.style.setProperty('--attr-max', s.max || '100');
      s.style.setProperty('--control-value', s.value);
    }
  }

  private setDeckVisible(visible: boolean): void {
    this.deckVisible = visible;
    this.controlDeckEl.toggleAttribute('hidden', !visible);
    if (!visible) {
      this.mixerDrawerEl.setAttribute('hidden', '');
      this.drawerToggleBtn.setAttribute('aria-expanded', 'false');
    }
    this.deckToggleBtn.setAttribute('aria-pressed', String(visible));
    this.deckToggleBtn.textContent = visible ? 'Desk: On' : 'Desk: Off';
    this.announce(visible ? 'Bottom DMX fader desk shown' : 'Bottom DMX fader desk hidden for unobstructed view');
  }

  private startFromWelcome(mode: GameMode): void {
    this.showSelectEl.value = this.selectedWelcomeShowId;
    this.director.startMode(mode, this.selectedWelcomeShowId);
    this.refreshModeLayout();
    if (mode !== 'sandbox') {
      this.syncShowMusic(this.director.getShow(), true);
    }
    this.syncControllerPills();
  }

  switchMode(mode: GameMode, preserveAudio = false): void {
    this.director.startMode(mode, this.showSelectEl.value);
    this.refreshModeLayout();
    this.syncControllerPills();

    if (mode === 'sandbox') {
      if (!preserveAudio && this.currentMusicSource === 'youtube') {
        this.yt.pause();
        this.audio.setExternalClockTime(null, false);
      }
    } else {
      this.syncShowMusic(this.director.getShow(), true);
    }
    this.announce(`Switched to ${mode} mode`);
  }

  private syncControllerPills(): void {
    this.syncPaletteButtons(this.fountain.getPalette().id);
    this.syncPanoramaButtons(this.env.panorama.getTheme());
    this.syncFanButtons(this.fountain.getFanStyle());
    this.syncPunchButtons(this.fountain.getPunchPattern());
    this.syncArchButtons(this.fountain.getArchMode());
    this.syncWiggleButtons(this.fountain.getWiggleMode());
    this.syncCircleButtons(this.fountain.getCircleMode());
    this.syncSwingButtons(this.fountain.getSwingMode());
    this.syncChaseButtons(this.fountain.getChaseMode());
    this.strobeBtn.setAttribute('aria-pressed', String(this.fountain.getStrobe()));
  }

  private refreshModeLayout(): void {
    const mode = this.director.getMode();
    document.querySelectorAll<HTMLButtonElement>('.mode-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode));
    });

    if (mode === 'sandbox') {
      this.showHudEl.setAttribute('hidden', '');
      this.takeoverBtn.setAttribute('hidden', '');
    } else {
      this.showHudEl.removeAttribute('hidden');
      this.takeoverBtn.removeAttribute('hidden');
      this.mixerDrawerEl.setAttribute('hidden', '');
      this.drawerToggleBtn.setAttribute('aria-expanded', 'false');
    }
  }

  private triggerClimaxUI(): void {
    this.climaxFlashTimer = 0.45;
    this.director.triggerClimax();
  }

  private toggleMuteUI(): void {
    this.audio.ensureStarted();
    const nextMuted = !this.audio.isMuted();
    this.audio.setMuted(nextMuted);
    this.yt.setMuted(nextMuted);
    this.muteBtn.setAttribute('aria-pressed', String(nextMuted));
    this.muteBtn.textContent = nextMuted ? 'Muted' : 'Sound On';
    if (nextMuted) {
      this.setPaButtonState(false);
    }
    this.announce(nextMuted ? 'Audio muted' : 'Audio unmuted');
  }

  private setPaButtonState(active: boolean): void {
    this.paAnnounceBtn.setAttribute('aria-pressed', String(active));
    const labelEl = this.paAnnounceBtn.querySelector('.pa-label');
    if (labelEl) {
      labelEl.textContent = active ? 'Announcing…' : 'Show Start PA';
    }
  }

  private triggerShowStartAnnouncement(): void {
    if (this.audio.isAnnouncementPlaying()) {
      this.audio.stopAnnouncement();
      this.setPaButtonState(false);
      this.hidePaToast(false);
      this.announce('Pre-show announcement stopped');
      return;
    }

    this.paReturnFocusEl =
      document.activeElement instanceof HTMLElement ? document.activeElement : this.paAnnounceBtn;

    const res = this.audio.playShowStartAnnouncement(() => {
      this.onAnnouncementFinished();
    });

    this.setPaButtonState(true);
    this.env.panorama.setBanner('SHOW STARTING SOON', 'Canal City Hakata · Sun Plaza Stage', 6.5);

    const visibleText = res.muted
      ? `${res.text} (Audio muted — click Sound On to hear voice)`
      : res.text;

    if (!document.querySelector('dialog[open]')) {
      this.showPaToast(visibleText);
    }

    const ariaDoc = document as Document & { ariaNotify?: (msg: string) => void };
    if (typeof ariaDoc.ariaNotify === 'function') {
      ariaDoc.ariaNotify(visibleText);
    } else {
      this.announce(visibleText);
    }
  }

  private showPaToast(text: string): void {
    if (this.paHideTimer !== null) {
      window.clearTimeout(this.paHideTimer);
      this.paHideTimer = null;
    }
    this.paPendingAutoHide = false;
    this.paToastTextEl.textContent = text;

    if (typeof this.paToastEl.showPopover === 'function') {
      if (!this.paToastEl.matches(':popover-open')) {
        try {
          this.paToastEl.showPopover();
        } catch {
          this.paToastEl.classList.add('is-open');
        }
      }
    } else {
      this.paToastEl.classList.add('is-open');
    }
  }

  private hidePaToast(restoreFocus: boolean): void {
    if (this.paHideTimer !== null) {
      window.clearTimeout(this.paHideTimer);
      this.paHideTimer = null;
    }
    this.paPendingAutoHide = false;
    const hadFocus = this.paToastEl.contains(document.activeElement);

    if (typeof this.paToastEl.hidePopover === 'function') {
      if (this.paToastEl.matches(':popover-open')) {
        try {
          this.paToastEl.hidePopover();
        } catch {
          // Ignore already-closed errors
        }
      }
    }
    this.paToastEl.classList.remove('is-open');

    if ((restoreFocus || hadFocus) && this.paReturnFocusEl?.isConnected) {
      this.paReturnFocusEl.focus();
    }
  }

  private onAnnouncementFinished(): void {
    this.setPaButtonState(false);
    if (this.paHideTimer !== null) {
      window.clearTimeout(this.paHideTimer);
    }
    this.paHideTimer = window.setTimeout(() => {
      this.paHideTimer = null;
      if (this.paToastEl.contains(document.activeElement)) {
        this.paPendingAutoHide = true;
      } else {
        this.hidePaToast(false);
      }
    }, 1400);
  }

  syncCameraButtons(preset: CameraPreset): void {
    document.querySelectorAll<HTMLButtonElement>('[data-cam]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.cam === preset));
    });
  }

  syncTimeButtons(tod: TimeOfDay): void {
    document.querySelectorAll<HTMLButtonElement>('[data-tod]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.tod === tod));
    });
  }

  private syncPaletteButtons(id: PaletteId): void {
    document.querySelectorAll<HTMLButtonElement>('[data-palette]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.palette === id));
    });
  }

  private syncFanButtons(style: FanStyle): void {
    document.querySelectorAll<HTMLButtonElement>('[data-fan]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.fan === style));
    });
  }

  private syncPunchButtons(pattern: PunchPattern): void {
    document.querySelectorAll<HTMLButtonElement>('[data-punch]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.punch === pattern));
    });
  }

  private syncArchButtons(mode: ArchMode): void {
    document.querySelectorAll<HTMLButtonElement>('[data-arch]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.arch === mode));
    });
  }

  private syncWiggleButtons(mode: WiggleMode): void {
    document.querySelectorAll<HTMLButtonElement>('[data-wiggle]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.wiggle === mode));
    });
  }

  private syncCircleButtons(mode: CircleMode): void {
    document.querySelectorAll<HTMLButtonElement>('[data-circle]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.circle === mode));
    });
  }

  private syncSwingButtons(mode: SwingMode): void {
    document.querySelectorAll<HTMLButtonElement>('[data-swing]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.swing === mode));
    });
  }

  private syncChaseButtons(mode: ChaseMode): void {
    document.querySelectorAll<HTMLButtonElement>('[data-chase]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.chase === mode));
    });
  }

  private syncPanoramaButtons(theme: ProjectionTheme): void {
    document.querySelectorAll<HTMLButtonElement>('[data-pano]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.pano === theme));
    });
    const on = theme !== 'off';
    this.screenBtn.setAttribute('aria-pressed', String(on));
    this.screenBtn.textContent = on ? 'Screen: Soft' : 'Screen: Off';
  }

  private announce(msg: string): void {
    this.liveStatusEl.textContent = msg;
  }

  update(dt: number): void {
    // Handle Q / E smooth manual Swing Whip aim steering
    if (this.activeQKey || this.activeEKey) {
      const dir = (this.activeEKey ? 1 : 0) - (this.activeQKey ? 1 : 0);
      if (dir !== 0) {
        if (this.fountain.getSwingMode() !== 'manual') {
          this.director.setSwingMode('manual');
          this.syncSwingButtons('manual');
        }
        const nextAim = Math.max(-1, Math.min(1, this.fountain.getManualAim() + dir * dt * 1.45));
        this.director.setManualAim(nextAim);
        const pct = Math.round(nextAim * 100);
        this.sliderAim.value = String(pct);
        this.sliderAim.style.setProperty('--control-value', String(pct));
        document.getElementById('out-aim')!.textContent = `${Math.round(nextAim * 45)}°`;
      }
    }

    if (this.climaxFlashTimer > 0) {
      this.climaxFlashTimer = Math.max(0, this.climaxFlashTimer - dt);
    }

    // Real YouTube Playback Clock Synchronization
    if (this.currentMusicSource === 'youtube') {
      const show = this.director.getShow();
      const st = this.yt.getState();
      if (this.director.isRunning()) {
        if (this.yt.isActivelyPlaying()) {
          this.ytBufferingStallSec = 0;
          const ytNow = this.yt.getInterpolatedTime();
          const trackTime = ytNow - show.youtubeStartSec;
          this.audio.setExternalClockTime(trackTime, false);
          this.ytStatusEl.textContent = `● Synced · ${this.formatAudioTime(ytNow)} / ${this.formatAudioTime(this.yt.getDuration())}`;
        } else if (st === 'unavailable') {
          this.ytBufferingStallSec = 0;
          this.audio.setExternalClockTime(null, false);
          this.ytStatusEl.textContent = 'YouTube unavailable here · Running internal beat clock';
        } else if (st === 'ended') {
          this.ytBufferingStallSec = 0;
          const dur = this.yt.getDuration();
          const fallbackEnd = show.totalBeats * (60 / show.bpm) + show.youtubeStartSec + 2;
          this.audio.setExternalClockTime((dur > 0 ? dur : fallbackEnd) - show.youtubeStartSec, false);
        } else if (st === 'buffering' || st === 'playing') {
          this.ytBufferingStallSec += dt;
          if (this.ytBufferingStallSec >= 3.5) {
            this.audio.setExternalClockTime(null, false);
            this.ytStatusEl.textContent = 'YouTube stream blocked · Running internal beat clock';
          } else {
            const rawSec = this.yt.getCurrentTime();
            const trackTime = this.yt.hasUserPlayedOnce()
              ? rawSec - show.youtubeStartSec
              : Math.max(0, rawSec - show.youtubeStartSec);
            this.audio.setExternalClockTime(trackTime, true);
            this.ytStatusEl.textContent = 'Buffering YouTube track…';
          }
        } else {
          this.ytBufferingStallSec = 0;
          const rawSec = this.yt.getCurrentTime();
          const trackTime = this.yt.hasUserPlayedOnce()
            ? rawSec - show.youtubeStartSec
            : Math.max(0, rawSec - show.youtubeStartSec);
          this.audio.setExternalClockTime(trackTime, true);
          this.ytStatusEl.textContent =
            st === 'paused'
              ? 'Paused · Click ▶ in video or press 1–0'
              : 'Waiting · Click ▶ in video (or choose Offline Synth)';
        }
      } else {
        this.ytBufferingStallSec = 0;
        this.audio.setExternalClockTime(null, false);
        this.ytStatusEl.textContent =
          st === 'playing'
            ? `● Playing · ${this.formatAudioTime(this.yt.getCurrentTime())}`
            : 'Ready · Real YouTube Track';
      }
    }

    if (this.currentMusicSource === 'audiofile' || !this.musicDockEl.hasAttribute('hidden')) {
      this.syncAudioFileButtons();
    }

    const hud = this.director.getHUDState();
    const pressures = this.fountain.getAllCurrentPressures();
    const pal = this.fountain.getPalette();

    // Update 10-Channel DMX Fader Desk (live motorized faders in Auto Show mode)
    const isAutoShow = hud.mode === 'showcase';
    const currentModes: Partial<Record<typeof BANK_ORDER[number], string>> = {
      punch: this.fountain.getPunchPattern(),
      fan: this.fountain.getFanStyle(),
      matrix: this.fountain.getChaseMode(),
      swing: this.fountain.getSwingMode(),
      arch: this.fountain.getArchMode(),
      wiggle: this.fountain.getWiggleMode(),
      circle: this.fountain.getCircleMode(),
    };

    for (let i = 0; i < BANK_ORDER.length; i++) {
      const bankId = BANK_ORDER[i];
      const ch = this.dmxChannels[i];
      if (!ch) continue;
      const liveP = Math.max(0, Math.min(1, pressures[i]));
      const thumbPos = isAutoShow ? liveP : Math.max(0, Math.min(1, hud.manualLevels[i] ?? 0));
      const pctNum = Math.round(liveP * 100);
      const isLatched = !isAutoShow && (hud.manualLevels[i] ?? 0) > 0.01;
      const isActive = isLatched || hud.heldBanks[i] || liveP > 0.08;

      ch.root.classList.toggle('active', isActive);
      ch.root.style.setProperty('--ch-color', pal.colors[i % 3]);
      ch.fill.style.height = `${Math.round(liveP * 100)}%`;
      ch.thumb.style.bottom = `${Math.round(thumbPos * 100)}%`;
      ch.pct.textContent = `${pctNum}%`;
      ch.track.setAttribute('aria-valuenow', String(Math.round(thumbPos * 100)));
      ch.latchBtn.setAttribute('aria-pressed', String(isLatched));

      if (ch.modeSelect && currentModes[bankId] && ch.modeSelect.value !== currentModes[bankId]) {
        ch.modeSelect.value = currentModes[bankId]!;
      }
    }

    // Update Master Pressure vertical fader & Surge flash
    const masterPct = Math.round(this.fountain.getMasterPressure() * 100);
    const masterNorm = Math.max(0, Math.min(1, (masterPct - 25) / 110));
    this.masterFillEl.style.height = `${Math.round(masterNorm * 100)}%`;
    this.masterThumbEl.style.bottom = `${Math.round(masterNorm * 100)}%`;
    this.masterPctEl.textContent = `${masterPct}%`;
    this.masterTrackEl.setAttribute('aria-valuenow', String(masterPct));
    this.surgeBtn.classList.toggle('active', this.climaxFlashTimer > 0);

    // Update Recorder & Replay button state
    if (!hud.isReplaying && this.playRecBtn.getAttribute('aria-pressed') === 'true') {
      this.playRecBtn.setAttribute('aria-pressed', 'false');
    }
    this.playRecBtn.setAttribute('aria-disabled', String(!hud.hasRecording));

    // Update Auto Show progress bar & elapsed/total time
    if (isAutoShow) {
      const secPerBeat = 60 / hud.show.bpm;
      const totalSec = hud.show.totalBeats * secPerBeat;
      const curSec = Math.max(0, Math.min(totalSec, hud.currentBeat * secPerBeat));
      this.hudShowTimeEl.textContent = `${this.formatAudioTime(curSec)} / ${this.formatAudioTime(totalSec)}`;
      this.hudShowProgressFillEl.style.width = `${Math.round(hud.showProgress * 100)}%`;
    }
  }
}
