import { AudioEngine } from '../audio/AudioEngine';
import { YouTubeSync } from '../audio/YouTubeSync';
import { FountainEngine } from '../fountain/FountainEngine';
import { ShowDirector } from '../game/ShowDirector';
import { getShowsByVenue, SHOWS } from '../game/shows';
import { CanalCityEnvironment } from '../scene/CanalCityEnvironment';
import {
  ArchMode,
  CameraPreset,
  ChaseMode,
  CircleMode,
  COLOR_PALETTES,
  FanStyle,
  FormationId,
  GameMode,
  getVenueBanks,
  getVenueById,
  getVenueTotalNozzles,
  MusicSourceMode,
  PaletteId,
  ProjectionTheme,
  PunchPattern,
  ShowDefinition,
  ShowResults,
  SwingMode,
  TimeOfDay,
  VenueId,
  VENUES,
  WiggleMode,
  YOUTUBE_PRESETS,
} from '../types/fountain';

export interface ConsoleCallbacks {
  onSelectCamera: (preset: CameraPreset, immediate?: boolean) => void;
  onCycleCamera: () => void;
  onSetTimeOfDay: (tod: TimeOfDay) => void;
  onSelectVenue: (venue: VenueId, immediateCamera?: boolean) => void;
}

export class ConsoleUI {
  private readonly director: ShowDirector;
  private readonly fountain: FountainEngine;
  private readonly env: CanalCityEnvironment;
  private readonly audio: AudioEngine;
  private readonly yt = new YouTubeSync();
  private readonly callbacks: ConsoleCallbacks;

  private padElements: HTMLButtonElement[] = [];
  private padMeterFills: HTMLDivElement[] = [];
  private padBankIndices: number[] = [];
  private climaxPad!: HTMLButtonElement;
  private climaxMeterFill!: HTMLDivElement;

  private liveStatusEl!: HTMLElement;
  private showHudEl!: HTMLElement;
  private showSelectEl!: HTMLSelectElement;
  private scoreReadoutEl!: HTMLElement;
  private hudScoreEl!: HTMLElement;
  private hudComboEl!: HTMLElement;
  private hudHypeEl!: HTMLElement;
  private takeoverBtn!: HTMLButtonElement;

  private cueWrapEl!: HTMLElement;
  private cueCanvas!: HTMLCanvasElement;
  private cueCtx!: CanvasRenderingContext2D;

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
  private paToastBadgeEl!: HTMLElement;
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
  private resultsDialog!: HTMLDialogElement;
  private guideDialog!: HTMLDialogElement;
  private venueBtn!: HTMLButtonElement;
  private welcomeVenuesEl!: HTMLElement;
  private welcomeShowsEl!: HTMLElement;
  private brandTitleEl!: HTMLElement;
  private brandSubEl!: HTMLElement;
  private welcomeEyebrowEl!: HTMLElement;
  private welcomeTitleEl!: HTMLElement;
  private welcomeLeadEl!: HTMLElement;
  private guideTitleEl!: HTMLElement;

  private sliderPressure!: HTMLInputElement;
  private sliderAim!: HTMLInputElement;
  private sliderChase!: HTMLInputElement;
  private sliderVolume!: HTMLInputElement;

  private selectedVenue: VenueId = 'canal-city';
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
    this.scoreReadoutEl = document.getElementById('score-readout')!;
    this.hudScoreEl = document.getElementById('hud-score')!;
    this.hudComboEl = document.getElementById('hud-combo')!;
    this.hudHypeEl = document.getElementById('hud-hype-fill')!;
    this.takeoverBtn = document.getElementById('takeover-btn') as HTMLButtonElement;

    this.cueWrapEl = document.getElementById('cue-highway-wrap')!;
    this.cueCanvas = document.getElementById('cue-highway') as HTMLCanvasElement;
    this.cueCtx = this.cueCanvas.getContext('2d')!;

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
    this.paToastBadgeEl = document.getElementById('pa-toast-badge')!;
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
    this.resultsDialog = document.getElementById('results-dialog') as HTMLDialogElement;
    this.guideDialog = document.getElementById('guide-dialog') as HTMLDialogElement;
    this.venueBtn = document.getElementById('venue-btn') as HTMLButtonElement;
    this.welcomeVenuesEl = document.getElementById('welcome-venues')!;
    this.welcomeShowsEl = document.getElementById('welcome-shows')!;
    this.brandTitleEl = document.getElementById('brand-title')!;
    this.brandSubEl = document.getElementById('brand-sub')!;
    this.welcomeEyebrowEl = document.getElementById('welcome-eyebrow')!;
    this.welcomeTitleEl = document.getElementById('welcome-title')!;
    this.welcomeLeadEl = document.getElementById('welcome-lead')!;
    this.guideTitleEl = document.getElementById('guide-title')!;

    this.sliderPressure = document.getElementById('slider-pressure') as HTMLInputElement;
    this.sliderAim = document.getElementById('slider-aim') as HTMLInputElement;
    this.sliderChase = document.getElementById('slider-chase') as HTMLInputElement;
    this.sliderVolume = document.getElementById('slider-volume') as HTMLInputElement;
  }

  private buildDynamicContent(): void {
    // Populate Venue selector cards inside Welcome dialog
    this.welcomeVenuesEl.innerHTML = '';
    for (const v of VENUES) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'venue-card';
      card.dataset.venueId = v.id;
      card.setAttribute('aria-pressed', String(v.id === this.selectedVenue));
      card.innerHTML = `
        <div class="venue-card-top">
          <span class="venue-card-loc">${v.location}</span>
          <span class="venue-card-badge">${v.badge}</span>
        </div>
        <span class="venue-card-name">${v.name}</span>
        <span class="venue-card-desc">${v.description}</span>
      `;
      card.addEventListener('click', () => {
        this.selectVenue(v.id, true);
      });
      this.welcomeVenuesEl.appendChild(card);
    }

    this.rebuildVenueShowsAndPresets();
    this.rebuildControlDeckAndGuide();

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
  }

  private rebuildControlDeckAndGuide(): void {
    const venueBanks = getVenueBanks(this.selectedVenue);
    const totalCount = getVenueTotalNozzles(this.selectedVenue);
    const isShatin = this.selectedVenue === 'shatin-ntp';
    const isTungChung = this.selectedVenue === 'tung-chung';
    const isTatTung = this.selectedVenue === 'tat-tung';
    const isNeyagawa = this.selectedVenue === 'neyagawa';
    const isOgimachi = this.selectedVenue === 'ogimachi';

    // Toggle venue-specific Mixer controls
    document.querySelectorAll<HTMLElement>('[data-venue-only]').forEach((el) => {
      el.toggleAttribute('hidden', el.dataset.venueOnly !== this.selectedVenue);
    });

    // Rebuild Bottom Fountain Pads + Space Climax Surge
    const padsRow = document.getElementById('pads-row')!;
    padsRow.innerHTML = '';
    padsRow.classList.toggle('pads-8', venueBanks.length === 8);
    padsRow.classList.toggle('pads-6', venueBanks.length === 6);
    padsRow.classList.toggle('pads-4', venueBanks.length === 4);
    this.padElements = [];
    this.padMeterFills = [];
    this.padBankIndices = [];

    const compactCanalNames = ['Punch', 'Fans', 'Matrix', 'Swing', 'Ring', 'Geyser', 'Screen', 'Arches', 'Wiggle', 'Circle'];
    for (let i = 0; i < venueBanks.length; i++) {
      const spec = venueBanks[i];
      const pad = document.createElement('button');
      pad.type = 'button';
      pad.className = 'fountain-pad';
      pad.dataset.bank = spec.id;
      pad.style.setProperty('--pad-color', spec.defaultColor);
      pad.title = `${spec.name} (${spec.count} nozzles, key ${spec.key})`;
      pad.setAttribute('aria-label', `${spec.name} (${spec.count} nozzles, key ${spec.key})`);
      const label = this.selectedVenue !== 'canal-city' ? spec.shortName : compactCanalNames[i] ?? spec.shortName;
      pad.innerHTML = `
        <div class="pad-top">
          <span class="pad-key">${spec.key}</span>
          <span class="pad-name">${label}</span>
        </div>
        <div class="pad-meter-track"><div class="pad-meter-fill"></div></div>
      `;

      const fill = pad.querySelector('.pad-meter-fill') as HTMLDivElement;
      this.padElements.push(pad);
      this.padMeterFills.push(fill);
      this.padBankIndices.push(spec.index);

      pad.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        pad.setPointerCapture(e.pointerId);
        this.nudgeYouTubePlayIfWaiting();
        this.director.triggerBankDown(spec.id);
      });
      const release = () => {
        this.director.triggerBankUp(spec.id);
      };
      pad.addEventListener('pointerup', release);
      pad.addEventListener('pointercancel', release);

      padsRow.appendChild(pad);
    }

    this.climaxPad = document.createElement('button');
    this.climaxPad.type = 'button';
    this.climaxPad.className = 'climax-pad';
    this.climaxPad.title = isShatin
      ? `Grand Climax Surge (All ${totalCount} emitters: 5 Air Spires + 7 Shooters + 180° Fan, Spacebar)`
      : isTungChung
      ? `Random Full-Power Surge across all ${totalCount} identical square-corner nozzles (Spacebar)`
      : isTatTung
      ? `Full Garden Flow (All ${totalCount} nozzles: 6 Front Jets + Alcove Goblet + 3 Side Pool + 1 Center Boost, Spacebar)`
      : `Climax Surge (All ${totalCount} nozzles: 25m Punch + 35m Arches, Spacebar)`;
    this.climaxPad.setAttribute('aria-label', 'Climax Surge (Spacebar)');
    this.climaxPad.innerHTML = `
      <div class="pad-top">
        <span class="pad-key">SPACE</span>
        <span class="pad-name">Surge</span>
      </div>
      <div class="pad-meter-track"><div class="pad-meter-fill"></div></div>
    `;
    this.climaxMeterFill = this.climaxPad.querySelector('.pad-meter-fill') as HTMLDivElement;
    this.climaxPad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.nudgeYouTubePlayIfWaiting();
      this.triggerClimaxUI();
    });
    padsRow.appendChild(this.climaxPad);

    // Rebuild Guide Modal Hardware Specifications & Shortcuts
    const specsWrap = document.getElementById('guide-specs')!;
    specsWrap.innerHTML = '';
    for (const spec of venueBanks) {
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

    const shortcutsEl = document.getElementById('guide-shortcuts-list');
    if (shortcutsEl) {
      const keysSummary = venueBanks.map((b) => `${b.key}: ${b.shortName}`).join(', ');
      shortcutsEl.innerHTML = isShatin
        ? `
          <li><kbd>1</kbd>–<kbd>8</kbd> Fire all 8 Sha Tin dry-deck systems (${keysSummary})</li>
          <li><kbd>Space</kbd> Trigger Grand Climax Surge (5 Air Spires + 7 High Shooters + 180° Water Fan + 3 Calyx Cones)</li>
          <li><kbd>V</kbd> Cycle Camera Views · <kbd>H</kbd> Hide / Show Bottom Pad Deck · <kbd>M</kbd> Mute Audio · <kbd>A</kbd> Pre-Show PA Voice · <strong>Music / YouTube</strong> Real track sync, MP3 upload, or Offline Synth</li>
          <li><strong>Click Splash Plaza</strong> Pulse nearby floor jets &amp; ripples · <strong>Shift + Drag Water</strong> Sweep across the 2D granite grid</li>
        `
        : isTungChung
        ? `
          <li><kbd>1</kbd>–<kbd>6</kbd> Trigger all 6 Tung Chung zones (${keysSummary}) across 165 identical square-corner nozzles (each push randomizes active nozzles &amp; power up to 11m)</li>
          <li><kbd>Space</kbd> Trigger High-Power Random Surge across all 165 square-corner nozzles</li>
          <li><kbd>V</kbd> Cycle Camera Views · <kbd>H</kbd> Hide / Show Bottom Pad Deck · <kbd>M</kbd> Mute Audio · <kbd>A</kbd> Pre-Show PA Voice</li>
          <li><strong>Click Kinetica Square</strong> Randomly pulse nearby corner nozzles &amp; ripples · <strong>Shift + Drag Water</strong> Sweep across the wet stone grid</li>
        `
        : isTatTung
        ? `
          <li><kbd>1</kbd>–<kbd>4</kbd> Control all 4 Tat Tung Road Garden fountain banks (${keysSummary}) — ambient water sound, no music required</li>
          <li><kbd>Space</kbd> Trigger Full Garden Flow (all 11 nozzles across front basin, rear alcove goblet &amp; side channel)</li>
          <li><kbd>V</kbd> Cycle Camera Views · <kbd>H</kbd> Hide / Show Bottom Pad Deck · <kbd>M</kbd> Mute Audio · <kbd>A</kbd> Pre-Show PA Voice</li>
          <li><strong>Click Reflecting Pool</strong> Pulse nearest garden bubblers &amp; spawn water ripples</li>
        `
        : isNeyagawa
        ? `
          <li><kbd>1</kbd>–<kbd>4</kbd> Control all 4 Neyagawa Park fountain banks (${keysSummary}) — 24 outer parabolic arches, 12 inner ring jets &amp; 7 frothy center geysers (no music)</li>
          <li><kbd>Space</kbd> Trigger MAX Splash Finale (full pressure across all 43 splash-pad nozzles)</li>
          <li><kbd>V</kbd> Cycle Camera Views · <kbd>H</kbd> Hide / Show Bottom Pad Deck · <kbd>M</kbd> Mute Audio · <kbd>A</kbd> Pre-Show PA Voice</li>
          <li><strong>Click Splash Pad</strong> Pulse outer arches, inner ring, or center geysers by distance</li>
        `
        : isOgimachi
        ? `
          <li><kbd>1</kbd>–<kbd>4</kbd> Control all 4 Ogimachi Park fountain banks (${keysSummary}) — 16 blue-rimmed pop-up jets, 6 centerline mist emitters, rock-basin cascade dome &amp; 8.5m finale spire</li>
          <li><kbd>Space</kbd> Trigger Grand Illumination Surge (full pressure across all 24 nozzles)</li>
          <li><kbd>V</kbd> Cycle Camera Views · <kbd>H</kbd> Hide / Show Bottom Pad Deck · <kbd>M</kbd> Mute Audio · <kbd>A</kbd> Pre-Show PA Voice · <strong>Music / YouTube</strong> Night musical show sync (1lQhcUtgOXU)</li>
          <li><strong>Click Plaza / Basin</strong> Pulse pop-up jets, centerline mist, or rock-basin cascade by location</li>
        `
        : `
          <li><kbd>1</kbd>–<kbd>9</kbd>, <kbd>0</kbd> Fire all 10 nozzle banks (${keysSummary})</li>
          <li><kbd>Space</kbd> Trigger Synchronized Climax Surge (25m Punch Volley + 35m Side Arches)</li>
          <li><kbd>Q</kbd> / <kbd>E</kbd> Steer Swing Whips left &amp; right in Manual mode</li>
          <li><kbd>V</kbd> Cycle Camera Views · <kbd>H</kbd> Hide / Show Bottom Pad Deck · <kbd>M</kbd> Mute Audio · <kbd>A</kbd> Pre-Show PA Voice · <strong>Music / YouTube</strong> Real track sync, MP3 upload, or Offline Synth</li>
          <li><strong>Click Basin Water</strong> Pulse nearest nozzles &amp; ripples · <strong>Shift + Drag Water</strong> Conduct jets live</li>
        `;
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
    // Direct top-left Hakata | Sha Tin venue toggle
    document.querySelectorAll<HTMLButtonElement>('[data-venue-switch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const venueId = btn.dataset.venueSwitch as VenueId;
        if (venueId === this.selectedVenue) return;
        if (this.currentMusicSource === 'youtube') {
          this.yt.pause();
          this.audio.setExternalClockTime(null, false);
        }
        this.selectVenue(venueId, true);
      });
    });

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
      const mode = this.director.getMode();
      this.director.startMode(mode === 'sandbox' ? 'director' : mode, id);
      this.refreshModeLayout();
      this.syncControllerPills();
      this.syncShowMusic(this.director.getShow(), true);
      this.announce(`Started show ${this.director.getShow().title}`);
    });

    // Take Over Control in Showcase mode (preserve active YouTube/MP3 music!)
    this.takeoverBtn.addEventListener('click', () => {
      this.switchMode('sandbox', true);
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

    // Venue switcher button in top bar opens Welcome venue picker
    this.venueBtn.addEventListener('click', () => {
      if (!this.welcomeDialog.open) this.welcomeDialog.showModal();
    });

    const handleYtInput = () => {
      const id = this.extractYouTubeId(this.ytUrlInput.value);
      if (id) {
        this.switchMusicSource('youtube');
        const presetStart = YOUTUBE_PRESETS.find((p) => p.id === id)?.startSec ?? 0;
        this.loadYouTubeVideo(id, presetStart, true);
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

    // Trigger Hold/Latch pills
    document.querySelectorAll<HTMLButtonElement>('[data-trigger]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const latch = btn.dataset.trigger === 'latch';
        this.director.setTriggerLatchMode(latch);
        document.querySelectorAll<HTMLButtonElement>('[data-trigger]').forEach((b) => {
          b.setAttribute('aria-pressed', String(b === btn));
        });
        this.announce(latch ? 'Latch toggle mode enabled' : 'Hold momentary mode enabled');
      });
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
    document.getElementById('start-director-btn')!.addEventListener('click', () => {
      this.welcomeDialog.close('director');
      this.startFromWelcome('director');
    });
    document.getElementById('start-sandbox-btn')!.addEventListener('click', () => {
      this.welcomeDialog.close('sandbox');
      this.startFromWelcome('sandbox');
    });
    document.getElementById('start-showcase-btn')!.addEventListener('click', () => {
      this.welcomeDialog.close('showcase');
      this.startFromWelcome('showcase');
    });

    // Results Modal Actions
    document.getElementById('res-replay-btn')!.addEventListener('click', () => {
      this.resultsDialog.close('replay');
      this.director.startMode('director', this.director.getShow().id);
      this.refreshModeLayout();
      this.syncControllerPills();
      this.syncShowMusic(this.director.getShow(), true);
    });
    document.getElementById('res-next-btn')!.addEventListener('click', () => {
      this.resultsDialog.close('next');
      const venueShows = getShowsByVenue(this.selectedVenue);
      const idx = venueShows.findIndex((s) => s.id === this.director.getShow().id);
      const nextShow = venueShows[(idx + 1) % venueShows.length];
      this.showSelectEl.value = nextShow.id;
      this.director.startMode('director', nextShow.id);
      this.refreshModeLayout();
      this.syncControllerPills();
      this.syncShowMusic(this.director.getShow(), true);
    });
    document.getElementById('res-sandbox-btn')!.addEventListener('click', () => {
      this.resultsDialog.close('sandbox');
      this.switchMode('sandbox');
    });

    // Venue-aware keyboard bindings (1..9, 0 in Canal City; 1..8 in Sha Tin)
    const keyToBank = (key: string) => {
      const banks = getVenueBanks(this.selectedVenue);
      return banks.find((b) => b.key === key) ?? null;
    };

    window.addEventListener('keydown', (e) => {
      if (document.querySelector('dialog[open]')) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      const bankSpec = keyToBank(e.key);
      if (bankSpec) {
        if (e.repeat) return;
        this.nudgeYouTubePlayIfWaiting();
        this.director.triggerBankDown(bankSpec.id);
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (e.repeat) return;
        this.nudgeYouTubePlayIfWaiting();
        this.triggerClimaxUI();
      } else if ((e.key === 'q' || e.key === 'Q') && this.selectedVenue === 'canal-city') {
        this.activeQKey = true;
      } else if ((e.key === 'e' || e.key === 'E') && this.selectedVenue === 'canal-city') {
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
      const bankSpec = keyToBank(e.key);
      if (bankSpec) {
        this.director.triggerBankUp(bankSpec.id);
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
    if (getVenueById(this.selectedVenue).hasMusic === false || !this.director.getShow().youtubeId) {
      return;
    }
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
    if (!show.youtubeId) {
      this.yt.pause();
      this.audio.setExternalClockTime(null, false);
      this.audio.setSynthSilenced(true);
      this.setMusicDockOpen(false);
      return;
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
    this.deckToggleBtn.textContent = visible ? 'Pads: On' : 'Pads: Off';
    this.announce(visible ? 'Bottom fountain pads shown' : 'Bottom fountain pads hidden for unobstructed view');
  }

  private rebuildVenueShowsAndPresets(): void {
    const venueShows = getShowsByVenue(this.selectedVenue);
    this.showSelectEl.innerHTML = '';
    this.welcomeShowsEl.innerHTML = '';

    for (const s of venueShows) {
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
          <span class="show-card-meta">${s.youtubeId ? `${s.bpm} BPM · ${s.difficulty}` : 'Ambient · No Music'}</span>
        </div>
        <span class="show-card-sub">${s.subtitle}</span>
        <span class="show-card-desc">${s.description}</span>
      `;
      card.addEventListener('click', () => {
        this.selectedWelcomeShowId = s.id;
        this.showSelectEl.value = s.id;
        this.welcomeShowsEl.querySelectorAll('.show-card').forEach((el) => {
          el.setAttribute('aria-pressed', String((el as HTMLElement).dataset.showId === s.id));
        });
      });
      this.welcomeShowsEl.appendChild(card);
    }
    this.showSelectEl.value = this.selectedWelcomeShowId;

    // Rebuild YouTube presets for the active venue
    this.ytPresetsEl.innerHTML = '';
    const venuePresets = YOUTUBE_PRESETS.filter((p) => p.venue === this.selectedVenue);
    venuePresets.forEach((preset, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pill-btn';
      btn.dataset.ytId = preset.id;
      btn.title = preset.title;
      btn.textContent = preset.label;
      btn.setAttribute('aria-pressed', String(idx === 0));
      btn.addEventListener('click', () => {
        this.switchMusicSource('youtube');
        this.loadYouTubeVideo(preset.id, preset.startSec ?? 0, true);
      });
      this.ytPresetsEl.appendChild(btn);
    });
  }

  private selectVenue(venueId: VenueId, livePreview: boolean): void {
    this.selectedVenue = venueId;
    const spec = getVenueById(venueId);
    this.selectedWelcomeShowId = spec.defaultShowId;

    this.welcomeVenuesEl.querySelectorAll('.venue-card').forEach((el) => {
      el.setAttribute('aria-pressed', String((el as HTMLElement).dataset.venueId === venueId));
    });
    document.querySelectorAll<HTMLButtonElement>('[data-venue-switch]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.venueSwitch === venueId));
    });

    this.brandTitleEl.textContent = spec.name.toUpperCase();
    this.brandSubEl.textContent = spec.subtitle;
    this.welcomeEyebrowEl.textContent = spec.eyebrow;
    this.welcomeTitleEl.textContent = `${spec.name} 3D Water Show`;
    this.welcomeLeadEl.textContent = spec.description;
    this.guideTitleEl.textContent =
      venueId === 'shatin-ntp'
        ? `${spec.name} ${getVenueTotalNozzles(venueId)}-Emitter Specification`
        : `${spec.name} ${getVenueTotalNozzles(venueId)}-Nozzle Specification`;
    const hasMusic = spec.hasMusic !== false;
    this.screenBtn.toggleAttribute('hidden', !spec.hasPanorama);
    this.musicBtn.toggleAttribute('hidden', !hasMusic);
    if (!hasMusic) {
      this.setMusicDockOpen(false);
      this.yt.pause();
      this.audio.pauseAudioFile();
      this.audio.setExternalClockTime(null, false);
      this.audio.setSynthSilenced(true);
    }
    this.paAnnounceBtn.title = `Play ${spec.name} Pre-Show Voice Announcement (A)`;
    this.paToastBadgeEl.textContent =
      venueId === 'shatin-ntp'
        ? 'SHA TIN NTP PA'
        : venueId === 'tung-chung'
        ? 'TUNG CHUNG PA'
        : venueId === 'tat-tung'
        ? 'TAT TUNG PA'
        : venueId === 'neyagawa'
        ? 'NEYAGAWA PARK PA'
        : venueId === 'ogimachi'
        ? 'OGIMACHI PARK PA'
        : 'CANAL CITY PA';
    const sceneCanvas = document.getElementById('scene-canvas');
    if (sceneCanvas) {
      sceneCanvas.setAttribute('aria-label', `3D ${spec.name} ${spec.subtitle} canvas`);
    }

    if (this.audio.isAnnouncementPlaying()) {
      this.audio.stopAnnouncement();
      this.setPaButtonState(false);
      this.hidePaToast(false);
    }

    this.rebuildVenueShowsAndPresets();
    this.rebuildControlDeckAndGuide();

    if (livePreview) {
      this.callbacks.onSelectVenue(venueId, this.welcomeDialog.open);
      this.syncControllerPills();
      this.refreshModeLayout();
      const defaultShow = getShowsByVenue(venueId)[0];
      if (defaultShow && defaultShow.youtubeId) {
        this.currentYtId = defaultShow.youtubeId;
        this.yt.cueVideo(defaultShow.youtubeId, defaultShow.youtubeStartSec);
        this.ytUrlInput.value = `https://www.youtube.com/watch?v=${defaultShow.youtubeId}`;
      }
      this.announce(`Switched location to ${spec.name}`);
    }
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
      this.cueWrapEl.setAttribute('hidden', '');
      this.takeoverBtn.setAttribute('hidden', '');
    } else if (mode === 'director') {
      this.showHudEl.removeAttribute('hidden');
      this.scoreReadoutEl.removeAttribute('hidden');
      this.cueWrapEl.removeAttribute('hidden');
      this.takeoverBtn.setAttribute('hidden', '');
      this.mixerDrawerEl.setAttribute('hidden', '');
      this.drawerToggleBtn.setAttribute('aria-expanded', 'false');
    } else {
      // showcase
      this.showHudEl.removeAttribute('hidden');
      this.scoreReadoutEl.setAttribute('hidden', '');
      this.cueWrapEl.setAttribute('hidden', '');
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

    const res = this.audio.playShowStartAnnouncement(this.selectedVenue, () => {
      this.onAnnouncementFinished();
    });

    this.setPaButtonState(true);
    const activeVenue = getVenueById(this.selectedVenue);
    if (activeVenue.hasPanorama) {
      this.env.panorama.setBanner('SHOW STARTING SOON', `${activeVenue.name} · ${activeVenue.location}`, 6.5);
    }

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

  showResults(results: ShowResults): void {
    document.getElementById('res-rank')!.textContent = results.rank;
    document.getElementById('res-score')!.textContent = results.score.toLocaleString();
    document.getElementById('res-acc')!.textContent = `${results.accuracy}%`;
    document.getElementById('res-combo')!.textContent = `${results.maxCombo}x`;
    document.getElementById('res-hype')!.textContent = `${results.peakHype}%`;
    document.getElementById(
      'res-breakdown'
    )!.textContent = `PERFECT ${results.perfectCount}  ·  GREAT ${results.greatCount}  ·  GOOD ${results.goodCount}  ·  MISS ${results.missCount}`;
    if (!this.resultsDialog.open) {
      this.resultsDialog.showModal();
    }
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
      const venueHasMusic = getVenueById(this.selectedVenue).hasMusic !== false;
      const show = this.director.getShow();
      if (!venueHasMusic || !show.youtubeId) {
        this.ytBufferingStallSec = 0;
        this.audio.setExternalClockTime(null, false);
        if (this.yt.isActivelyPlaying()) {
          this.yt.pause();
        }
      } else {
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
    }

    if (this.currentMusicSource === 'audiofile' || !this.musicDockEl.hasAttribute('hidden')) {
      this.syncAudioFileButtons();
    }

    const hud = this.director.getHUDState();
    const pressures = this.fountain.getAllCurrentPressures();
    const pal = this.fountain.getPalette();

    // Update active venue Pad meters & glow
    for (let i = 0; i < this.padElements.length; i++) {
      const pad = this.padElements[i];
      const fill = this.padMeterFills[i];
      const bankIdx = this.padBankIndices[i] ?? i;
      const p = Math.min(1, pressures[bankIdx] ?? 0);
      const isPressed = hud.heldBanks[bankIdx] || (hud.triggerLatchMode && hud.latchedBanks[bankIdx]) || p > 0.15;
      pad.classList.toggle('active', isPressed);
      const c = pal.colors[i % 3];
      pad.style.setProperty('--pad-color', c);
      fill.style.width = `${Math.round(p * 100)}%`;
    }

    const climaxActive = this.climaxFlashTimer > 0;
    this.climaxPad.classList.toggle('active', climaxActive);
    this.climaxMeterFill.style.width = climaxActive ? '100%' : `${Math.round(this.fountain.getTotalFlow() * 75)}%`;

    // Update Recorder & Replay button state
    if (!hud.isReplaying && this.playRecBtn.getAttribute('aria-pressed') === 'true') {
      this.playRecBtn.setAttribute('aria-pressed', 'false');
    }
    this.playRecBtn.setAttribute('aria-disabled', String(!hud.hasRecording));

    if (hud.mode !== 'sandbox') {
      this.hudScoreEl.textContent = String(hud.score).padStart(6, '0');
      this.hudComboEl.textContent = `${hud.combo}x`;
      this.hudHypeEl.style.width = `${Math.round(hud.hype * 100)}%`;
    }

    if (hud.mode === 'director') {
      this.renderCueHighway(hud.currentBeat, hud.show.bpm);
    }
  }

  private renderCueHighway(currentBeat: number, bpm: number): void {
    const rect = this.cueCanvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (this.cueCanvas.width !== targetW || this.cueCanvas.height !== targetH) {
      this.cueCanvas.width = targetW;
      this.cueCanvas.height = targetH;
    }

    const ctx = this.cueCtx;
    ctx.save();
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    // Measure actual DOM bounds of active venue console pads so highway lanes align pixel-for-pixel
    const venueBanks = getVenueBanks(this.selectedVenue);
    const unitW = w / (venueBanks.length + 1.18);
    const pressures = this.fountain.getAllCurrentPressures();
    const hud = this.director.getHUDState();
    const pal = this.fountain.getPalette();

    const laneBounds: {
      x: number;
      w: number;
      color: string;
      header: string;
      keyLabel: string;
      active: boolean;
    }[] = [];

    for (let i = 0; i < venueBanks.length; i++) {
      const spec = venueBanks[i];
      const bankIdx = spec.index;
      const pr = this.padElements[i]?.getBoundingClientRect();
      const lx = pr && pr.width >= 10 ? pr.left - rect.left : i * unitW;
      const lw = pr && pr.width >= 10 ? pr.width : unitW;
      laneBounds.push({
        x: lx,
        w: lw,
        color: pal.colors[i % 3],
        header: `${spec.key} ${spec.shortName.toUpperCase()}`,
        keyLabel: spec.key,
        active:
          hud.heldBanks[bankIdx] ||
          (hud.triggerLatchMode && hud.latchedBanks[bankIdx]) ||
          pressures[bankIdx] > 0.15,
      });
    }

    const cr = this.climaxPad?.getBoundingClientRect();
    laneBounds.push({
      x: cr && cr.width >= 10 ? cr.left - rect.left : venueBanks.length * unitW,
      w: cr && cr.width >= 10 ? cr.width : 1.18 * unitW,
      color: '#e8b85c',
      header: 'SPACE',
      keyLabel: 'SPACE',
      active: this.climaxFlashTimer > 0,
    });

    const headerH = 15;
    const trackTop = 16;
    const hitY = h - 13;
    const secPerBeat = 60 / bpm;
    const lookAheadSec = 1.9;
    const pixelsPerSec = (hitY - trackTop) / lookAheadSec;

    // Active column glow
    for (const lb of laneBounds) {
      if (!lb.active) continue;
      ctx.fillStyle = lb.color;
      ctx.globalAlpha = 0.08;
      ctx.fillRect(lb.x, headerH, lb.w, h - headerH);
      ctx.globalAlpha = 1;
    }

    // Subtle vertical lane dividers centered in pad gutters
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 1; i < laneBounds.length; i++) {
      const divX = (laneBounds[i - 1].x + laneBounds[i - 1].w + laneBounds[i].x) * 0.5;
      ctx.beginPath();
      ctx.moveTo(divX, 0);
      ctx.lineTo(divX, h);
      ctx.stroke();
    }

    // Top Lane Headers
    ctx.fillStyle = 'rgba(5, 10, 18, 0.44)';
    ctx.fillRect(0, 0, w, headerH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.beginPath();
    ctx.moveTo(0, headerH);
    ctx.lineTo(w, headerH);
    ctx.stroke();

    ctx.font = '700 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const lb of laneBounds) {
      ctx.fillStyle = lb.active ? '#ffffff' : lb.color;
      ctx.globalAlpha = lb.active ? 1 : 0.88;
      ctx.fillText(lb.header, lb.x + lb.w / 2, headerH / 2 + 0.5, Math.max(12, lb.w - 6));
      ctx.globalAlpha = 1;
    }

    // Beat measure horizontal grid lines
    const minBeat = Math.floor(currentBeat);
    const maxBeat = Math.ceil(currentBeat + lookAheadSec / secPerBeat);
    for (let b = minBeat; b <= maxBeat; b++) {
      const timeDelta = (b - currentBeat) * secPerBeat;
      const y = hitY - timeDelta * pixelsPerSec;
      if (y < trackTop || y > h) continue;
      ctx.strokeStyle = b % 4 === 0 ? 'rgba(232, 184, 92, 0.24)' : 'rgba(255, 255, 255, 0.07)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Receptor Hit Line & glowing active lane targets
    ctx.strokeStyle = 'rgba(56, 212, 232, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, hitY);
    ctx.lineTo(w, hitY);
    ctx.stroke();

    for (const lb of laneBounds) {
      const rx = lb.x + 5;
      const rw = Math.max(12, lb.w - 10);
      ctx.beginPath();
      ctx.roundRect(rx, hitY - 6, rw, 12, 4);
      if (lb.active) {
        ctx.fillStyle = lb.color;
        ctx.globalAlpha = 0.34;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
        ctx.fill();
        ctx.strokeStyle = lb.color;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    }

    // Render Upcoming Cues
    const cues = this.director.getActiveCues();
    for (const cue of cues) {
      if (cue.resolved && !cue.holding) continue;
      const timeUntil = (cue.beat - currentBeat) * secPerBeat;
      if (timeUntil > lookAheadSec + 0.3 || timeUntil < -0.5) continue;

      const laneIdx =
        cue.bank === 'climax'
          ? venueBanks.length
          : venueBanks.findIndex((b) => b.id === cue.bank);
      if (laneIdx < 0) continue;
      const lb = laneBounds[laneIdx];
      const y = hitY - timeUntil * pixelsPerSec;

      // Hold tail
      if (cue.type === 'hold' && cue.durationBeats > 1) {
        const tailH = cue.durationBeats * secPerBeat * pixelsPerSec;
        const tailTop = Math.max(trackTop, y - tailH);
        const tailBottom = Math.min(hitY, y);
        if (tailBottom > tailTop) {
          ctx.fillStyle = lb.color;
          ctx.globalAlpha = 0.28;
          ctx.fillRect(lb.x + lb.w * 0.32, tailTop, lb.w * 0.36, tailBottom - tailTop);
          ctx.globalAlpha = 1;
        }
      }

      // 14px Cue capsule with descriptive movement label
      const padH = cue.type === 'climax' ? 15 : 14;
      const pillW = Math.max(16, lb.w - 10);
      const pillX = lb.x + (lb.w - pillW) * 0.5;
      const pillY = Math.max(trackTop + 1, Math.min(h - padH - 2, y - padH / 2));

      ctx.fillStyle = lb.color;
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, padH, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(4, 8, 16, 0.72)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const pillText = cue.label ?? (cue.type === 'climax' ? 'SPACE · SURGE' : lb.keyLabel);
      ctx.fillStyle = '#070d16';
      ctx.font = '700 8.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pillText, lb.x + lb.w / 2, pillY + padH / 2 + 0.5, Math.max(12, pillW - 6));
    }

    // Floating Judgment Callouts
    const nowMs = performance.now();
    for (const c of this.director.getCallouts()) {
      const age = (nowMs - c.timestamp) / 850;
      const lb = laneBounds[Math.min(laneBounds.length - 1, Math.max(0, c.laneIndex))];
      const y = Math.max(trackTop + 7, hitY - 12 - age * 22);
      ctx.globalAlpha = Math.max(0, 1 - age);
      ctx.fillStyle =
        c.judgment === 'perfect'
          ? '#ffd46e'
          : c.judgment === 'great'
          ? '#38d4e8'
          : c.judgment === 'good'
          ? '#35e0a1'
          : '#ff7b6b';
      ctx.font = '700 11px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.text, lb.x + lb.w / 2, y);
      ctx.globalAlpha = 1;
    }

    // Waiting-for-YouTube overlay prompt when paused/cued
    if (this.audio.isExternalClockPaused() && this.currentMusicSource === 'youtube') {
      const waitMsg = this.yt.hasUserPlayedOnce()
        ? '❚❚ YouTube Paused — Click ▶ in video to resume Director cues'
        : '▶ Click Play in YouTube video (or press 1–0 / Offline Synth) to start beat cues';
      ctx.font = '600 10.5px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const boxW = Math.min(w - 24, ctx.measureText(waitMsg).width + 28);
      const boxH = 22;
      const boxX = (w - boxW) * 0.5;
      const boxY = headerH + (hitY - headerH) * 0.42 - boxH * 0.5;
      ctx.fillStyle = 'rgba(6, 12, 22, 0.72)';
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 212, 232, 0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#e8f4fc';
      ctx.fillText(waitMsg, w * 0.5, boxY + boxH * 0.5 + 0.5, boxW - 16);
    }

    ctx.restore();
  }
}
