// Pure Web Audio 16-bit inspired synthesizer — zero external assets, 100% offline!

type TrackId =
  | 'title'
  | 'overworld'
  | 'plains'
  | 'underground'
  | 'forest'
  | 'ghost'
  | 'volcano'
  | 'castle'
  | 'palace'
  | 'water'
  | 'snow'
  | 'sky'
  | 'star_road'
  | 'star'
  | 'boss'
  | 'none';

const NOTE_FREQ: Record<string, number> = {
  C2: 65.41, D2: 73.42, Eb2: 77.78, E2: 82.41, F2: 87.31, Fs2: 92.5, G2: 98.0, Ab2: 103.83, A2: 110.0, Bb2: 116.54, B2: 123.47,
  C3: 130.81, Cs3: 138.59, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.0, G3: 196.0, Ab3: 207.65, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, Ab4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, Ab5: 830.61, A5: 880.0, Bb5: 932.33, B5: 987.77,
  C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98,
};

interface TrackDef {
  tempo: number; // steps per second (16th/8th feel)
  lead: Array<string | null>;
  bass: Array<string | null>;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  leadGain: number;
  bassGain: number;
}

const TRACKS: Record<Exclude<TrackId, 'none'>, TrackDef> = {
  title: {
    tempo: 6.2,
    leadWave: 'triangle',
    bassWave: 'square',
    leadGain: 0.08,
    bassGain: 0.035,
    lead: [
      'G4', null, 'C5', null, 'E5', null, 'G5', 'F5', 'E5', null, 'D5', null, 'C5', null, null, null,
      'A4', null, 'C5', null, 'F5', null, 'A5', 'G5', 'F5', null, 'E5', null, 'D5', null, null, null,
      'B4', null, 'D5', null, 'G5', null, 'F5', null, 'E5', null, 'D5', null, 'C5', null, 'E5', null,
      'D5', null, 'G4', null, 'B4', null, 'D5', null, 'C5', null, null, null, null, null, null, null,
    ],
    bass: [
      'C3', null, 'G3', null, 'C3', null, 'G3', null, 'C3', null, 'G3', null, 'E3', null, 'G3', null,
      'F3', null, 'C3', null, 'F3', null, 'C3', null, 'D3', null, 'A3', null, 'D3', null, 'A3', null,
      'G3', null, 'D3', null, 'G3', null, 'B2', null, 'C3', null, 'E3', null, 'A2', null, 'E3', null,
      'G3', null, 'D3', null, 'G3', null, 'F3', null, 'C3', null, null, null, null, null, null, null,
    ],
  },
  overworld: {
    tempo: 5.2,
    leadWave: 'triangle',
    bassWave: 'triangle',
    leadGain: 0.075,
    bassGain: 0.055,
    lead: [
      'E5', 'D5', 'C5', null, 'G4', null, 'C5', null, 'D5', null, 'E5', null, 'G5', null, null, null,
      'F5', 'E5', 'D5', null, 'A4', null, 'D5', null, 'E5', null, 'F5', null, 'A5', null, null, null,
      'G5', null, 'E5', null, 'C5', null, 'D5', null, 'E5', null, 'C5', null, 'A4', null, null, null,
      'B4', null, 'D5', null, 'G5', null, 'F5', null, 'E5', null, 'D5', null, 'C5', null, null, null,
    ],
    bass: [
      'C3', null, null, null, 'G2', null, null, null, 'C3', null, null, null, 'E3', null, null, null,
      'F2', null, null, null, 'C3', null, null, null, 'D3', null, null, null, 'A2', null, null, null,
      'C3', null, null, null, 'G2', null, null, null, 'A2', null, null, null, 'E3', null, null, null,
      'G2', null, null, null, 'B2', null, null, null, 'G2', null, 'F2', null, 'C3', null, null, null,
    ],
  },
  plains: {
    tempo: 7.4,
    leadWave: 'square',
    bassWave: 'triangle',
    leadGain: 0.05,
    bassGain: 0.065,
    lead: [
      'C5', null, 'E5', 'G5', null, 'E5', 'A5', null, 'G5', null, 'F5', 'E5', 'D5', null, 'B4', null,
      'C5', null, 'G4', null, 'E5', 'F5', 'G5', null, 'A5', 'G5', 'F5', 'E5', 'D5', null, null, null,
      'E5', null, 'F5', 'G5', null, 'C6', 'B5', null, 'A5', null, 'G5', 'F5', 'E5', null, 'D5', null,
      'C5', 'D5', 'E5', null, 'G5', null, 'F5', 'D5', 'C5', null, 'G4', null, 'C5', null, null, null,
    ],
    bass: [
      'C3', null, 'G3', null, 'C3', null, 'G3', null, 'F3', null, 'C3', null, 'G3', null, 'D3', null,
      'C3', null, 'G3', null, 'E3', null, 'C3', null, 'F3', null, 'D3', null, 'G3', null, 'G2', null,
      'C3', null, 'E3', null, 'G3', null, 'E3', null, 'F3', null, 'A3', null, 'C3', null, 'G3', null,
      'A2', null, 'E3', null, 'F3', null, 'G3', null, 'C3', null, 'G2', null, 'C3', null, null, null,
    ],
  },
  underground: {
    tempo: 6.2,
    leadWave: 'triangle',
    bassWave: 'square',
    leadGain: 0.08,
    bassGain: 0.035,
    lead: [
      'C4', 'G4', 'C5', null, 'Eb5', 'D5', 'C5', null, 'Bb4', null, 'Ab4', null, 'G4', null, null, null,
      'F4', 'Ab4', 'C5', null, 'D5', 'C5', 'Bb4', null, 'Ab4', null, 'G4', null, 'F4', null, null, null,
      'G4', 'B4', 'D5', null, 'F5', 'Eb5', 'D5', null, 'C5', null, 'G4', null, 'Eb4', null, 'D4', null,
      'C4', null, 'G3', null, 'C4', 'Eb4', 'G4', null, 'F4', 'Eb4', 'D4', 'B3', 'C4', null, null, null,
    ],
    bass: [
      'C2', null, 'C3', null, 'G2', null, 'C3', null, 'Bb2', null, 'F2', null, 'G2', null, 'D2', null,
      'F2', null, 'C3', null, 'Ab2', null, 'F2', null, 'Bb2', null, 'G2', null, 'F2', null, 'C2', null,
      'G2', null, 'D3', null, 'B2', null, 'G2', null, 'C3', null, 'G2', null, 'Eb2', null, 'G2', null,
      'C2', null, 'G2', null, 'C3', null, 'G2', null, 'G2', null, 'B2', null, 'C2', null, null, null,
    ],
  },
  forest: {
    tempo: 6.8,
    leadWave: 'triangle',
    bassWave: 'triangle',
    leadGain: 0.08,
    bassGain: 0.06,
    lead: [
      'D5', null, 'F5', 'A5', null, 'G5', 'F5', null, 'E5', null, 'D5', 'C5', 'A4', null, null, null,
      'Bb4', null, 'D5', 'F5', null, 'E5', 'D5', null, 'C5', null, 'E5', 'G5', 'A5', null, null, null,
      'G5', 'F5', 'E5', null, 'D5', null, 'F5', null, 'E5', 'D5', 'C5', null, 'Bb4', null, 'A4', null,
      'G4', null, 'Bb4', 'D5', null, 'A4', 'Cs5', 'E5', 'D5', null, null, null, null, null, null, null,
    ],
    bass: [
      'D3', null, 'A2', null, 'D3', null, 'F3', null, 'C3', null, 'G2', null, 'A2', null, 'E3', null,
      'Bb2', null, 'F2', null, 'Bb2', null, 'D3', null, 'C3', null, 'G2', null, 'A2', null, 'Cs3', null,
      'G2', null, 'D3', null, 'D3', null, 'A2', null, 'C3', null, 'G2', null, 'Bb2', null, 'F2', null,
      'G2', null, 'D3', null, 'A2', null, 'E3', null, 'D3', null, 'A2', null, 'D3', null, null, null,
    ],
  },
  ghost: {
    tempo: 4.5,
    leadWave: 'sine',
    bassWave: 'sawtooth',
    leadGain: 0.085,
    bassGain: 0.025,
    lead: [
      'D5', null, 'Eb5', null, 'Cs5', null, 'D5', null, null, 'Bb4', null, 'A4', null, 'Ab4', null, null,
      'F4', null, 'Fs4', null, 'G4', null, 'Bb4', null, 'A4', null, null, null, 'E4', null, null, null,
      'A4', null, 'Cs5', null, 'E5', null, 'F5', null, 'E5', null, 'Cs5', null, 'Bb4', null, 'A4', null,
      'D5', null, 'Bb4', null, 'G4', null, 'Cs5', null, 'D5', null, null, null, null, null, null, null,
    ],
    bass: [
      'D2', null, null, 'A2', null, null, 'D2', null, 'Bb2', null, null, 'F2', null, null, 'E2', null,
      'F2', null, null, 'C3', null, null, 'G2', null, 'A2', null, null, 'E2', null, null, 'A2', null,
      'A2', null, null, 'E3', null, null, 'A2', null, 'F2', null, null, 'C3', null, null, 'E2', null,
      'D2', null, null, 'G2', null, null, 'A2', null, 'D2', null, null, null, null, null, null, null,
    ],
  },
  volcano: {
    tempo: 8.2,
    leadWave: 'sawtooth',
    bassWave: 'square',
    leadGain: 0.04,
    bassGain: 0.045,
    lead: [
      'E4', 'E4', 'G4', 'E4', 'A4', null, 'G4', 'F4', 'E4', null, 'D4', 'E4', 'C4', null, 'B3', null,
      'E4', 'E4', 'G4', 'E4', 'B4', null, 'A4', 'G4', 'Fs4', null, 'E4', 'D4', 'E4', null, null, null,
      'C5', 'B4', 'A4', 'G4', 'Fs4', null, 'A4', null, 'B4', 'A4', 'G4', 'Fs4', 'E4', null, 'B3', null,
      'C4', 'D4', 'E4', 'G4', 'Fs4', 'E4', 'D4', 'B3', 'E4', null, null, null, null, null, null, null,
    ],
    bass: [
      'E2', null, 'E2', null, 'G2', null, 'A2', null, 'E2', null, 'E2', null, 'D2', null, 'B2', null,
      'E2', null, 'E2', null, 'G2', null, 'B2', null, 'A2', null, 'Fs2', null, 'E2', null, 'B2', null,
      'C3', null, 'A2', null, 'D3', null, 'A2', null, 'B2', null, 'G2', null, 'E2', null, 'B2', null,
      'C3', null, 'D3', null, 'B2', null, 'Fs2', null, 'E2', null, 'B2', null, 'E2', null, null, null,
    ],
  },
  castle: {
    tempo: 7.0,
    leadWave: 'sawtooth',
    bassWave: 'square',
    leadGain: 0.042,
    bassGain: 0.045,
    lead: [
      'C4', 'Eb4', 'G4', 'Fs4', 'F4', 'Eb4', 'D4', null, 'C4', 'Eb4', 'G4', 'Ab4', 'G4', 'F4', 'Eb4', null,
      'D4', 'F4', 'Ab4', 'G4', 'F4', 'Eb4', 'D4', null, 'B3', 'D4', 'G4', 'F4', 'Eb4', 'D4', 'C4', null,
      'G4', null, 'C5', null, 'B4', 'Ab4', 'G4', null, 'F4', null, 'Ab4', null, 'G4', 'F4', 'D4', null,
      'Eb4', 'D4', 'C4', 'B3', 'C4', 'G3', 'B3', 'D4', 'C4', null, null, null, null, null, null, null,
    ],
    bass: [
      'C2', 'C2', 'G2', 'C2', 'Ab2', 'Ab2', 'G2', null, 'C2', 'C2', 'G2', 'C2', 'F2', 'F2', 'G2', null,
      'D2', 'D2', 'Ab2', 'D2', 'G2', 'G2', 'F2', null, 'G2', 'G2', 'B2', 'G2', 'C2', 'B2', 'C2', null,
      'C2', 'G2', 'C3', 'G2', 'Ab2', 'Eb3', 'G2', 'D3', 'F2', 'C3', 'Ab2', 'C3', 'G2', 'D3', 'B2', 'G2',
      'C2', 'G2', 'Ab2', 'G2', 'C2', 'G2', 'B2', 'G2', 'C2', null, null, null, null, null, null, null,
    ],
  },
  boss: {
    tempo: 9.6,
    leadWave: 'sawtooth',
    bassWave: 'square',
    leadGain: 0.045,
    bassGain: 0.05,
    lead: [
      'D4', 'F4', 'A4', 'D5', 'Cs5', 'A4', 'G4', 'F4', 'E4', 'G4', 'Bb4', 'A4', 'G4', 'F4', 'E4', 'Cs4',
      'D4', 'F4', 'A4', 'D5', 'E5', 'D5', 'C5', 'Bb4', 'A4', 'Bb4', 'A4', 'G4', 'F4', 'E4', 'D4', null,
    ],
    bass: [
      'D2', 'D3', 'D2', 'D3', 'Bb2', 'Bb2', 'A2', 'A2', 'G2', 'G3', 'G2', 'G3', 'A2', 'A3', 'A2', 'Cs3',
      'D2', 'D3', 'D2', 'D3', 'C3', 'C3', 'Bb2', 'Bb2', 'A2', 'A3', 'G2', 'G3', 'A2', 'Cs3', 'D2', null,
    ],
  },
  palace: {
    tempo: 7.8,
    leadWave: 'triangle',
    bassWave: 'triangle',
    leadGain: 0.08,
    bassGain: 0.06,
    lead: [
      'G4', 'B4', 'D5', 'G5', null, 'E5', 'D5', 'B4', 'C5', 'E5', 'G5', 'A5', null, 'G5', 'E5', 'C5',
      'A4', 'C5', 'E5', 'G5', null, 'F5', 'D5', 'C5', 'B4', 'D5', 'G5', 'F5', 'E5', 'D5', 'C5', null,
    ],
    bass: [
      'G2', null, 'D3', null, 'G2', null, 'B2', null, 'C3', null, 'G3', null, 'C3', null, 'E3', null,
      'A2', null, 'E3', null, 'D3', null, 'A2', null, 'G2', null, 'D3', null, 'G2', null, 'C3', null,
    ],
  },
  water: {
    tempo: 4.4,
    leadWave: 'sine',
    bassWave: 'triangle',
    leadGain: 0.085,
    bassGain: 0.055,
    lead: [
      'G4', 'B4', 'D5', 'E5', 'D5', null, 'B4', null, 'A4', 'C5', 'E5', 'F5', 'E5', null, 'C5', null,
      'B4', 'D5', 'G5', 'F5', 'E5', 'D5', 'C5', 'B4', 'A4', null, 'D5', null, 'C5', null, null, null,
    ],
    bass: [
      'G2', null, 'D3', null, 'G2', null, 'D3', null, 'A2', null, 'E3', null, 'A2', null, 'E3', null,
      'G2', null, 'B2', null, 'C3', null, 'G2', null, 'D3', null, 'G2', null, 'C3', null, null, null,
    ],
  },
  snow: {
    tempo: 6.4,
    leadWave: 'triangle',
    bassWave: 'sine',
    leadGain: 0.085,
    bassGain: 0.06,
    lead: [
      'E5', null, 'G5', 'B5', 'A5', null, 'G5', 'E5', 'D5', null, 'Fs5', 'A5', 'G5', null, 'E5', null,
      'C5', null, 'E5', 'G5', 'B5', null, 'A5', 'G5', 'Fs5', 'E5', 'D5', 'Fs5', 'E5', null, null, null,
    ],
    bass: [
      'E3', null, 'B2', null, 'E3', null, 'B2', null, 'D3', null, 'A2', null, 'G2', null, 'B2', null,
      'C3', null, 'G2', null, 'C3', null, 'G2', null, 'D3', null, 'B2', null, 'E3', null, null, null,
    ],
  },
  sky: {
    tempo: 8.0,
    leadWave: 'square',
    bassWave: 'triangle',
    leadGain: 0.048,
    bassGain: 0.065,
    lead: [
      'G5', 'E5', 'C5', 'G5', 'A5', null, 'G5', 'E5', 'F5', 'D5', 'B4', 'F5', 'G5', null, 'E5', null,
      'C6', 'B5', 'A5', 'G5', 'F5', 'E5', 'D5', 'C5', 'D5', 'E5', 'F5', 'G5', 'E5', null, null, null,
    ],
    bass: [
      'C3', null, 'G3', null, 'F3', null, 'C3', null, 'G2', null, 'D3', null, 'C3', null, 'G3', null,
      'A2', null, 'E3', null, 'F3', null, 'C3', null, 'G2', null, 'D3', null, 'C3', null, null, null,
    ],
  },
  star_road: {
    tempo: 10.2,
    leadWave: 'triangle',
    bassWave: 'square',
    leadGain: 0.085,
    bassGain: 0.036,
    lead: [
      'C5', 'E5', 'G5', 'C6', 'B5', 'G5', 'E5', 'G5', 'A5', 'C6', 'E6', 'C6', 'B5', 'G5', 'D5', 'G5',
      'F5', 'A5', 'C6', 'F5', 'E5', 'G5', 'C6', 'G5', 'D5', 'Fs5', 'A5', 'D6', 'G5', 'B5', 'D6', null,
    ],
    bass: [
      'C3', null, 'G3', null, 'E3', null, 'G3', null, 'F3', null, 'C3', null, 'G3', null, 'D3', null,
      'D3', null, 'A3', null, 'C3', null, 'G3', null, 'D3', null, 'A3', null, 'G3', null, 'B2', null,
    ],
  },
  star: {
    tempo: 11.5,
    leadWave: 'square',
    bassWave: 'triangle',
    leadGain: 0.055,
    bassGain: 0.065,
    lead: [
      'C5', 'C5', 'C5', 'D5', 'E5', 'C5', 'E5', 'G5', 'A5', 'G5', 'F5', 'E5', 'D5', 'C5', 'D5', 'E5',
      'F5', 'F5', 'F5', 'E5', 'D5', 'F5', 'A5', 'G5', 'F5', 'E5', 'D5', 'C5', 'B4', 'C5', 'D5', 'G5',
    ],
    bass: [
      'C3', 'G3', 'C3', 'G3', 'C3', 'G3', 'E3', 'G3', 'F3', 'C3', 'F3', 'C3', 'G3', 'D3', 'G3', 'D3',
      'F3', 'C3', 'F3', 'C3', 'D3', 'A3', 'D3', 'A3', 'G3', 'D3', 'G3', 'B2', 'C3', 'G3', 'B2', 'G2',
    ],
  },
};

export class RetroAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted = false;
  private currentTrack: TrackId = 'none';
  private stepIndex = 0;
  private timerId: number | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(m ? 0 : 0.75, this.ctx.currentTime);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.75;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public playMusic(track: TrackId): void {
    if (this.currentTrack === track) return;
    this.currentTrack = track;
    this.stepIndex = 0;
    this.stopScheduler();
    if (track === 'none') return;

    const def = TRACKS[track];
    const intervalMs = Math.round(1000 / def.tempo);
    const tick = () => {
      if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') {
        return;
      }
      const now = this.ctx.currentTime;
      const dur = (1 / def.tempo) * 0.82;

      const leadNote = def.lead[this.stepIndex % def.lead.length];
      if (leadNote && NOTE_FREQ[leadNote]) {
        this.tone(NOTE_FREQ[leadNote], now, dur, def.leadWave, def.leadGain);
      }
      const bassNote = def.bass[this.stepIndex % def.bass.length];
      if (bassNote && NOTE_FREQ[bassNote]) {
        this.tone(NOTE_FREQ[bassNote], now, dur * 1.1, def.bassWave, def.bassGain);
      }
      this.stepIndex++;
    };
    this.timerId = window.setInterval(tick, intervalMs);
  }

  public stopMusic(): void {
    this.currentTrack = 'none';
    this.stopScheduler();
  }

  private stopScheduler(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType, gainVal: number, slideTo?: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), start + dur);
    }
    g.gain.setValueAtTime(0.001, start);
    g.gain.linearRampToValueAtTime(gainVal, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  private noise(start: number, dur: number, gainVal: number): void {
    if (!this.ctx || !this.masterGain) return;
    const sampleRate = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, start);
    g.gain.exponentialRampToValueAtTime(0.001, start + dur);
    src.connect(g);
    g.connect(this.masterGain);
    src.start(start);
    src.stop(start + dur);
  }

  public sfx(name: string): void {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    switch (name) {
      case 'jump':
        this.tone(240, t, 0.14, 'square', 0.08, 620);
        break;
      case 'spin':
        this.tone(420, t, 0.06, 'square', 0.07, 880);
        this.tone(520, t + 0.05, 0.07, 'square', 0.06, 980);
        break;
      case 'coin':
        this.tone(988, t, 0.07, 'square', 0.08);
        this.tone(1319, t + 0.065, 0.18, 'square', 0.075);
        break;
      case 'dragon_coin':
        [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, t + i * 0.06, 0.14, 'square', 0.08));
        break;
      case 'oneup':
        [523, 659, 784, 659, 1046, 1319].forEach((f, i) => this.tone(f, t + i * 0.07, 0.11, 'square', 0.08));
        break;
      case 'powerup':
        [330, 392, 494, 523, 587, 659, 784, 988, 1046].forEach((f, i) =>
          this.tone(f, t + i * 0.045, 0.08, 'triangle', 0.12)
        );
        break;
      case 'hurt':
        this.tone(360, t, 0.12, 'sawtooth', 0.09, 140);
        this.tone(260, t + 0.08, 0.18, 'square', 0.08, 90);
        break;
      case 'stomp':
        this.tone(190, t, 0.09, 'square', 0.1, 460);
        this.noise(t, 0.05, 0.05);
        break;
      case 'kick':
        this.tone(260, t, 0.08, 'square', 0.09, 120);
        this.noise(t, 0.06, 0.06);
        break;
      case 'fire':
        this.tone(720, t, 0.07, 'sawtooth', 0.06, 220);
        break;
      case 'bump':
        this.tone(160, t, 0.08, 'triangle', 0.12, 85);
        break;
      case 'break':
        this.noise(t, 0.14, 0.09);
        this.tone(140, t, 0.1, 'square', 0.07, 60);
        break;
      case 'spring':
        this.tone(200, t, 0.22, 'triangle', 0.12, 780);
        break;
      case 'cape':
        this.noise(t, 0.16, 0.045);
        this.tone(260, t, 0.16, 'triangle', 0.06, 540);
        break;
      case 'dino_tongue':
        this.tone(540, t, 0.06, 'triangle', 0.09, 260);
        this.tone(320, t + 0.05, 0.06, 'triangle', 0.08, 480);
        break;
      case 'dino_mount':
        this.tone(330, t, 0.08, 'triangle', 0.1, 660);
        this.tone(440, t + 0.07, 0.12, 'square', 0.06, 880);
        break;
      case 'switch':
        this.noise(t, 0.18, 0.1);
        [220, 330, 440, 660, 880].forEach((f, i) => this.tone(f, t + i * 0.055, 0.14, 'square', 0.075));
        break;
      case 'checkpoint':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, t + i * 0.065, 0.14, 'triangle', 0.12));
        break;
      case 'goal':
        [523, 659, 784, 1046, 988, 784, 1046, 1319].forEach((f, i) =>
          this.tone(f, t + i * 0.09, i === 7 ? 0.45 : 0.12, 'square', 0.085)
        );
        break;
      case 'boss_roar':
        this.tone(130, t, 0.35, 'sawtooth', 0.11, 55);
        this.noise(t, 0.25, 0.06);
        break;
      case 'boss_hit':
        this.tone(320, t, 0.16, 'sawtooth', 0.11, 90);
        this.noise(t, 0.14, 0.1);
        break;
      case 'boss_defeat':
        [440, 392, 330, 262, 523, 659, 784, 1046, 1319].forEach((f, i) =>
          this.tone(f, t + i * 0.1, i === 8 ? 0.6 : 0.12, 'square', 0.09)
        );
        break;
      case 'death':
        [494, 440, 392, 349, 294, 247, 196].forEach((f, i) =>
          this.tone(f, t + i * 0.085, 0.13, 'square', 0.08)
        );
        break;
      case 'gameover':
        [392, 330, 262, 294, 247, 196].forEach((f, i) =>
          this.tone(f, t + i * 0.18, i === 5 ? 0.55 : 0.16, 'triangle', 0.12)
        );
        break;
      case 'map_move':
        this.tone(660, t, 0.04, 'triangle', 0.08, 780);
        break;
      case 'map_enter':
        [523, 784, 1046].forEach((f, i) => this.tone(f, t + i * 0.05, 0.11, 'triangle', 0.1));
        break;
      case 'pause':
        this.tone(587, t, 0.07, 'square', 0.07);
        this.tone(440, t + 0.07, 0.07, 'square', 0.07);
        break;
      case 'reserve':
        this.tone(784, t, 0.08, 'triangle', 0.11, 1175);
        break;
      case 'pswitch':
        [523, 659, 784, 1046, 1319].forEach((f, i) => this.tone(f, t + i * 0.04, 0.09, 'square', 0.075));
        break;
      case 'pswitch_tick':
        this.tone(880, t, 0.035, 'square', 0.045);
        break;
      case 'door':
        this.tone(190, t, 0.07, 'triangle', 0.1, 310);
        this.tone(310, t + 0.06, 0.09, 'triangle', 0.09, 220);
        break;
      case 'pipe':
        this.tone(420, t, 0.09, 'square', 0.07, 170);
        this.tone(340, t + 0.09, 0.09, 'square', 0.07, 140);
        this.tone(260, t + 0.18, 0.12, 'square', 0.07, 110);
        break;
      case 'noteblock':
        this.tone(523, t, 0.07, 'triangle', 0.12, 784);
        this.tone(784, t + 0.05, 0.1, 'triangle', 0.1, 1046);
        break;
      case 'dry_bones':
        this.noise(t, 0.09, 0.07);
        this.tone(360, t, 0.08, 'triangle', 0.08, 120);
        break;
      case 'bill':
        this.noise(t, 0.11, 0.07);
        this.tone(160, t, 0.14, 'sawtooth', 0.07, 65);
        break;
      case 'swim':
        this.tone(310, t, 0.08, 'sine', 0.09, 520);
        break;
      case 'key':
        [659, 784, 988, 1319, 1568].forEach((f, i) => this.tone(f, t + i * 0.055, 0.12, 'triangle', 0.11));
        break;
      case 'world_unlock':
        [523, 659, 784, 1046, 784, 1046, 1319, 1568].forEach((f, i) =>
          this.tone(f, t + i * 0.08, i === 7 ? 0.5 : 0.12, 'triangle', 0.12)
        );
        break;
      case 'carry':
        this.tone(420, t, 0.05, 'triangle', 0.08, 620);
        break;
      case 'cape_spin':
        this.noise(t, 0.09, 0.06);
        this.tone(380, t, 0.09, 'triangle', 0.08, 680);
        break;
      default:
        break;
    }
  }

  public dispose(): void {
    this.stopScheduler();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
