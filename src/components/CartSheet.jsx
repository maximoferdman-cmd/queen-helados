import { useState } from 'react'
import { useApp } from '../context/AppContext'
import { useLockBodyScroll } from '../hooks/useLockBodyScroll'
import { useStoreStatus } from '../utils/hours'
import ProductImage from './ProductImage'
import { celebrate, vibrate } from '../utils/effects'
import styles from './CartSheet.module.css'

const money = n => '$' + (n || 0).toLocaleString('es-AR')

// "También te puede interesar": hasta 4 productos que no están en el carrito.
// 1º) los que en el panel marcaste para sugerir junto a una categoría que ya está en el carrito
//     (ej: los conos se sugieren cuando hay algo de "Helados").
// 2º) si faltan, completa con los "⭐ Más vendido".
function getSuggestions(cart, products, itemCategory) {
  const inCart = new Set(cart.map(c => c.id))
  const cartCats = new Set(cart.map(itemCategory).filter(Boolean))
  const candidates = products.filter(p =>
    p.active && !inCart.has(p.id) && !p.isBucket && !p.isGio && !p.isSweetCream
  )
  const matched = candidates.filter(p => (p.suggestWith || []).some(cat => cartCats.has(cat)))
  const top = candidates.filter(p => p.badge === 'top' && !matched.includes(p))
  return [...matched, ...top].slice(0, 4)
}

export default function CartSheet({ open, onClose }) {
  useLockBodyScroll(open)
  const {
    cart, products, cartTotal, hasPrice, config, removeFromCart, clearCart, buildWhatsAppUrl,
    getItemQty, setItemQty, effectiveUnitPrice, rememberOrder, lastOrder, repeatLastOrder,
    repeatInfo, setRepeatInfo, itemCategory,
  } = useApp()
  const storeStatus = useStoreStatus(config.hoursEnabled ? config.hours : null)
  const [clientName, setClientName] = useState('')
  const [clientAddress, setClientAddress] = useState('')
  const [justSent, setJustSent] = useState(false)

  if (!open) return null

  const suggestions = cart.length > 0 && !justSent ? getSuggestions(cart, products, itemCategory) : []

  function handleClose() {
    setRepeatInfo(null)
    onClose()
  }

  function handleSend() {
    if (cart.length === 0) return alert('Tu pedido está vacío')
    const url = buildWhatsAppUrl(clientName, clientAddress)
    window.open(url, '_blank')
    if (!justSent) celebrate() // lluvia de confeti y helados 🎉
    rememberOrder() // para el botón "Repetir mi último pedido"
    // No vaciamos el carrito acá: si algo falla al abrir WhatsApp
    // (o el cliente se arrepiente / quiere agregar algo más), el pedido
    // no debe perderse. Se vacía solo cuando el cliente confirma que
    // ya lo mandó, con el botón de abajo.
    setJustSent(true)
  }

  function handleConfirmedClear() {
    clearCart()
    setClientName('')
    setClientAddress('')
    setJustSent(false)
    handleClose()
  }

  return (
    <div className={styles.overlay} onClick={e => e.target === e.currentTarget && handleClose()}>
      <div className={styles.sheet}>
        <div className={styles.handle} />
        <button className={styles.closeBtn} onClick={handleClose} aria-label="Cerrar">✕</button>

        <h2 className={styles.title}>Tu Pedido 🛒</h2>
        <p className={styles.sub}>Revisá antes de enviar</p>

        {/* Resultado de "Repetir mi último pedido" */}
        {repeatInfo && (
          <div className={styles.infoNotice}>
            🔁 Cargamos tu último pedido con los precios de hoy.
            {repeatInfo.skipped > 0 && (
              <> {repeatInfo.skipped === 1
                ? '1 producto ya no está disponible y no se agregó.'
                : `${repeatInfo.skipped} productos ya no están disponibles y no se agregaron.`}</>
            )}
          </div>
        )}

        {/* Fuera de horario: avisamos antes de que mande el pedido */}
        {storeStatus && !storeStatus.open && cart.length > 0 && (
          <div className={styles.closedNotice}>
            🌙 Ahora estamos cerrados. Podés mandar tu pedido igual: te respondemos {storeStatus.when}.
          </div>
        )}

        {cart.length === 0 ? (
          <div className={styles.empty}>
            <span>🛒</span>
            <p>Tu pedido está vacío</p>
            <small>Sumá productos del catálogo</small>
            {lastOrder && (
              <button className={styles.repeatBtn} onClick={repeatLastOrder}>
                🔁 Repetir mi último pedido
              </button>
            )}
          </div>
        ) : (
          <>
            <div className={styles.items}>
              {cart.map(item => {
                const isFixedQty = item.isPromo || item.isBucket || item.giosGroup === 'gio' || item.isSweetCreamItem
                const qty = isFixedQty ? item.qty : getItemQty(item.id)
                const unitPrice = effectiveUnitPrice(item)
                return (
                  <div key={item.id} className={styles.item}>
                    <div className={styles.itemEmoji}>{item.emoji}</div>
                    <div className={styles.itemInfo}>
                      <p className={styles.itemName}>{item.name}</p>
                      {isFixedQty ? (
                        <p className={styles.itemSub}>
                          Cantidad: {item.qty}
                          {item.variantDesc && <><br />{item.variantDesc}</>}
                        </p>
                      ) : (
                        <div className={styles.itemQtyRow}>
                          <button className={styles.itemQtyBtn} onClick={() => setItemQty(item.id, Math.max(0, qty - 1))} aria-label="Quitar uno">−</button>
                          <span className={styles.itemQtyNum}>{qty}</span>
                          <button className={styles.itemQtyBtn} onClick={() => setItemQty(item.id, qty + 1)} aria-label="Agregar uno">+</button>
                        </div>
                      )}
                    </div>
                    {item.showPrice && (
                      <p className={styles.itemPrice}>{money(unitPrice * item.qty)}</p>
                    )}
                    <button className={styles.delBtn} onClick={() => removeFromCart(item.id)} aria-label="Eliminar">🗑</button>
                  </div>
                )
              })}
            </div>

            {hasPrice && config.showTotals && (
              <div className={styles.totalRow}>
                <span className={styles.totalLabel}>Total estimado</span>
                <span className={styles.totalVal}>{money(cartTotal)}</span>
              </div>
            )}

            {/* También te puede interesar */}
            {suggestions.length > 0 && (
              <div className={styles.suggest}>
                <p className={styles.suggestTitle}>También te puede interesar</p>
                <div className={styles.suggestRow}>
                  {suggestions.map(p => (
                    <div key={p.id} className={styles.suggestCard}>
                      <div className={styles.suggestImg}>
                        {p.image
                          ? <ProductImage src={p.image} alt={p.name} className={styles.suggestImgEl} />
                          : <span>{p.emoji || '📦'}</span>}
                      </div>
                      <p className={styles.suggestName}>{p.name}</p>
                      {p.showPrice && <p className={styles.suggestPrice}>{money(p.price)}</p>}
                      <button className={styles.suggestAdd} onClick={() => { vibrate(); setItemQty(p.id, 1) }}>+ Agregar</button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        <div className={styles.field}>
          <label className={styles.fieldLabel}>Tu nombre</label>
          <input
            className={styles.fieldInput}
            type="text"
            placeholder="Ej: María González"
            value={clientName}
            onChange={e => setClientName(e.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.fieldLabel}>Tu dirección (para confirmar cobertura)</label>
          <input
            className={styles.fieldInput}
            type="text"
            placeholder="Ej: Rivadavia 1234, Bernal"
            value={clientAddress}
            onChange={e => setClientAddress(e.target.value)}
          />
        </div>

        {!justSent ? (
          <button className={styles.waBtn} onClick={handleSend}>
            <span>💬</span> Enviar por WhatsApp
          </button>
        ) : (
          <>
            <div className={styles.sentNotice}>
              ✅ Se abrió WhatsApp con tu pedido. Confirmá el envío ahí.
            </div>
            <button className={styles.waBtn} onClick={handleSend}>
              <span>💬</span> Volver a abrir WhatsApp
            </button>
            <button className={styles.confirmClearBtn} onClick={handleConfirmedClear}>
              Ya lo envié, vaciar pedido ✓
            </button>
          </>
        )}

        {cart.length > 0 && !justSent && (
          <button className={styles.clearBtn} onClick={clearCart}>Vaciar pedido</button>
        )}
      </div>
    </div>
  )
}
