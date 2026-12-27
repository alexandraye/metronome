// The browser's audio clock keeps the clicks evenly spaced. The timer only
// checks which clicks need to be placed on that clock soon.
export function createMetronomeAudio(getTempo: () => number, getBeatsPerMeasure: () => number) {
  let context: AudioContext | null = null
  let output: GainNode | null = null
  let timer: number | undefined
  let nextBeatTime = 0
  let beatIndex = 0

  function scheduleClick(time: number, firstBeat: boolean) {
    if (!context || !output) return

    const oscillator = context.createOscillator()
    const envelope = context.createGain()

    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(firstBeat ? 920 : 690, time)
    envelope.gain.setValueAtTime(0.0001, time)
    envelope.gain.linearRampToValueAtTime(firstBeat ? 0.18 : 0.12, time + 0.003)
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + 0.055)

    oscillator.connect(envelope)
    envelope.connect(output)
    oscillator.start(time)
    oscillator.stop(time + 0.06)
  }

  function scheduleBeats() {
    if (!context || !output) return

    // If a background tab delayed the timer, resume at the current time.
    if (nextBeatTime < context.currentTime) {
      nextBeatTime = context.currentTime + 0.02
    }

    while (nextBeatTime < context.currentTime + 0.1) {
      const beatsPerMeasure = getBeatsPerMeasure()
      beatIndex %= beatsPerMeasure
      scheduleClick(nextBeatTime, beatIndex === 0)
      beatIndex = (beatIndex + 1) % beatsPerMeasure
      nextBeatTime += 60 / getTempo()
    }

    timer = window.setTimeout(scheduleBeats, 25)
  }

  async function start() {
    if (output) return

    context ??= new AudioContext()
    await context.resume()

    output = context.createGain()
    output.connect(context.destination)
    beatIndex = 0
    nextBeatTime = context.currentTime + 0.03
    scheduleBeats()
  }

  function stop() {
    window.clearTimeout(timer)
    timer = undefined
    output?.disconnect()
    output = null
  }

  return { start, stop }
}
