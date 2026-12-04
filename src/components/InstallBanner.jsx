import { useEffect, useState } from 'react'
import styles from './InstallBanner.module.css'

// Cartelito "Instalá la app" debajo del header.
// - Android / Chrome: botón "Instalar" que abre el aviso del celular.
// - iPhone (Safari): no se puede instalar con un botón, así que explicamos cómo.
// Si el cliente lo cierra, no vuelve a aparecer por 30 días.
// Si ya abrió la web desde el ícono instalado, no aparece.
const DISMISS_KEY = 'queen-install-dismissed'
const DISMISS_DAYS = 30

function wasDismissed() {
  try {
    const t = Number(localStorage.getItem(DISMISS_KEY))
    return t && Date.now() - t < DISMISS_DAYS * 24 * 60 * 60 * 1000
  } catch {
    return false
  }
}

const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true

const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent)

export default function InstallBanner() {
  const [promptEvent, setPromptEvent] = useState(null)
  const [showIOS, setShowIOS] = useState(false)
  const [hidden, setHidden] = useState(() => wasDismissed() || isStandalone())

  useEffect(() => {
    if (hidden) return
    const onPrompt = e => {
      e.preventDefault() // guardamos el aviso para mostrarlo con nuestro botón
      setPromptEvent(e)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', () => setHidden(true))
    if (isIOS()) setShowIOS(true)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [hidden])

  function dismiss() {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())) } catch { /* nada */ }
    setHidden(true)
  }

  async function install() {
    promptEvent.prompt()
    const { outcome } = await promptEvent.userChoice
    setPromptEvent(null)
    if (outcome === 'accepted') setHidden(true)
  }

  if (hidden || (!promptEvent && !showIOS)) return null

  return (
    <div className={styles.banner} role="region" aria-label="Instalar la app">
      <img src="/icons/icon-192.png" alt="" className={styles.icon} />
      <div className={styles.text}>
        <strong>Tené Queen Helados en tu celular</strong>
        {promptEvent
          ? <span>Instalala y pedí más rápido</span>
          : <span>Tocá <b>Compartir</b> <span aria-hidden="true">⬆️</span> y después <b>"Agregar a inicio"</b></span>}
      </div>
      {promptEvent && <button className={styles.installBtn} onClick={install}>Instalar</button>}
      <button className={styles.close} onClick={dismiss} aria-label="Cerrar">✕</button>
    </div>
  )
}
