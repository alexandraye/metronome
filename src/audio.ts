// The browser's audio clock keeps the clicks evenly spaced. The timer only
// checks which clicks need to be placed on that clock soon.
type ScheduledBlock = { time: number; beatIndex: number; eventIndex: number }

export function createMetronomeAudio() {
  let context: AudioContext | null = null
  let output: GainNode | null = null
  let timer: number | undefined
  let beatStartTime = 0
  let beatIndex = 0
  let eventIndex = 0
  let secondsPerBeat = 0
  let beatsPerMeasure = 4
  let subdivision = 1
  const scheduledBlocks: ScheduledBlock[] = []

  function scheduleClick(time: number, kind: 'accent' | 'beat' | 'subdivision' | 'midpoint') {
    if (!context || !output) return

    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    const frequency = kind === 'accent' ? 920 : kind === 'beat' ? 690 : kind === 'midpoint' ? 590 : 520
    const strength = kind === 'accent' ? 0.18 : kind === 'beat' ? 0.12 : kind === 'midpoint' ? 0.08 : 0.055

    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(frequency, time)
    envelope.gain.setValueAtTime(0.0001, time)
    envelope.gain.linearRampToValueAtTime(strength, time + 0.003)
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + 0.055)

    oscillator.connect(envelope)
    envelope.connect(output)
    oscillator.start(time)
    oscillator.stop(time + 0.06)
  }

  function scheduleEvents() {
    if (!context || !output) return

    let eventTime = beatStartTime + eventIndex * secondsPerBeat / subdivision

    // If a background tab delayed the timer, begin a fresh measure now.
    if (eventTime < context.currentTime) {
      scheduledBlocks.length = 0
      beatStartTime = context.currentTime + 0.02
      beatIndex = 0
      eventIndex = 0
      eventTime = beatStartTime
    }

    while (eventTime < context.currentTime + 0.1) {
      const kind = eventIndex === 0
        ? (beatIndex === 0 ? 'accent' : 'beat')
        : (subdivision === 4 && eventIndex === 2 ? 'midpoint' : 'subdivision')

      scheduleClick(eventTime, kind)
      scheduledBlocks.push({ time: eventTime, beatIndex, eventIndex })
      eventIndex++

      if (eventIndex === subdivision) {
        eventIndex = 0
        beatIndex = (beatIndex + 1) % beatsPerMeasure
        beatStartTime += secondsPerBeat
      }

      eventTime = beatStartTime + eventIndex * secondsPerBeat / subdivision
    }

    // Keep only the most recent click and clicks still waiting to play.
    while (scheduledBlocks.length > 1 && scheduledBlocks[1].time <= context.currentTime) {
      scheduledBlocks.shift()
    }

    timer = window.setTimeout(scheduleEvents, 25)
  }

  function getActiveBlock() {
    if (!context || !output) return null

    const now = context.currentTime
    while (scheduledBlocks.length > 1 && scheduledBlocks[1].time <= now) {
      scheduledBlocks.shift()
    }

    const block = scheduledBlocks[0]
    const flashDuration = Math.min(0.12, secondsPerBeat / subdivision * 0.65)
    if (!block || block.time > now || now - block.time >= flashDuration) return null

    return { beatIndex: block.beatIndex, eventIndex: block.eventIndex }
  }

  async function start(bpm: number, selectedBeats: number, selectedSubdivision: number) {
    if (output) return

    context ??= new AudioContext()
    await context.resume()

    secondsPerBeat = 60 / bpm
    beatsPerMeasure = selectedBeats
    subdivision = selectedSubdivision
    output = context.createGain()
    output.connect(context.destination)
    beatIndex = 0
    eventIndex = 0
    scheduledBlocks.length = 0
    beatStartTime = context.currentTime + 0.03
    scheduleEvents()
  }

  function stop() {
    window.clearTimeout(timer)
    timer = undefined
    output?.disconnect()
    output = null
    scheduledBlocks.length = 0
  }

  return { start, stop, getActiveBlock }
}
