// Temas por fecha: cambian solos según el día (hora de Argentina).
// Para probar uno sin esperar la fecha, agregá ?tema=navidad (o sanvalentin,
// primavera, verano, ninguno) al final del link.
export const SEASONS = {
  navidad:     { emojis: ['❄️', '❄', '✦', '❄️'], direction: 'down' },
  sanvalentin: { emojis: ['💗', '💕', '❤️', '💖'], direction: 'up' },
  primavera:   { emojis: ['🌸', '🌼', '🌷', '🦋'], direction: 'down' },
  verano:      { emojis: ['🍦', '🍧', '🍉', '☀️'], direction: 'up' },
}

export function getSeason(now = new Date()) {
  try {
    const forced = new URLSearchParams(window.location.search).get('tema')
    if (forced === 'ninguno') return null
    if (forced && SEASONS[forced]) return forced
  } catch { /* nada */ }

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Buenos_Aires', month: 'numeric', day: 'numeric',
  }).formatToParts(now)
  const m = Number(parts.find(p => p.type === 'month').value)
  const d = Number(parts.find(p => p.type === 'day').value)
  const md = m * 100 + d // ej: 4 de diciembre → 1204

  if (md >= 1201 || md <= 106) return 'navidad'      // 1 dic → 6 ene (Reyes)
  if (md >= 207 && md <= 214) return 'sanvalentin'   // semana de los enamorados
  if (md >= 915 && md <= 930) return 'primavera'     // llegada de la primavera
  if (md >= 107 && md <= 315) return 'verano'        // pleno verano
  return null
}
