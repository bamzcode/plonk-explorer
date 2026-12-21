/**
 * Whether a sound is speech, music or something else, guessed from how it sounds: the game's files do not say. Speech
 * stops and starts several times a second, with pauses between words; music is tonal and goes on; wind, waves and
 * engines are neither.
 */

export type Heard = 'speech' | 'music' | 'other';

export type Features = {
  /** Seconds listened to. */
  seconds: number;
  /** Share of 20 ms frames much quieter than the sound's average: the pauses of speech. */
  quiet: number;
  /** Share of the loudness changes that come 3 to 7 times a second: syllables. */
  syllables: number;
  /** How noise-like the sound is, from 0 (pure tones) to 1 (noise). */
  noise: number;
  /** The sound is all but silent. */
  silent: boolean;
};

const FRAME = 0.02;
const FFT = 1024;

/** Power spectrum of `samples` (length `FFT`), bins 0 to FFT / 2. */
function spectrum(samples: Float32Array): Float64Array {
  const re = new Float64Array(FFT);
  const im = new Float64Array(FFT);
  for (let index = 0; index < FFT; index++) {
    // A Hann window, so a frame's edges do not ring.
    re[index] = (samples[index] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * index) / (FFT - 1)));
  }
  for (let i = 1, j = 0; i < FFT; i++) {
    let bit = FFT >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j] ?? 0, re[i] ?? 0];
      [im[i], im[j]] = [im[j] ?? 0, im[i] ?? 0];
    }
  }
  for (let size = 2; size <= FFT; size <<= 1) {
    const turn = (-2 * Math.PI) / size;
    for (let start = 0; start < FFT; start += size) {
      for (let k = 0; k < size / 2; k++) {
        const wr = Math.cos(turn * k);
        const wi = Math.sin(turn * k);
        const a = start + k;
        const b = a + size / 2;
        const tr = (re[b] ?? 0) * wr - (im[b] ?? 0) * wi;
        const ti = (re[b] ?? 0) * wi + (im[b] ?? 0) * wr;
        re[b] = (re[a] ?? 0) - tr;
        im[b] = (im[a] ?? 0) - ti;
        re[a] = (re[a] ?? 0) + tr;
        im[a] = (im[a] ?? 0) + ti;
      }
    }
  }
  const power = new Float64Array(FFT / 2 + 1);
  for (let bin = 0; bin <= FFT / 2; bin++) power[bin] = (re[bin] ?? 0) ** 2 + (im[bin] ?? 0) ** 2;
  return power;
}

/** Wiener entropy of a power spectrum: geometric over arithmetic mean, 0 for a pure tone, 1 for white noise. */
function flatness(power: Float64Array, low: number, high: number): number {
  let logs = 0;
  let sum = 0;
  for (let bin = low; bin < high; bin++) {
    const value = (power[bin] ?? 0) + 1e-12;
    logs += Math.log(value);
    sum += value;
  }
  const count = high - low;
  return Math.exp(logs / count) / (sum / count);
}

/** What `samples` (one channel at `rate` Hz) sound like. */
export function featuresOf(samples: Float32Array, rate: number): Features {
  const frame = Math.max(Math.round(rate * FRAME), 1);
  const frames = Math.floor(samples.length / frame);
  const loudness = new Float64Array(frames);
  for (let at = 0; at < frames; at++) {
    let sum = 0;
    for (let index = at * frame; index < (at + 1) * frame; index++) sum += (samples[index] ?? 0) ** 2;
    loudness[at] = Math.sqrt(sum / frame);
  }
  const mean = loudness.reduce((sum, value) => sum + value, 0) / Math.max(frames, 1);
  const seconds = samples.length / rate;
  if (frames < 10 || mean < 1e-3) return { seconds, quiet: 0, syllables: 0, noise: 0, silent: true };

  let quiet = 0;
  for (const value of loudness) if (value < mean * 0.3) quiet += 1;

  // How the loudness changes, as a spectrum of its own (50 values a second): speech peaks at 3 to 7 changes a second.
  const centred = loudness.map((value) => value - mean);
  let band = 0;
  let total = 0;
  const top = Math.min(Math.floor(frames / 2), frames);
  for (let k = 1; k < top; k++) {
    const hertz = (k * (1 / FRAME)) / frames;
    if (hertz > 20) break;
    let re = 0;
    let im = 0;
    for (let at = 0; at < frames; at++) {
      const angle = (-2 * Math.PI * k * at) / frames;
      re += (centred[at] ?? 0) * Math.cos(angle);
      im += (centred[at] ?? 0) * Math.sin(angle);
    }
    const power = re * re + im * im;
    total += power;
    if (hertz >= 3 && hertz <= 7) band += power;
  }

  // Noise-likeness of the louder frames, over 100 Hz to 5 kHz.
  const low = Math.max(Math.floor((100 * FFT) / rate), 1);
  const high = Math.min(Math.floor((5000 * FFT) / rate), FFT / 2);
  const flat: number[] = [];
  const step = Math.max(Math.floor((samples.length - FFT) / 24), FFT);
  for (let start = 0; start + FFT <= samples.length && flat.length < 24; start += step) {
    const at = Math.floor((start + FFT / 2) / frame);
    if ((loudness[at] ?? 0) < mean * 0.5) continue;
    flat.push(flatness(spectrum(samples.subarray(start, start + FFT)), low, high));
  }
  flat.sort((a, b) => a - b);

  return {
    seconds,
    quiet: quiet / frames,
    syllables: total > 0 ? band / total : 0,
    noise: flat[Math.floor(flat.length / 2)] ?? 1,
    silent: false,
  };
}

/** Speech, music or something else, from what a sound sounds like. */
export function judge(features: Features): Heard {
  if (features.silent || features.seconds < 0.8) return 'other';
  if (features.noise > 0.35) return 'other';
  const speech = features.quiet >= 0.12 && features.syllables >= 0.3;
  if (speech) return 'speech';
  // Most effects are short; an engine's steady hum would otherwise pass for a tune.
  if (features.seconds >= 6 && features.quiet < 0.35) return 'music';
  return 'other';
}

/** The first `seconds` of a decoded sound, its channels mixed to one. */
export function mixDown(channels: Float32Array[], rate: number, seconds = 30): Float32Array {
  const length = Math.min(channels[0]?.length ?? 0, Math.round(rate * seconds));
  const mixed = new Float32Array(length);
  for (const channel of channels) {
    for (let index = 0; index < length; index++) mixed[index] = (mixed[index] ?? 0) + (channel[index] ?? 0);
  }
  if (channels.length > 1)
    for (let index = 0; index < length; index++) mixed[index] = (mixed[index] ?? 0) / channels.length;
  return mixed;
}

/** Listens to the sound file `bytes` (Ogg Opus or WAV) and guesses what it is. */
export async function listen(bytes: ArrayBuffer): Promise<Heard> {
  const context = new OfflineAudioContext(1, 1, 44100);
  const decoded = await context.decodeAudioData(bytes);
  const channels = Array.from({ length: decoded.numberOfChannels }, (_, index) => decoded.getChannelData(index));
  return judge(featuresOf(mixDown(channels, decoded.sampleRate), decoded.sampleRate));
}

// What was heard, kept on this computer so a bank is listened to once.

const HEARD = 'plonk.heard';
let heardKept: Record<string, Heard> | null = null;

function heardStore(): Record<string, Heard> {
  if (heardKept) return heardKept;
  heardKept = {};
  try {
    const value: unknown = JSON.parse(localStorage.getItem(HEARD) ?? '{}');
    if (typeof value === 'object' && value !== null) {
      for (const [key, heard] of Object.entries(value)) {
        if (heard === 'speech' || heard === 'music' || heard === 'other') heardKept[key] = heard;
      }
    }
  } catch {
    // Nothing kept: it is listened to again.
  }
  return heardKept;
}

/** What the sound `key` was heard to be, if it was listened to. */
export function heardOf(key: string): Heard | undefined {
  return heardStore()[key];
}

export function rememberHeard(key: string, heard: Heard): void {
  heardStore()[key] = heard;
  localStorage.setItem(HEARD, JSON.stringify(heardStore()));
}
