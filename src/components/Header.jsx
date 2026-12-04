import { useEffect, useState } from 'react'
import { useApp } from '../context/AppContext'
import { useCartBump } from '../utils/effects'
import styles from './Header.module.css'

export default function Header({ onCartOpen, onAdminOpen }) {
  const { cartCount } = useApp()
  const bump = useCartBump(cartCount)

  // Al bajar, el header se achica para dejar más lugar a los productos.
  // Usa dos alturas distintas (60 y 20) para que no "tiemble" justo en el límite.
  const [compact, setCompact] = useState(false)
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      setCompact(c => (c ? y > 20 : y > 60))
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={`${styles.header} ${compact ? styles.compact : ''}`}>
      <div className={styles.brand}>
        <img src="/opt/logo.webp" alt="Queen Helados" className={styles.logo} onError={e => { e.currentTarget.src = "/logo.png" }} />
      </div>
      <div className={styles.right}>
        <button
          key={bump}
          className={`${styles.cartBtn} ${bump ? styles.cartBump : ''}`}
          onClick={onCartOpen}
          aria-label="Ver carrito"
          data-cart-target
        >
          🛒
          {cartCount > 0 && <span key={cartCount} className={styles.badge}>{cartCount}</span>}
        </button>
        <button className={styles.adminBtn} onClick={onAdminOpen}>⚙</button>
      </div>
    </header>
  )
}
