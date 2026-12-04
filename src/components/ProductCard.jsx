import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext'
import { GIO_WHOLESALE_PRICE } from '../data/gio'
import BucketSheet from './BucketSheet'
import GioSheet from './GioSheet'
import SweetCreamSheet from './SweetCreamSheet'
import ProductImage from './ProductImage'
import ProductDetailSheet from './ProductDetailSheet'
import { badgeLabel, BADGES, hasOldPrice } from '../utils/badges'
import { addFx, productTint, useReveal } from '../utils/effects'
import styles from './ProductCard.module.css'

const money = n => '$' + (n || 0).toLocaleString('es-AR')

// Foto del producto (o su emoji si no tiene foto), con su etiqueta.
// Es un botón: al tocarla se abre la ficha del producto.
function CardImage({ product, fallback, onOpen, imgRef }) {
  const label = badgeLabel(product)
  return (
    <button ref={imgRef} className={styles.imgWrap} onClick={onOpen} aria-label={`Ver ${product.name}`}>
      {product.image
        ? <ProductImage src={product.image} alt={product.name} className={styles.img} />
        : <span className={styles.emoji}>{product.emoji || fallback}</span>
      }
      {label && <span className={`${styles.badge} ${styles[BADGES[product.badge].className]}`}>{label}</span>}
    </button>
  )
}

// Tarjeta de los productos especiales (GIO, Sweet Cream, Baldes):
// en vez de + y −, tienen un botón que abre una ventana para elegir sabor.
// Clases y estilo comunes: aparición al bajar, color según el sabor, brillo en ofertas
function useCardFx(product) {
  const ref = useReveal()
  const className = `${styles.card} ${product.badge === 'oferta' ? styles.cardOferta : ''}`
  return { ref, className, style: productTint(product) }
}

function SpecialCard({ product, fallback, priceText, buttonText, onOpen, children }) {
  const fx = useCardFx(product)
  return (
    <div {...fx}>
      <CardImage product={product} fallback={fallback} onOpen={onOpen} />
      <div className={styles.info}>
        <p className={styles.name}>{product.name}</p>
        {product.desc && <p className={styles.desc}>{product.desc}</p>}
        <p className={styles.price}>{priceText}</p>
        <button className={`${styles.addBtn} ${styles.addBtnFull}`} onClick={onOpen}>
          {buttonText}
        </button>
      </div>
      {children}
    </div>
  )
}

export default function ProductCard({ product }) {
  const { getItemQty, setItemQty, bucketGroups } = useApp()
  const [sheetOpen, setSheetOpen] = useState(false)
  const qty = getItemQty(product.id)
  const close = () => setSheetOpen(false)
  const fx = useCardFx(product)
  const imgRef = useRef(null)

  // "✓" verde por un ratito después de agregar
  const [added, setAdded] = useState(0)
  useEffect(() => {
    if (!added) return
    const id = setTimeout(() => setAdded(0), 900)
    return () => clearTimeout(id)
  }, [added])

  // sourceEl: la foto que "vuela" al carrito (la de la tarjeta o la de la ficha)
  const inc = (sourceEl = imgRef.current) => {
    addFx(sourceEl)
    setItemQty(product.id, qty + 1)
    setAdded(n => n + 1)
  }
  const dec = () => setItemQty(product.id, Math.max(0, qty - 1))

  // Precio dinámico según cantidad
  const hasWholesale = product.priceWholesale && product.wholesaleMin
  const currentPrice = hasWholesale && qty >= product.wholesaleMin
    ? product.priceWholesale
    : product.price

  // --- Producto especial: GIO, 10 sabores con promo mayorista combinada ---
  if (product.isGio) {
    return (
      <SpecialCard product={product} fallback="🍫" priceText={`Desde ${money(GIO_WHOLESALE_PRICE)}`}
        buttonText="Ver sabores 🍫" onOpen={() => setSheetOpen(true)}>
        {sheetOpen && <GioSheet onClose={close} />}
      </SpecialCard>
    )
  }

  // --- Producto especial: Sweet Cream, caja x40 de un sabor a elegir ---
  if (product.isSweetCream) {
    return (
      <SpecialCard product={product} fallback="🧊" priceText={`${money(product.price)} / caja x40`}
        buttonText="Elegir sabor 🧊" onOpen={() => setSheetOpen(true)}>
        {sheetOpen && <SweetCreamSheet price={product.price || 0} onClose={close} />}
      </SpecialCard>
    )
  }

  // --- Producto especial: balde 10L con sabor a elegir ---
  if (product.isBucket) {
    const group = bucketGroups.find(g => g.id === product.bucketGroupId)
    if (!group) return null
    return (
      <SpecialCard product={product} fallback="🪣" priceText={money(group.price)}
        buttonText="Elegir sabor 🍦" onOpen={() => setSheetOpen(true)}>
        {sheetOpen && <BucketSheet group={group} onClose={close} />}
      </SpecialCard>
    )
  }

  const openDetail = () => setSheetOpen(true)

  return (
    <div {...fx}>
      <CardImage product={product} fallback="📦" onOpen={openDetail} imgRef={imgRef} />
      <div className={styles.info}>
        <button className={styles.nameBtn} onClick={openDetail}>{product.name}</button>
        {product.desc && <p className={styles.desc}>{product.desc}</p>}
        {product.showPrice && (
          <div>
            <p className={styles.price}>
              {money(currentPrice)}
              {hasOldPrice(product) && <span className={styles.oldPrice}>{money(product.priceBefore)}</span>}
            </p>
            {hasWholesale && (
              <p className={styles.wholesaleTag}>
                {qty >= product.wholesaleMin
                  ? '✅ Precio mayorista aplicado'
                  : `💡 x${product.wholesaleMin}+ → ${money(product.priceWholesale)}`
                }
              </p>
            )}
          </div>
        )}
        {/* Si no está en el pedido: un solo botón grande "Agregar".
            Si ya está: − cantidad +, ocupando todo el ancho. */}
        {qty === 0 ? (
          <button className={`${styles.addBtn} ${styles.addBtnFull}`} onClick={() => inc()}>
            Agregar
          </button>
        ) : (
          <div className={`${styles.qtyRow} ${added ? styles.qtyRowAdded : ''}`}>
            <button className={styles.qtyBtn} onClick={dec} aria-label="Quitar uno">−</button>
            <span key={qty} className={styles.qtyNum} aria-live="polite">
              {added ? <span className={styles.check}>✓ </span> : null}{qty}
            </span>
            <button className={styles.qtyBtn} onClick={() => inc()} aria-label="Agregar uno">+</button>
          </div>
        )}
      </div>
      {sheetOpen && (
        <ProductDetailSheet product={product} qty={qty} price={currentPrice}
          onInc={inc} onDec={dec} onClose={close} />
      )}
    </div>
  )
}
