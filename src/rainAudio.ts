/** Diffuse stereo rain on the water and paving. */
export function rainAudio() {
  let context: AudioContext | undefined
  let shelterFilter: BiquadFilterNode | undefined
  let level: GainNode | undefined
  let master: GainNode | undefined
  let volume = 1
  let enabled = true
  let indoor = false
  let resuming = false

  function shelter(inside: boolean) {
    indoor = inside
    if (!context || !shelterFilter || !level) return
    shelterFilter.frequency.setTargetAtTime(inside ? 1900 : 4800, context.currentTime, .34)
    level.gain.setTargetAtTime(inside ? .065 : .10, context.currentTime, .34)
  }
  function start(inside: boolean) {
    if (!enabled || !window.AudioContext || document.hidden) return
    if (!context) {
      context = new AudioContext()
      const rate = context.sampleRate
      shelterFilter = context.createBiquadFilter()
      shelterFilter.type = 'lowpass'
      shelterFilter.Q.value = .55
      level = context.createGain()
      level.gain.value = 0
      master = context.createGain()
      master.gain.value = volume
      shelterFilter.connect(level).connect(master).connect(context.destination)
      const buffer = context.createBuffer(2, rate * 29, rate)
      const left = buffer.getChannelData(0), right = buffer.getChannelData(1)
      // Many overlapping, unpitched splashes spread across the canal.
      // Wrap their tails so the same rain texture continues across the loop seam.
      for (let t = 0; t < buffer.duration; t += .003 + Math.random() * .009) {
        const startSample = Math.floor(t * rate)
        const duration = .035 + Math.random() * .085
        const count = Math.ceil(duration * rate)
        const attack = rate * (.002 + Math.random() * .005)
        const decay = Math.exp(-4 / count)
        const smooth = 1 - Math.exp(-2 * Math.PI * (1500 + Math.random() * 3200) / rate)
        const gain = 1.25 * (.026 + Math.random() ** 2 * .056)
        const pan = Math.random()
        const nearLeft = gain * Math.sqrt(1 - pan), nearRight = gain * Math.sqrt(pan)
        let grain = 0, tail = 1, index = startSample
        for (let i = 0; i < count; i++) {
          grain += smooth * (Math.random() * 2 - 1 - grain)
          const splash = grain * tail * Math.min(1, i / attack)
          left[index] += splash * nearLeft
          right[index] += splash * nearRight
          tail *= decay
          if (++index === left.length) index = 0
        }
      }
      const lowCut = context.createBiquadFilter()
      lowCut.type = 'highpass'
      lowCut.frequency.value = 770
      lowCut.Q.value = .65
      const source = context.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(lowCut).connect(shelterFilter)
      source.start()
      shelter(inside)
    }
    if (context.state === 'suspended' && !resuming) {
      resuming = true
      void context.resume().catch(() => {}).finally(() => { resuming = false })
    }
  }
  return {
    start, shelter,
    setVolume(value: number) {
      volume = value
      if (context && master) master.gain.setTargetAtTime(volume, context.currentTime, .025)
    },
    meow(call: number) {
      if (!enabled || !context || !level || context.state !== 'running' || document.hidden) return
      const now = context.currentTime, length = call === 1 ? 1.03 : .87
      const voice = context.createOscillator(), envelope = context.createGain()
      voice.type = 'sawtooth'
      voice.frequency.setValueAtTime(call === 1 ? 510 : 465, now)
      voice.frequency.exponentialRampToValueAtTime(call === 1 ? 765 : 665, now + length * .25)
      voice.frequency.exponentialRampToValueAtTime(call === 1 ? 465 : 395, now + length)
      envelope.gain.setValueAtTime(.0001, now)
      envelope.gain.exponentialRampToValueAtTime(.36, now + .055)
      envelope.gain.exponentialRampToValueAtTime(.26, now + length * .70)
      envelope.gain.exponentialRampToValueAtTime(.0001, now + length)
      envelope.connect(level)
      const vowels = [context.createBiquadFilter(), context.createBiquadFilter()]
      vowels.forEach((filter, i) => {
        filter.type = 'bandpass'
        filter.Q.value = i ? 3.8 : 2
        filter.frequency.setValueAtTime(i ? 2800 : 950, now)
        filter.frequency.exponentialRampToValueAtTime(i ? 1550 : 640, now + length)
        voice.connect(filter).connect(envelope)
      })
      voice.onended = () => {
        voice.disconnect()
        for (const filter of vowels) filter.disconnect()
        envelope.disconnect()
      }
      voice.start(now)
      voice.stop(now + length)
    },
    setEnabled(value: boolean, inside: boolean) {
      enabled = value
      if (enabled) start(inside)
      else if (context) void context.suspend().catch(() => {})
    },
    setHidden(hidden: boolean) {
      if (!context) return
      if (hidden) void context.suspend().catch(() => {})
      else start(indoor)
    },
    dispose() { if (context) void context.close() },
  }
}
