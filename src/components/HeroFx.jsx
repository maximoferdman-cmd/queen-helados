import { getSeason, SEASONS } from '../utils/season'
import styles from './HeroFx.module.css'

// Adornos animados de la portada.

// Título que aparece letra por letra.
// Los lectores de pantalla leen el título entero (aria-label), no letra por letra.
export function AnimatedTitle({ text, className }) {
  const words = (text || '').split(' ')
  const total = (text || '').length
  const step = Math.min(35, 900 / Math.max(total, 1)) // títulos largos van más rápido
  let i = 0
  return (
    <h1 className={className} aria-label={text}>
      {words.map((w, wi) => (
        <span key={wi} aria-hidden="true">
          <span className={styles.word}>
            {[...w].map((ch, ci) => (
              <span key={ci} className={styles.letter} style={{ animationDelay: `${(i++) * step}ms` }}>{ch}</span>
            ))}
          </span>
          {wi < words.length - 1 && ' '}
        </span>
      ))}
    </h1>
  )
}

// Cucurucho: cae la bocha de arriba, rebota, cae la cereza y gotea.
export function IceCreamCone() {
  return (
    <svg className={styles.cone} viewBox="0 0 80 124" aria-hidden="true">
      <defs>
        <clipPath id="qh-cone-clip"><path d="M17 64 L63 64 L40 120 Z" /></clipPath>
        <pattern id="qh-waffle" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="8" height="8" fill="#E9A955" />
          <path d="M0 0 H8 M0 0 V8" stroke="#BF7B33" strokeWidth="2" />
        </pattern>
      </defs>

      <g className={styles.coneFloat}>
        {/* Cono */}
        <path d="M17 64 L63 64 L40 120 Z" fill="url(#qh-waffle)" clipPath="url(#qh-cone-clip)" />

        {/* Bocha de abajo (frutilla) con borde ondulado */}
        <g className={styles.scoopBottom}>
          <circle cx="40" cy="52" r="21" fill="#FF8FB8" />
          {[20, 28, 36, 44, 52, 60].map(x => <circle key={x} cx={x} cy="65" r="5.5" fill="#FF8FB8" />)}
          <ellipse cx="32" cy="44" rx="6" ry="4" fill="#FFC2D9" opacity="0.8" />
          {/* Gota que se derrite por el costado */}
          <g className={styles.drip}>
            <path d="M27 66 Q27 80 30.5 80 Q34 80 34 66 Z" fill="#FF8FB8" />
          </g>
          <circle className={styles.drop} cx="30.5" cy="82" r="2.6" fill="#FF8FB8" />
        </g>

        {/* Bocha de arriba (chocolate) que cae y rebota */}
        <g className={styles.scoopTop}>
          <circle cx="40" cy="28" r="17" fill="#7B4A2E" />
          {[27, 34, 41, 48, 54].map(x => <circle key={x} cx={x} cy="40" r="4.5" fill="#7B4A2E" />)}
          <ellipse cx="34" cy="22" rx="5" ry="3" fill="#A06A48" opacity="0.8" />
          {/* Chispitas */}
          <rect x="44" y="20" width="5" height="2" rx="1" fill="#FFD23F" transform="rotate(30 46 21)" />
          <rect x="30" y="30" width="5" height="2" rx="1" fill="#7EE0B5" transform="rotate(-25 32 31)" />
          <rect x="44" y="32" width="5" height="2" rx="1" fill="#FF8FB8" transform="rotate(70 46 33)" />
          <rect x="37" y="15" width="5" height="2" rx="1" fill="#fff" transform="rotate(-50 39 16)" />
        </g>

        {/* Cereza */}
        <g className={styles.cherry}>
          <path d="M44 9 Q46 2 52 1" stroke="#3C7A3C" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <circle cx="43" cy="12" r="5.5" fill="#D7263D" />
          <circle cx="41.5" cy="10.5" r="1.6" fill="#fff" opacity="0.7" />
        </g>
      </g>
    </svg>
  )
}

// Chispitas de colores flotando (fuera de temporada)
const SPRINKLES = [
  [6, 12, '#FFD23F', 20, 9], [18, 70, '#FF8FB8', -35, 11], [30, 30, '#7EE0B5', 60, 8],
  [44, 82, '#ffffff', 10, 12], [56, 18, '#3B9BD8', -60, 10], [68, 58, '#FFD23F', 45, 9],
  [80, 88, '#FF8FB8', -15, 13], [90, 36, '#7EE0B5', 80, 10], [12, 46, '#3B9BD8', -70, 12],
  [38, 56, '#FFD23F', -40, 11], [62, 92, '#ffffff', 25, 9], [94, 70, '#FF8FB8', 55, 12],
  [24, 92, '#FFD23F', -20, 10], [74, 8, '#7EE0B5', 35, 11],
]

function Sprinkles() {
  return SPRINKLES.map(([left, top, color, rot, dur], i) => (
    <span
      key={i}
      className={styles.sprinkle}
      style={{ left: `${left}%`, top: `${top}%`, background: color, '--rot': `${rot}deg`, animationDuration: `${dur}s`, animationDelay: `${-i * 0.7}s` }}
    />
  ))
}

// Partículas de temporada (copos de nieve, corazones, flores...)
function SeasonParticles({ season }) {
  const { emojis, direction } = SEASONS[season]
  return Array.from({ length: 14 }, (_, i) => (
    <span
      key={i}
      className={`${styles.particle} ${direction === 'up' ? styles.particleUp : styles.particleDown}`}
      style={{
        left: `${(i * 7.3 + 3) % 100}%`,
        fontSize: `${12 + (i % 4) * 4}px`,
        animationDuration: `${7 + (i % 5) * 1.6}s`,
        animationDelay: `${-i * 1.1}s`,
        '--drift': `${(i % 2 ? 1 : -1) * (10 + (i % 3) * 8)}px`,
      }}
    >
      {emojis[i % emojis.length]}
    </span>
  ))
}

// Fondo de la portada: partículas de temporada o, si no hay, chispitas
export function HeroBackground() {
  const season = getSeason()
  return (
    <div className={styles.bg} aria-hidden="true">
      {season ? <SeasonParticles season={season} /> : <Sprinkles />}
    </div>
  )
}
