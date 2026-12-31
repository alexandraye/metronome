import './style.css'
import { createMetronomeAudio } from './audio'
import { startVisitorTracking } from './analytics'

const app = document.querySelector<HTMLDivElement>('#app')

if (!app) {
  throw new Error('App element not found')
}

app.innerHTML = `
  <main class="metronome">
    <header class="heading">
      <h1>Metronome</h1>
    </header>

    <section class="card tempo-card" aria-labelledby="tempo-heading">
      <h2 id="tempo-heading">Tempo</h2>
      <div class="tempo-controls">
        <button class="step-button" id="decrease-tempo" type="button" aria-label="Decrease tempo">−</button>
        <div class="tempo-value">
          <label for="tempo-number">Beats per minute</label>
          <div class="number-wrap">
            <input id="tempo-number" type="number" min="30" max="240" value="60" inputmode="numeric" />
            <span>BPM</span>
          </div>
        </div>
        <button class="step-button" id="increase-tempo" type="button" aria-label="Increase tempo">+</button>
      </div>
      <input id="tempo-slider" type="range" min="30" max="240" value="60" aria-label="Tempo in beats per minute" />
      <div class="range-labels" aria-hidden="true"><span>30</span><span>240</span></div>
    </section>

    <section class="card settings-card" aria-label="Rhythm settings">
      <fieldset>
        <legend>Time signature</legend>
        <div class="choices signature-choices">
          <label><input type="radio" name="signature" value="2" /><span>2/4</span></label>
          <label><input type="radio" name="signature" value="3" /><span>3/4</span></label>
          <label><input type="radio" name="signature" value="4" checked /><span>4/4</span></label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Subdivision</legend>
        <div class="choices subdivision-choices">
          <label><input type="radio" name="subdivision" value="1" /><span>Full</span></label>
          <label><input type="radio" name="subdivision" value="2" checked /><span>Half</span></label>
          <label><input type="radio" name="subdivision" value="4" /><span>Quarter</span></label>
        </div>
      </fieldset>
    </section>

    <section class="card measure-card" aria-labelledby="measure-heading">
      <h2 id="measure-heading">One measure</h2>
      <div class="measure" id="measure" role="group" aria-label="Four beats"></div>
    </section>

    <button class="start-button" id="start-button" type="button">Start</button>
  </main>
`

const tempoNumber = document.querySelector<HTMLInputElement>('#tempo-number')
const tempoSlider = document.querySelector<HTMLInputElement>('#tempo-slider')
const decreaseTempo = document.querySelector<HTMLButtonElement>('#decrease-tempo')
const increaseTempo = document.querySelector<HTMLButtonElement>('#increase-tempo')
const measure = document.querySelector<HTMLDivElement>('#measure')
const startButton = document.querySelector<HTMLButtonElement>('#start-button')

if (!tempoNumber || !tempoSlider || !decreaseTempo || !increaseTempo || !measure || !startButton) {
  throw new Error('A metronome control is missing')
}

const tempoField = tempoNumber
const slider = tempoSlider
const measureDisplay = measure
const playbackButton = startButton

const minTempo = 30
const maxTempo = 240

function setTempo(value: number) {
  const tempo = Math.min(maxTempo, Math.max(minTempo, Math.round(value)))
  tempoField.value = String(tempo)
  slider.value = String(tempo)
}

tempoSlider.addEventListener('input', () => setTempo(Number(tempoSlider.value)))

tempoNumber.addEventListener('change', () => {
  const enteredTempo = Number(tempoNumber.value)
  setTempo(tempoNumber.value === '' || !Number.isFinite(enteredTempo)
    ? Number(tempoSlider.value)
    : enteredTempo)
})

decreaseTempo.addEventListener('click', () => setTempo(Number(tempoSlider.value) - 1))
increaseTempo.addEventListener('click', () => setTempo(Number(tempoSlider.value) + 1))

const subdivisionPatterns: Record<number, string[]> = {
  1: ['tall'],
  2: ['tall', 'medium'],
  4: ['tall', 'short', 'medium', 'short'],
}
let visualBlocks: HTMLSpanElement[][] = []

function renderMeasure() {
  const beatsPerMeasure = Number(document.querySelector<HTMLInputElement>('input[name="signature"]:checked')?.value ?? 4)
  const subdivision = Number(document.querySelector<HTMLInputElement>('input[name="subdivision"]:checked')?.value ?? 2)
  const pattern = subdivisionPatterns[subdivision] ?? subdivisionPatterns[2]

  measureDisplay.replaceChildren()
  visualBlocks = []
  measureDisplay.style.setProperty('--beat-count', String(beatsPerMeasure))
  measureDisplay.setAttribute('aria-label', `${beatsPerMeasure} beats, ${subdivision} event${subdivision === 1 ? '' : 's'} per beat`)

  for (let beat = 1; beat <= beatsPerMeasure; beat++) {
    const beatElement = document.createElement('div')
    beatElement.className = 'beat'

    const beatNumber = document.createElement('span')
    beatNumber.className = 'beat-number'
    beatNumber.textContent = String(beat)

    const events = document.createElement('div')
    events.className = 'events'
    events.setAttribute('aria-hidden', 'true')
    const beatBlocks: HTMLSpanElement[] = []

    for (const height of pattern) {
      const event = document.createElement('span')
      event.className = `event event--${height}`
      events.append(event)
      beatBlocks.push(event)
    }

    beatElement.append(beatNumber, events)
    measureDisplay.append(beatElement)
    visualBlocks.push(beatBlocks)
  }
}

document.querySelectorAll<HTMLInputElement>('input[name="signature"], input[name="subdivision"]')
  .forEach((option) => option.addEventListener('change', renderMeasure))

renderMeasure()

const audio = createMetronomeAudio()
const settingControls = app.querySelectorAll<HTMLInputElement | HTMLButtonElement>(
  '.tempo-card input, .tempo-card button, .settings-card input',
)
const settingCards = app.querySelectorAll('.tempo-card, .settings-card')

function lockSettings(locked: boolean) {
  settingControls.forEach((control) => { control.disabled = locked })
  settingCards.forEach((card) => card.classList.toggle('settings-locked', locked))
}

let isPlaying = false
let animationFrame: number | undefined
let litBlock: HTMLSpanElement | null = null

function updateHighlight() {
  const active = audio.getActiveBlock()
  const nextBlock = active ? visualBlocks[active.beatIndex]?.[active.eventIndex] ?? null : null

  if (nextBlock !== litBlock) {
    litBlock?.classList.remove('event--lit')
    nextBlock?.classList.add('event--lit')
    litBlock = nextBlock
  }

  animationFrame = window.requestAnimationFrame(updateHighlight)
}

function clearHighlight() {
  if (animationFrame !== undefined) window.cancelAnimationFrame(animationFrame)
  animationFrame = undefined
  litBlock?.classList.remove('event--lit')
  litBlock = null
}

playbackButton.addEventListener('click', async () => {
  if (isPlaying) {
    audio.stop()
    clearHighlight()
    isPlaying = false
    playbackButton.textContent = 'Start'
    lockSettings(false)
    return
  }

  lockSettings(true)
  playbackButton.disabled = true
  try {
    const bpm = Number(slider.value)
    const beats = Number(document.querySelector<HTMLInputElement>('input[name="signature"]:checked')?.value ?? 4)
    const subdivision = Number(document.querySelector<HTMLInputElement>('input[name="subdivision"]:checked')?.value ?? 2)
    await audio.start(bpm, beats, subdivision)
    isPlaying = true
    playbackButton.textContent = 'Stop'
    updateHighlight()
  } catch (error) {
    console.error('Could not start audio', error)
    lockSettings(false)
  } finally {
    playbackButton.disabled = false
  }
})

startVisitorTracking()
