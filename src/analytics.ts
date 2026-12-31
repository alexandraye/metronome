const pagePath = '/metronome/'

export function startVisitorTracking() {
  if (!import.meta.env.PROD || location.hostname !== 'alexandraye.github.io' || location.pathname !== pagePath || location.search) {
    return
  }

  try {
    const script = document.createElement('script')
    script.async = true
    script.src = 'https://gc.zgo.at/count.js'
    script.referrerPolicy = 'no-referrer'
    script.dataset.goatcounter = 'https://alexandraye.goatcounter.com/count'
    script.dataset.goatcounterSettings = JSON.stringify({ path: pagePath, referrer: '' })
    document.head.append(script)
  } catch {
    // Analytics is optional; playback must still work if it is unavailable.
  }
}
