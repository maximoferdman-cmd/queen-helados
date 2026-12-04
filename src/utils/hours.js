import { useEffect, useState } from 'react'

// Horarios de atención. Se guardan en Firestore en config.general.hours así:
//   { "1": { open: true, from: "09:00", to: "20:00" }, ... }
// La clave es el día: 0 = domingo, 1 = lunes, ..., 6 = sábado.

export const DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

export const DEFAULT_HOURS = Object.fromEntries(
  [0, 1, 2, 3, 4, 5, 6].map(d => [String(d), { open: d !== 0, from: '09:00', to: '20:00' }])
)

// Día y hora actual EN ARGENTINA, aunque el celular del cliente tenga otra zona horaria
function nowInArgentina(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Buenos_Aires',
    weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date)
  const get = type => parts.find(p => p.type === type)?.value
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'))
  return { day, time: `${get('hour')}:${get('minute')}` }
}

// "09:00" → "9:00"
const pretty = t => t.replace(/^0/, '')

// Devuelve si el local está abierto y el texto para mostrar.
// Si no hay horarios cargados, devuelve null (no se muestra nada).
export function getStoreStatus(hours, date) {
  if (!hours) return null
  const isOpenDay = d => hours[String(d)]?.open && hours[String(d)].from < hours[String(d)].to
  if (![0, 1, 2, 3, 4, 5, 6].some(isOpenDay)) return null

  const { day, time } = nowInArgentina(date)
  const today = hours[String(day)]

  if (isOpenDay(day) && time >= today.from && time < today.to) {
    return { open: true, text: `Abierto ahora · hasta las ${pretty(today.to)}` }
  }

  // Está cerrado: buscamos cuándo vuelve a abrir
  let when
  if (isOpenDay(day) && time < today.from) {
    when = `hoy a las ${pretty(today.from)}`
  } else {
    for (let i = 1; i <= 7; i++) {
      const d = (day + i) % 7
      if (isOpenDay(d)) {
        const name = i === 1 ? 'mañana' : `el ${DAY_NAMES[d].toLowerCase()}`
        when = `${name} a las ${pretty(hours[String(d)].from)}`
        break
      }
    }
  }
  return { open: false, when, text: `Cerrado · Abrimos ${when}` }
}

// Igual que getStoreStatus, pero se actualiza solo cada minuto
export function useStoreStatus(hours) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60 * 1000)
    return () => clearInterval(id)
  }, [])
  return getStoreStatus(hours, now)
}
