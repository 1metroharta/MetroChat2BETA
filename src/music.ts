/* Short melodies that play in stories. No files, no keys: a tiny synth. */

export type Track = { id: string; name: string; bpm: number; notes: [number, number][] }

/* Semitones from C4 (261.63 Hz). Durations are in beats. */
const c = (n: number) => 261.63 * Math.pow(2, n / 12)

export const TRACKS: Track[] = [
  {
    id: 'lofi',
    name: 'Lo-fi chill',
    bpm: 78,
    notes: [
      [c(0), 1], [c(4), 1], [c(7), 1], [c(4), 1],
      [c(2), 1], [c(5), 1], [c(9), 1], [c(5), 1],
      [c(0), 1], [c(4), 1], [c(7), 1], [c(11), 1],
      [c(7), 2], [c(4), 2],
    ],
  },
  {
    id: 'neon',
    name: 'Neon dreams',
    bpm: 104,
    notes: [
      [c(7), 1], [c(9), 1], [c(12), 1], [c(9), 1],
      [c(7), 1], [c(4), 1], [c(7), 2],
      [c(5), 1], [c(9), 1], [c(12), 1], [c(14), 1],
      [c(12), 2], [c(9), 2],
    ],
  },
  {
    id: 'morning',
    name: 'Утренний рассвет',
    bpm: 92,
    notes: [
      [c(4), 1], [c(7), 1], [c(11), 1], [c(12), 1],
      [c(11), 1], [c(7), 1], [c(4), 2],
      [c(2), 1], [c(6), 1], [c(9), 1], [c(11), 1],
      [c(9), 3],
    ],
  },
  {
    id: 'focus',
    name: 'Deep focus',
    bpm: 66,
    notes: [
      [c(-5), 2], [c(0), 2], [c(2), 2], [c(0), 2],
      [c(-3), 2], [c(2), 2], [c(5), 2], [c(2), 2],
      [c(-5), 4], [c(0), 4],
    ],
  },
  {
    id: 'night',
    name: 'Ночной город',
    bpm: 72,
    notes: [
      [c(-7), 1], [c(-3), 1], [c(0), 1], [c(-3), 1],
      [c(-5), 1], [c(-1), 1], [c(2), 1], [c(-1), 1],
      [c(-7), 2], [c(-5), 2], [c(0), 4],
    ],
  },
]

export const trackById = (id?: string) => TRACKS.find((t) => t.id === id)

export type Player = { stop: () => void; setVolume: (v: number) => void }

/** Plays the melody in a loop. Returns a handle to stop it. */
export function playTrack(track: Track, volume = 0.14): Player {
  const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext
  if (!Ctx) return { stop: () => {}, setVolume: () => {} }
  const ctx: AudioContext = new Ctx()
  const master = ctx.createGain()
  master.gain.value = volume
  master.connect(ctx.destination)
  const beat = 60 / track.bpm
  let timer: any = null
  let dead = false

  const schedule = () => {
    if (dead) return
    let t = ctx.currentTime + 0.08
    for (const [freq, beats] of track.notes) {
      const dur = beats * beat
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.linearRampToValueAtTime(1, t + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur * 0.92)
      osc.connect(gain)
      gain.connect(master)
      osc.start(t)
      osc.stop(t + dur)
      t += dur
    }
    const total = Math.max(0.4, t - ctx.currentTime)
    timer = setTimeout(schedule, total * 1000 - 60)
  }

  ctx.resume().then(schedule).catch(() => {})

  return {
    stop() {
      dead = true
      clearTimeout(timer)
      try {
        master.gain.value = 0
        ctx.close()
      } catch {}
    },
    setVolume(v: number) {
      try {
        master.gain.value = v
      } catch {}
    },
  }
}
