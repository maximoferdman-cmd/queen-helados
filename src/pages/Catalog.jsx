import { useLayoutEffect, useRef, useState } from 'react'
import PromoSheet from '../components/PromoSheet'
import { useApp } from '../context/AppContext'
import { useLockBodyScroll } from '../hooks/useLockBodyScroll'
import ProductCard from '../components/ProductCard'
import { useStoreStatus } from '../utils/hours'
import { AnimatedTitle, HeroBackground, IceCreamCone } from '../components/HeroFx'
import styles from './Catalog.module.css'

// --- Búsqueda tolerante a errores de tipeo ---
// Solo se usa como respaldo cuando la búsqueda exacta no encuentra nada.
function normalizeText(s) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

function levenshtein(a, b) {
  const m = a.length, n = b.length
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0))
  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    }
  }
  return dp[m][n]
}

function fuzzyMatches(productText, term) {
  const words = normalizeText(productText).split(/\s+/).filter(Boolean)
  const t = normalizeText(term)
  const maxDist = t.length <= 3 ? 1 : t.length <= 6 ? 2 : 3
  return words.some(w => levenshtein(w, t) <= maxDist)
}

export default function Catalog({ onCartOpen }) {
  const { products, categories, config, getSubcategories, lastOrder, repeatLastOrder } = useApp()
  const storeStatus = useStoreStatus(config.hoursEnabled ? config.hours : null)

  function handleRepeat() {
    repeatLastOrder()
    onCartOpen?.()
  }
  const [activeCat, setActiveCat] = useState('todas')
  const [activeSubcat, setActiveSubcat] = useState(null)
  const [search, setSearch] = useState('')
  const [promoOpen, setPromoOpen] = useState(false)
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  useLockBodyScroll(categoriesOpen || promoOpen)

  const handleCatClick = (catId) => {
    setActiveCat(catId)
    setActiveSubcat(null)
    setSearch('')
  }

  // Barrita dorada que se desliza hasta la categoría elegida.
  // Si la categoría elegida no está entre las primeras, se para en "Categorías".
  const pillsRef = useRef(null)
  const [indicator, setIndicator] = useState(null)
  const shownCatIds = categories.slice(0, 2).map(c => c.id)
  const pillKey = activeCat === 'todas' || shownCatIds.includes(activeCat) ? activeCat : '__more'
  const activeCatObj = categories.find(c => c.id === activeCat)
  useLayoutEffect(() => {
    const wrap = pillsRef.current
    const update = () => {
      const el = wrap?.querySelector(`[data-pill="${pillKey}"]`)
      if (el) setIndicator({ left: el.offsetLeft, width: el.offsetWidth })
    }
    update()
    window.addEventListener('resize', update)
    // las fuentes pueden cargar después y cambiar el ancho de los botones
    document.fonts?.ready.then(update)
    return () => window.removeEventListener('resize', update)
  }, [pillKey, categories, activeCat])

  const currentBanner = categories.find(c => c.id === activeCat)?.banner?.trim()
  const currentSubcats = activeCat !== 'todas' ? getSubcategories(activeCat) : []

  // Búsqueda: ignora mayúsculas y tildes ("limon" encuentra "Limón")
  const term = normalizeText(search.trim())
  const searchText = p => normalizeText(`${p.name} ${p.desc || ''}`)

  const exactSearchResults = term
    ? products.filter(p => p.active && searchText(p).includes(term))
    : null

  const filtered = products.filter(p => {
    if (!p.active) return false
    if (term) {
      if (exactSearchResults.length > 0) return searchText(p).includes(term)
      // No hubo resultados exactos: probamos con tolerancia a errores de tipeo
      return fuzzyMatches(`${p.name} ${p.desc || ''}`, search.trim())
    }
    if (activeCat !== 'todas') {
      if (p.cat !== activeCat) return false
      if (activeSubcat && p.subcat !== activeSubcat) return false
    }
    return true
  })

  // Orden de los destacados: primero ofertas, después nuevos, después más vendidos
  const BADGE_ORDER = { oferta: 0, nuevo: 1, top: 2 }
  const featured = products
    .filter(p => p.active && p.badge in BADGE_ORDER && categories.some(c => c.id === p.cat))
    .sort((a, b) => BADGE_ORDER[a.badge] - BADGE_ORDER[b.badge])
    .slice(0, 12)

  const usingFuzzy = term && exactSearchResults.length === 0 && filtered.length > 0

  // Al buscar se muestran resultados de TODAS las categorías,
  // aunque el cliente esté parado en una categoría puntual.
  const visibleCats = activeCat === 'todas' || term
    ? categories.filter(c => filtered.some(p => p.cat === c.id))
    : categories.filter(c => c.id === activeCat)

  return (
    <div>

      {/* ── HERO ── */}
      <div className={styles.hero}>
        <HeroBackground />
        <div className={styles.heroContent}>
          <div className={styles.heroTop}>
            <div className={styles.heroText}>
              <AnimatedTitle text={config.tagline} className={styles.heroTitle} />
              <p className={styles.heroDesc}>{config.description}</p>
            </div>
            <IceCreamCone />
          </div>

          <div className={styles.heroChips}>
            {storeStatus && (
              <span className={`${styles.heroChip} ${storeStatus.open ? styles.chipOpen : styles.chipClosed}`}>
                <span className={styles.statusDot} aria-hidden="true" />
                {storeStatus.text}
              </span>
            )}
            <span className={styles.heroChip}>🚚 Entregas sin cargo en tu zona</span>
          </div>

          {/* Repetir el último pedido enviado desde este celular */}
          {lastOrder && (
            <button className={styles.repeatBtn} onClick={handleRepeat}>
              <span className={styles.repeatIcon}>🔁</span>
              <span>
                <strong>Repetir mi último pedido</strong>
                <small>
                  {new Date(lastOrder.savedAt).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })}
                  {' · '}{lastOrder.items.length} {lastOrder.items.length === 1 ? 'producto' : 'productos'}
                </small>
              </span>
            </button>
          )}

   <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
            <button
              className={styles.heroCta}
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => document.getElementById('catalogo-productos')?.scrollIntoView({ behavior: 'smooth' })}
            >
              🛒 Ver productos
            </button>
            <button
              className={styles.heroCta}
              style={{ width: '100%', justifyContent: 'center', background: 'var(--accent2)', color: '#fff' }}
              onClick={() => setPromoOpen(true)}
            >
              🎁 Armá tu promo
            </button>
            <a
              href={`https://wa.me/${config.waNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.heroCta}
              style={{
                width: '100%',
                justifyContent: 'center',
                background: 'var(--whatsapp)',
                color: '#fff',
                textDecoration: 'none',
                boxSizing: 'border-box',
              }}
            >
              Contactanos
            </a>
          </div>
        </div>
      </div>
      <div id="catalogo-productos">

        {/* Buscador */}
        <div className={styles.searchWrap}>
          <span className={styles.searchIcon}>🔍</span>
          <input
            className={styles.searchInput}
            type="text"
            placeholder="Buscar productos..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && (
            <button className={styles.clearSearch} onClick={() => setSearch('')} aria-label="Borrar búsqueda">✕</button>
          )}
        </div>

        {/* Pills de categorías: Todas + primeras 2 + botón Ver categorías */}
        <div className={styles.pillsOuter}>
          <div className={styles.pillsWrap} ref={pillsRef}>
            {indicator && (
              <span
                className={styles.pillIndicator}
                style={{ transform: `translateX(${indicator.left}px)`, width: indicator.width }}
                aria-hidden="true"
              />
            )}
            <button
              data-pill="todas"
              className={`${styles.pill} ${pillKey === 'todas' ? styles.pillActive : ''}`}
              onClick={() => handleCatClick('todas')}
            >
              🌟 Todas
            </button>
            {categories.slice(0, 2).map(cat => (
              <button
                key={cat.id}
                data-pill={cat.id}
                className={`${styles.pill} ${pillKey === cat.id ? styles.pillActive : ''}`}
                onClick={() => handleCatClick(cat.id)}
              >
                {cat.emoji} {cat.name}
              </button>
            ))}
            <button
              data-pill="__more"
              className={`${styles.pill} ${pillKey === '__more' ? styles.pillActive : ''}`}
              onClick={() => setCategoriesOpen(true)}
            >
              ☰ {pillKey === '__more' && activeCatObj ? `${activeCatObj.emoji} ${activeCatObj.name}` : 'Categorías'}
            </button>
          </div>
        </div>

        {/* Modal: todas las categorías en grilla */}
        {categoriesOpen && (
          <div className={styles.catModalOverlay} onClick={() => setCategoriesOpen(false)}>
            <div className={styles.catModalSheet} onClick={e => e.stopPropagation()}>
              <div className={styles.catModalHeader}>
                <h2 className={styles.catModalTitle}>Todas las categorías</h2>
                <button className={styles.catModalClose} onClick={() => setCategoriesOpen(false)}>✕</button>
              </div>
              <div className={styles.catModalGrid}>
                {categories.map(cat => (
                  <button
                    key={cat.id}
                    className={`${styles.catModalCard} ${activeCat === cat.id ? styles.catModalCardActive : ''}`}
                    onClick={() => { handleCatClick(cat.id); setCategoriesOpen(false) }}
                  >
                    <span className={styles.catModalEmoji}>{cat.emoji}</span>
                    <span>{cat.name}</span>
                  </button>
                ))}
              </div>
              <button
                className={styles.catModalAllBtn}
                onClick={() => { handleCatClick('todas'); setCategoriesOpen(false) }}
              >
                Ver todos los productos ›
              </button>
            </div>
          </div>
        )}

        {/* Subcategorías */}
        {currentSubcats.length > 0 && (
          <div className={styles.subcatScroll}>
            <button
              className={`${styles.subcatPill} ${activeSubcat === null ? styles.activeSubcatPill : ''}`}
              onClick={() => setActiveSubcat(null)}
            >Todos</button>
            {currentSubcats.map(sc => (
              <button
                key={sc.id}
                className={`${styles.subcatPill} ${activeSubcat === sc.id ? styles.activeSubcatPill : ''}`}
                onClick={() => setActiveSubcat(sc.id)}
              >
                {sc.emoji} {sc.name}
              </button>
            ))}
          </div>
        )}

        {/* Mensaje pasajero de la categoría */}
        {activeCat !== 'todas' && !search && currentBanner && (
          <div className={styles.ticker} role="status">
            <div className={styles.tickerTrack}>
              {[0, 1, 2, 3, 4, 5, 6, 7].map(i => (
                <span key={i} className={styles.tickerItem} aria-hidden={i > 0}>📢 {currentBanner}</span>
              ))}
            </div>
          </div>
        )}

        {/* Productos */}
        <div className={styles.catalog}>
          {/* Destacados: productos con etiqueta (Oferta / Nuevo / Más vendido).
              Solo en "Todas" y sin búsqueda. Se desliza de costado. */}
          {activeCat === 'todas' && !term && featured.length > 0 && (
            <div className={styles.catSection}>
              <h2 className={styles.catTitle}><span>⭐</span>Destacados</h2>
              <div className={styles.featuredRow}>
                {featured.map(p => (
                  <div key={p.id} className={styles.featuredItem}><ProductCard product={p} /></div>
                ))}
              </div>
            </div>
          )}

          {usingFuzzy && (
            <p style={{ fontSize: 12, color: 'var(--text2)', padding: '0 16px 8px' }}>
              No encontramos "{search}" exacto — te mostramos resultados parecidos
            </p>
          )}
          {visibleCats.map(cat => {
            const catProds = filtered.filter(p => p.cat === cat.id)
            if (catProds.length === 0) return null
            const subcats = getSubcategories(cat.id)
            if (subcats.length > 0 && !activeSubcat && activeCat !== 'todas' && !term) {
              // Productos sin subcategoría (o con una que ya no existe):
              // van a un grupo "Otros" para que no desaparezcan.
              const knownSubcats = new Set(subcats.map(sc => sc.id))
              const groups = [
                ...subcats,
                { id: '__otros', name: 'Otros', emoji: '📦', match: p => !knownSubcats.has(p.subcat) },
              ]
              return (
                <div key={cat.id} className={styles.catSection}>
                  {groups.map(sc => {
                    const scProds = catProds.filter(sc.match || (p => p.subcat === sc.id))
                    if (scProds.length === 0) return null
                    return (
                      <div key={sc.id} className={styles.subcatSection}>
                        <h3 className={styles.subcatTitle}><span>{sc.emoji}</span>{sc.name}</h3>
                        <div className={styles.grid}>
                          {scProds.map(p => <ProductCard key={p.id} product={p} />)}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )
            }
            return (
              <div key={cat.id} className={styles.catSection}>
                <h2 className={styles.catTitle}><span>{cat.emoji}</span>{cat.name}</h2>
                <div className={styles.grid}>
                  {catProds.map(p => <ProductCard key={p.id} product={p} />)}
                </div>
              </div>
            )
          })}
          {filtered.length === 0 && (
            <div className={styles.empty}>
              <span>🔍</span>
              <p>No se encontraron productos</p>
            </div>
          )}
        </div>

      </div>
      
      {promoOpen && <PromoSheet onClose={() => setPromoOpen(false)} />}

    </div>
  )
}