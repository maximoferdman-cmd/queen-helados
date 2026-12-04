// Efectos visuales reutilizables: foto que vuela al carrito, confeti,
// vibración, aparición de productos al bajar y colores según el sabor.
// Todo es liviano (sin librerías) y respeta a quien tiene las animaciones
// desactivadas en el celular ("reducir movimiento").
import { useEffect, useRef, useState } from 'react'

export const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// ── Vibración cortita (solo Android; en iPhone no hace nada) ──
export function vibrate(ms = 12) {
  try { navigator.vibrate?.(ms) } catch { /* nada */ }
}

// ── La foto del producto "vuela" hasta el carrito del header ──
let lastFlyAt = 0
const FLY_MS = 650

export function flyToCart(sourceEl) {
  // El primer carrito que se vea en pantalla (el de arriba o el botón verde de abajo)
  const target = [...document.querySelectorAll('[data-cart-target]')].find(el => {
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.bottom > 0 && r.top < window.innerHeight
  })
  if (!sourceEl || !target || reducedMotion()) return
  const s = sourceEl.getBoundingClientRect()
  const t = target.getBoundingClientRect()
  if (s.width === 0) return

  const img = sourceEl.querySelector('img')
  let ghost
  if (img) {
    ghost = document.createElement('img')
    ghost.src = img.currentSrc || img.src
    ghost.style.objectFit = 'contain'
  } else {
    ghost = document.createElement('div')
    ghost.textContent = sourceEl.textContent.trim().slice(0, 2) || '🍦'
    Object.assign(ghost.style, {
      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: s.width * 0.45 + 'px',
    })
  }
  const size = Math.min(s.width, s.height, 160)

  // Dos capas: la de afuera se mueve de costado (parejo) y la de adentro
  // sube y baja (con "arco"), así el vuelo hace una curva.
  const outer = document.createElement('div')
  Object.assign(outer.style, {
    position: 'fixed', zIndex: 9999, pointerEvents: 'none',
    left: s.left + s.width / 2 - size / 2 + 'px', top: s.top + s.height / 2 - size / 2 + 'px',
    width: size + 'px', height: size + 'px',
  })
  Object.assign(ghost.style, {
    width: '100%', height: '100%', borderRadius: '18px',
    background: '#1a1a2e', boxShadow: '0 10px 30px rgba(0,0,0,.45)',
  })
  outer.appendChild(ghost)
  document.body.appendChild(outer)

  const dx = t.left + t.width / 2 - (s.left + s.width / 2)
  const dy = t.top + t.height / 2 - (s.top + s.height / 2)
  const endScale = 26 / size

  outer.animate(
    [{ transform: 'translateX(0)' }, { transform: `translateX(${dx}px)` }],
    { duration: FLY_MS, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }
  )
  ghost.animate(
    [
      { transform: 'translateY(0) scale(1)', opacity: 1 },
      { transform: `translateY(${dy}px) scale(${endScale})`, opacity: 0.85 },
    ],
    { duration: FLY_MS, easing: 'cubic-bezier(.45,-0.35,.85,.6)', fill: 'forwards' }
  ).onfinish = () => outer.remove()

  lastFlyAt = Date.now()
}

// Cuando aumenta la cantidad del carrito, el ícono "salta".
// Si la suba vino de una foto volando, espera a que llegue.
export function useCartBump(count) {
  const prev = useRef(count)
  const [bump, setBump] = useState(0)
  useEffect(() => {
    const grew = count > prev.current
    prev.current = count
    if (!grew) return
    const delay = Date.now() - lastFlyAt < 200 ? FLY_MS - 40 : 0
    const id = setTimeout(() => setBump(b => b + 1), delay)
    return () => clearTimeout(id)
  }, [count])
  return bump // cambia de número cada vez que hay que saltar
}

// Efecto completo al agregar un producto: vibración + foto volando
export function addFx(sourceEl) {
  vibrate()
  flyToCart(sourceEl)
}

// ── Lluvia de confeti y mini helados (al enviar el pedido) ──
export function celebrate() {
  if (reducedMotion()) return
  const canvas = document.createElement('canvas')
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const W = window.innerWidth, H = window.innerHeight
  canvas.width = W * dpr
  canvas.height = H * dpr
  Object.assign(canvas.style, {
    position: 'fixed', inset: 0, width: W + 'px', height: H + 'px', zIndex: 9999, pointerEvents: 'none',
  })
  document.body.appendChild(canvas)
  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)

  const colors = ['#FFD23F', '#C8282E', '#3B9BD8', '#FF8FB8', '#7EE0B5', '#ffffff']
  const emojis = ['🍦', '🍨', '🍫', '🍓', '🍧']
  const parts = []
  for (let i = 0; i < 110; i++) {
    parts.push({
      x: Math.random() * W, y: -20 - Math.random() * H * 0.6,
      vx: (Math.random() - 0.5) * 2.2, vy: 2 + Math.random() * 3,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.25,
      w: 6 + Math.random() * 6, h: 4 + Math.random() * 4,
      color: colors[i % colors.length],
    })
  }
  for (let i = 0; i < 16; i++) {
    parts.push({
      x: Math.random() * W, y: -40 - Math.random() * H * 0.5,
      vx: (Math.random() - 0.5) * 1.2, vy: 2.5 + Math.random() * 2.5,
      rot: (Math.random() - 0.5) * 0.6, vr: (Math.random() - 0.5) * 0.04,
      emoji: emojis[i % emojis.length], size: 22 + Math.random() * 12,
    })
  }

  // Avanza por cuadros (no por reloj): si el cliente se fue a WhatsApp
  // y vuelve, la lluvia sigue desde donde estaba.
  const TOTAL = 200
  let frame = 0
  function tick() {
    frame++
    ctx.clearRect(0, 0, W, H)
    ctx.globalAlpha = frame > TOTAL - 40 ? Math.max(0, (TOTAL - frame) / 40) : 1
    for (const p of parts) {
      p.x += p.vx + Math.sin((frame + p.w * 10) / 18) * 0.6
      p.y += p.vy
      p.vy += 0.03
      p.rot += p.vr
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.rot)
      if (p.emoji) {
        ctx.font = `${p.size}px serif`
        ctx.textAlign = 'center'
        ctx.fillText(p.emoji, 0, 0)
      } else {
        ctx.fillStyle = p.color
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.rot * 2)) + 1)
      }
      ctx.restore()
    }
    if (frame < TOTAL) requestAnimationFrame(tick)
    else canvas.remove()
  }
  requestAnimationFrame(tick)
}

// ── Aparición de las tarjetas a medida que bajás ──
// Un solo "observador" para todas las tarjetas (más liviano).
let observer = null
function getObserver() {
  if (observer || !('IntersectionObserver' in window)) return observer
  observer = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.dataset.revealed = ''
        observer.unobserve(e.target)
      }
    }
  }, { rootMargin: '0px 0px -30px 0px', threshold: 0.05 })
  return observer
}

export function useReveal() {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = getObserver()
    if (!io) { el.dataset.revealed = ''; return }
    io.observe(el)
    return () => io.unobserve(el)
  }, [])
  return ref
}

// ── Color según el sabor / tipo de producto ──
// Se usa para una sombra y un brillo de fondo suave en cada tarjeta.
const TINTS = [
  [/frutilla|fresa|strawberry|rosa/, [255, 110, 160]],
  [/frambuesa|frutos rojos|cereza|sandia|berry|tutti/, [235, 70, 95]],
  [/chocolate|choco|cacao|brownie|oreo|bombon|nutella|cafe/, [165, 100, 60]],
  [/dulce de leche|ddl|caramel|toffee|tramontana|mantecol/, [215, 145, 65]],
  [/limon|anana|banana|maracuya|pina|mango|durazno|vainilla/, [255, 210, 80]],
  [/naranja|mandarina/, [255, 150, 55]],
  [/menta|kiwi|pistacho|lima|manzana verde/, [95, 210, 145]],
  [/uva|arandano|mora|blueberry|violeta/, [150, 100, 220]],
  [/crema|americana|coco|leche|granizado|sambayon/, [235, 220, 185]],
]
const FALLBACK_TINTS = [[59, 155, 216], [120, 140, 255], [80, 200, 210], [255, 140, 190], [255, 210, 63]]

function hash(str) {
  let h = 0
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0
  return Math.abs(h)
}

export function productTint(product) {
  const text = `${product.name} ${product.desc || ''}`
    .toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  const found = TINTS.find(([re]) => re.test(text))
  const [r, g, b] = found ? found[1] : FALLBACK_TINTS[hash(product.cat || product.id || '') % FALLBACK_TINTS.length]
  return { '--tint': `rgba(${r},${g},${b},0.55)`, '--tint-soft': `rgba(${r},${g},${b},0.22)` }
}
