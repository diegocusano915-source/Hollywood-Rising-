/**
 * HOLLYWOOD RISING - Offline Soundtrack & Adaptive Music Engine
 * Plays actual recorded audio tracks stored locally in /public/audio/ in an endless playlist.
 * Features: Continuous playback, auto-track advance, smooth cross-fading, volume control, track title metadata.
 */

export type MusicTrackMode =
  | 'menu'
  | 'career'
  | 'empire'
  | 'relationships'
  | 'awards'
  | 'premiere'
  | 'production'
  | 'box_office'
  | 'settings'
  | string;

export type MusicMood = 'menu'|'red-carpet'|'drama'|'romance'|'victory'|'sad'|'training'|'country';
export interface SoundtrackTrackInfo {
  id: number; title: string; artist: string; genre: string; mood: MusicMood;
  filename: string; durationSeconds: number; license: string; sourceUrl: string;
}

// Vocal music pack (roadmap 4): 7 full songs with singing by Josh Woodward,
// Creative Commons Attribution 4.0 — commercial/app use allowed with credit.
// Credit shows by the player controls every session (artist requirement).
// Audio is bundled offline as base64 AAC text in /public/audio/vocal/*.b64
// (the GitHub connector cannot push binary files); decoded to a blob at runtime.
// Full license proof: MUSIC-CREDITS.md
const JW = { artist: 'Josh Woodward', license: 'CC BY 4.0' };
export const HOLLYWOOD_SOUNDTRACK_PLAYLIST: SoundtrackTrackInfo[] = [
  { ...JW, id: 1, title: 'This Is Everything', genre: 'Vocal Indie Pop', mood: 'menu', filename: 'menu.b64', durationSeconds: 207, sourceUrl: 'https://www.joshwoodward.com/' },
  { ...JW, id: 2, title: 'Little Tomcat', genre: 'Vocal Folk Pop', mood: 'red-carpet', filename: 'redcarpet.b64', durationSeconds: 198, sourceUrl: 'https://www.joshwoodward.com/' },
  { ...JW, id: 3, title: 'Invisible Light', genre: 'Vocal Drama', mood: 'drama', filename: 'drama.b64', durationSeconds: 251, sourceUrl: 'https://www.joshwoodward.com/' },
  { ...JW, id: 4, title: 'Crazy Glue', genre: 'Vocal Love Song', mood: 'romance', filename: 'romance.b64', durationSeconds: 165, sourceUrl: 'https://www.joshwoodward.com/song/CrazyGlue' },
  { ...JW, id: 5, title: 'I Will Not Let You Let Me Down', genre: 'Vocal Anthem', mood: 'victory', filename: 'victory.b64', durationSeconds: 182, sourceUrl: 'https://www.joshwoodward.com/' },
  { ...JW, id: 6, title: 'Swansong', genre: 'Vocal Ballad', mood: 'sad', filename: 'sad.b64', durationSeconds: 261, sourceUrl: 'https://www.joshwoodward.com/song/Swansong' },
  { ...JW, id: 7, title: 'Let It In', genre: 'Vocal Rock', mood: 'training', filename: 'training.b64', durationSeconds: 242, sourceUrl: 'https://www.joshwoodward.com/song/LetItIn' },
  { ...JW, id: 8, title: 'Border Blaster', genre: 'Country Western', mood: 'country', filename: 'country.b64', durationSeconds: 280, sourceUrl: 'https://freemusicarchive.org/music/Josh_Woodward/Breadcrumbs/JoshWoodward-Breadcrumbs-03-BorderBlaster/' },
];
export const MOOD_FOR_MODE: Record<string, MusicMood> = {
  menu:'menu', settings:'menu', premiere:'red-carpet', awards:'red-carpet',
  relationships:'romance', career:'training', production:'training',
  empire:'victory', box_office:'victory', drama:'drama', sad:'sad', country:'country', western:'country',
};
export function trackForMood(mood: MusicMood) {
  return HOLLYWOOD_SOUNDTRACK_PLAYLIST.find(t=>t.mood===mood) || HOLLYWOOD_SOUNDTRACK_PLAYLIST[0];
}
export function decodeBase64Audio(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g,'');
  const bin = atob(clean); const bytes = new Uint8Array(bin.length);
  for (let i=0;i<bin.length;i++) bytes[i]=bin.charCodeAt(i);
  return bytes;
}

class SoundService {
  private soundEnabled: boolean = true;
  private musicEnabled: boolean = true;
  private musicVolume: number = 0.7;
  private sfxVolume: number = 0.8;

  // Active HTML5 Audio Player
  private currentTrackIndex: number = 0;
  private audioPlayer: HTMLAudioElement | null = null;
  private isMusicPlaying: boolean = false;
  /** Roadmap 3 #1 pause fix: once the player pauses, NOTHING restarts the
   *  music (global tap unlock, mood switches, End Week) until they press
   *  play / next / prev themselves. Previously every tap re-unlocked audio
   *  and restarted the soundtrack, so pause appeared broken. */
  private userPaused: boolean = false;
  /** Roadmap 4 #13 (Peter): music must NOT keep playing when the player
   *  leaves/backgrounds the game. Auto-pause on hide, auto-resume on
   *  return ONLY if it was playing and the player hadn't paused it. */
  private autoPausedByBackground: boolean = false;
  private lifecycleAttached: boolean = false;
  private onPlayStateCallbacks: ((playing: boolean) => void)[] = [];
  private blobCache = new Map<string,string>();
  private onTrackChangeCallbacks: ((track: SoundtrackTrackInfo) => void)[] = [];

  // Web Audio Context for SFX
  private ctx: AudioContext | null = null;

  public getContext(): AudioContext | null {
    if (!this.ctx) {
      try {
        const AudioContextClass =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioContextClass) {
          this.ctx = new AudioContextClass();
        }
      } catch {}
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlockAudioContext() {
    const ctx = this.getContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (this.musicEnabled && !this.isMusicPlaying && !this.userPaused) {
      this.startContinuousSoundtrack();
    }
  }

  // Browsers block autoplay until the first user gesture. Attach a one-time
  // global listener so the FIRST TAP anywhere starts the soundtrack.
  private unlockAttached = false;
  public ensureGlobalUnlock() {
    if (this.unlockAttached) return;
    this.unlockAttached = true;
    const tryUnlock = () => {
      this.unlockAudioContext();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', tryUnlock, { once: true, passive: true });
      window.addEventListener('touchstart', tryUnlock, { once: true, passive: true });
      window.addEventListener('keydown', tryUnlock, { once: true, passive: true });
    }
  }

  public onTrackChange(cb: (track: SoundtrackTrackInfo) => void) {
    this.onTrackChangeCallbacks.push(cb);
  }
  public onPlayStateChange(cb: (playing: boolean) => void) {
    this.onPlayStateCallbacks.push(cb);
  }
  private notifyPlayState() {
    this.onPlayStateCallbacks.forEach((cb) => { try { cb(this.isMusicPlaying); } catch {} });
  }
  public isPlaying(): boolean { return this.isMusicPlaying; }
  public isAutoPausedByBackground(): boolean { return this.autoPausedByBackground; }

  /** Attach leave/return listeners once (visibility + pagehide/pageshow). */
  public ensureLifecyclePause() {
    if (this.lifecycleAttached || typeof window === 'undefined') return;
    this.lifecycleAttached = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.pauseForBackground();
      else this.resumeFromBackground();
    });
    window.addEventListener('pagehide', () => this.pauseForBackground());
    window.addEventListener('pageshow', () => {
      if (document.visibilityState === 'visible') this.resumeFromBackground();
    });
  }
  /** Player left the game: stop music + SFX context immediately. */
  public pauseForBackground() {
    if (this.isMusicPlaying || (this.audioPlayer && !this.audioPlayer.paused)) {
      this.autoPausedByBackground = true;
    }
    this.isMusicPlaying = false;
    try { this.audioPlayer?.pause(); } catch {}
    try { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); } catch {}
    this.notifyPlayState();
  }
  /** Player came back: resume only what backgrounding interrupted. */
  public resumeFromBackground() {
    if (!this.autoPausedByBackground) return;
    this.autoPausedByBackground = false;
    if (!this.musicEnabled || this.userPaused) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    if (this.audioPlayer && this.audioPlayer.src && !this.audioPlayer.ended) {
      this.audioPlayer.volume = this.musicVolume;
      this.audioPlayer.play().then(() => { this.isMusicPlaying = true; this.notifyPlayState(); }).catch(() => {});
    } else {
      this.startContinuousSoundtrack();
    }
  }
  public isUserPaused(): boolean { return this.userPaused; }

  /** Pause and STAY paused (keeps position). */
  public pauseMusic() {
    this.userPaused = true;
    this.isMusicPlaying = false;
    try { this.audioPlayer?.pause(); } catch {}
    this.notifyPlayState();
  }
  /** Resume from where pause left off. */
  public resumeMusic() {
    this.userPaused = false;
    this.autoPausedByBackground = false;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (!this.musicEnabled) return;
    if (this.audioPlayer && this.audioPlayer.src && !this.audioPlayer.ended) {
      this.audioPlayer.volume = this.musicVolume;
      this.audioPlayer.play().then(() => { this.isMusicPlaying = true; this.notifyPlayState(); }).catch(() => {});
      return;
    }
    this.startContinuousSoundtrack();
  }
  public toggleMusic(): boolean {
    if (this.isMusicPlaying) { this.pauseMusic(); return false; }
    this.resumeMusic(); return true;
  }

  public setSoundEnabled(enabled: boolean) {
    this.soundEnabled = enabled;
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    if (!enabled) {
      this.pauseMusic();
    } else {
      this.resumeMusic();
    }
  }

  public setMusicVolume(volPercent: number) {
    this.musicVolume = Math.max(0, Math.min(1, volPercent / 100));
    if (this.audioPlayer) {
      this.audioPlayer.volume = this.musicVolume;
    }
  }

  public setSfxVolume(volPercent: number) {
    this.sfxVolume = Math.max(0, Math.min(1, volPercent / 100));
  }

  public isEnabled(): boolean {
    return this.soundEnabled;
  }

  public isMusicOn(): boolean {
    return this.musicEnabled;
  }

  public getCurrentTrack(): SoundtrackTrackInfo {
    return HOLLYWOOD_SOUNDTRACK_PLAYLIST[this.currentTrackIndex];
  }

  // ==========================================
  // PLAYLIST AUDIO ENGINE (ACTUAL AUDIO FILES)
  // ==========================================

  public playMusicTrack(mode?: MusicTrackMode) {
    if (!this.musicEnabled || this.userPaused) return;
    const mood = mode ? MOOD_FOR_MODE[mode] : undefined;
    if (mood && this.getCurrentTrack().mood !== mood) {
      this.playTrackAtIndex(HOLLYWOOD_SOUNDTRACK_PLAYLIST.indexOf(trackForMood(mood)));
      return;
    }
    if (this.isMusicPlaying && this.audioPlayer && !this.audioPlayer.paused) return;
    this.startContinuousSoundtrack();
  }
  public playMood(mood: MusicMood) { this.playMusicTrack(mood); }

  public startContinuousSoundtrack() {
    if (!this.musicEnabled || this.userPaused) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    if (this.isMusicPlaying && this.audioPlayer && !this.audioPlayer.paused) return;

    this.ensureGlobalUnlock();
    this.playTrackAtIndex(this.currentTrackIndex);
  }

  public playNextTrack() {
    const nextIdx = (this.currentTrackIndex + 1) % HOLLYWOOD_SOUNDTRACK_PLAYLIST.length;
    this.playTrackAtIndex(nextIdx);
  }

  public playPrevTrack() {
    const prevIdx = (this.currentTrackIndex - 1 + HOLLYWOOD_SOUNDTRACK_PLAYLIST.length) % HOLLYWOOD_SOUNDTRACK_PLAYLIST.length;
    this.playTrackAtIndex(prevIdx);
  }

  public playTrackAtIndex(index: number) {
    if (typeof window === 'undefined') return;
    this.userPaused = false;

    this.currentTrackIndex = index % HOLLYWOOD_SOUNDTRACK_PLAYLIST.length;
    const track = HOLLYWOOD_SOUNDTRACK_PLAYLIST[this.currentTrackIndex];

    // Notify listeners of track change
    this.onTrackChangeCallbacks.forEach((cb) => {
      try { cb(track); } catch {}
    });

    try {
      if (!this.audioPlayer) {
        this.audioPlayer = new Audio();
        this.audioPlayer.addEventListener('ended', () => {
          this.playNextTrack();
        });
      }

      // Bundled offline: fetch base64 AAC text, decode to blob URL (cached).
      const cached = this.blobCache.get(track.filename);
      if (cached) { this.audioPlayer.src = cached; }
      else {
        const player = this.audioPlayer;
        fetch(`/audio/vocal/${track.filename}`).then(r=>r.text()).then(txt=>{
          const url = URL.createObjectURL(new Blob([decodeBase64Audio(txt) as BlobPart], {type:'audio/mp4'}));
          this.blobCache.set(track.filename, url);
          if (this.getCurrentTrack().filename===track.filename) { player.src=url; if (!this.userPaused && document.visibilityState === 'visible') player.play().then(()=>{this.isMusicPlaying=true; this.notifyPlayState();}).catch(()=>{}); }
        }).catch(()=>{});
        return;
      }
      this.audioPlayer.volume = this.musicVolume;
      this.audioPlayer.currentTime = 0;

      const playPromise = this.audioPlayer.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            this.isMusicPlaying = true;
            this.notifyPlayState();
          })
          .catch(() => {
            // Autoplay blocked prior to user gesture - retry on the first tap
            this.isMusicPlaying = false;
            this.ensureGlobalUnlock();
          });
      }
    } catch {}
  }

  public stopMusic() {
    this.pauseMusic();
  }

  // ==========================================
  // SOUND EFFECTS (SFX)
  // ==========================================

  public playClick() {
    if (!this.soundEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(580, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 0.05);

      gain.gain.setValueAtTime(0.18 * this.sfxVolume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    } catch {}
  }

  public playHover() {
    if (!this.soundEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(950, ctx.currentTime + 0.03);

      gain.gain.setValueAtTime(0.05 * this.sfxVolume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.03);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.03);
    } catch {}
  }

  public playSuccessSound() {
    this.playGoldChime();
  }

  public playGoldChime() {
    if (!this.soundEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.05);

        gain.gain.setValueAtTime(0.18 * this.sfxVolume, now + idx * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.05 + 0.25);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + idx * 0.05);
        osc.stop(now + idx * 0.05 + 0.25);
      });
    } catch {}
  }

  public playFanfare() {
    if (!this.soundEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.08);

        gain.gain.setValueAtTime(0.24 * this.sfxVolume, now + i * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.4);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + i * 0.08);
        osc.stop(now + i * 0.08 + 0.4);
      });
    } catch {}
  }

  public playLevelUp() {
    if (!this.soundEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const chord = [392, 493.88, 587.33, 783.99];
      chord.forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);

        gain.gain.setValueAtTime(0.16 * this.sfxVolume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.8);
      });
    } catch {}
  }

  public playCameraFlash() {
    if (!this.soundEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const bufferSize = ctx.sampleRate * 0.08;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1200, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.2 * this.sfxVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      noise.start(now);
    } catch {}
  }

  public playApplause() {
    if (!this.soundEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const duration = 2.2;
      const bufferSize = ctx.sampleRate * duration;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);

      for (let i = 0; i < bufferSize; i++) {
        const env = Math.sin((i / bufferSize) * Math.PI);
        const clapPulse = Math.random() > 0.8 ? 1 : 0.2;
        data[i] = (Math.random() * 2 - 1) * env * clapPulse;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1000, now);
      filter.Q.setValueAtTime(1.5, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.22 * this.sfxVolume, now);
      gain.gain.linearRampToValueAtTime(0.3 * this.sfxVolume, now + 0.5);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      noise.start(now);
    } catch {}
  }

  public playMoneyReceived() {
    this.playGoldChime();
  }

  public playMoneySpent() {
    if (!this.soundEnabled) return;
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.exponentialRampToValueAtTime(200, now + 0.12);

      gain.gain.setValueAtTime(0.15 * this.sfxVolume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.12);
    } catch {}
  }

  public playContractSigned() {
    this.playFanfare();
  }

  public playAwardWon() {
    this.playApplause();
    setTimeout(() => this.playFanfare(), 300);
  }
}

export const soundService = new SoundService();

// First-gesture unlock only (once). Roadmap 3 #1: the old every-tap
// listeners restarted music after the player pressed pause — removed.
if (typeof window !== 'undefined') {
  soundService.ensureGlobalUnlock();
  soundService.ensureLifecyclePause();
}
