import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { useLockBodyScroll } from '../hooks/useLockBodyScroll'
import { badgeLabel, BADGES, hasOldPrice } from '../utils/badges'
import ProductImage from './ProductImage'
import styles from './ProductDetailSheet.module.css'

const money = n => '$' + (n || 0).toLocaleString('es-AR')

// Ficha del producto: foto grande, descripción completa, precio y cantidad.
// Se abre al tocar la foto o el nombre de un producto en el catálogo.
export default function ProductDetailSheet({ product, qty, price, onInc, onDec, onClose }) {
  useLockBodyScroll()
  const label = badgeLabel(product)
  const imgRef = useRef(null)
  const add = () => onInc(imgRef.current) // la foto grande vuela al carrito
  const hasWholesale = product.priceWholesale && product.wholesaleMin

  return createPortal(
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.sheet} onClick={e => e.stopPropagation()} role="dialog" aria-label={product.name}>
        <button className={styles.close} onClick={onClose} aria-label="Cerrar">✕</button>

        <div className={styles.imgWrap} ref={imgRef}>
          {product.image
            ? <ProductImage src={product.image} alt={product.name} className={styles.img} />
            : <span className={styles.emoji}>{product.emoji || '📦'}</span>
          }
          {label && <span className={`${styles.badge} ${styles[BADGES[product.badge].className]}`}>{label}</span>}
        </div>

        <div className={styles.body}>
          <h2 className={styles.name}>{product.name}</h2>
          {product.desc && <p className={styles.desc}>{product.desc}</p>}
          {product.details && <p className={styles.details}>{product.details}</p>}

          {product.showPrice && (
            <div className={styles.priceRow}>
              <span className={styles.price}>{money(price)}</span>
              {hasOldPrice(product) && <span className={styles.oldPrice}>{money(product.priceBefore)}</span>}
            </div>
          )}
          {product.showPrice && hasWholesale && (
            <p className={styles.wholesale}>
              {qty >= product.wholesaleMin
                ? `✅ Precio mayorista aplicado (${money(product.priceWholesale)} c/u)`
                : `💡 Llevando ${product.wholesaleMin} o más: ${money(product.priceWholesale)} c/u`}
            </p>
          )}

          <div className={styles.actions}>
            {qty === 0 ? (
              <button className={styles.addBtn} onClick={add}>Agregar al pedido</button>
            ) : (
              <>
                <div className={styles.qtyRow}>
                  <button className={styles.qtyBtn} onClick={onDec} aria-label="Quitar uno">−</button>
                  <span key={qty} className={styles.qtyNum} aria-live="polite">{qty}</span>
                  <button className={styles.qtyBtn} onClick={add} aria-label="Agregar uno">+</button>
                </div>
                <button className={styles.doneBtn} onClick={onClose}>Listo ✓</button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}
