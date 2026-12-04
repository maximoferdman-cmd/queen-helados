// Etiquetas que se le pueden poner a un producto desde el panel admin.
// Se guardan en Firestore en el campo "badge" del producto.
export const BADGES = {
  oferta: { label: '🔥 Oferta', className: 'badgeOferta' },
  nuevo:  { label: '✨ Nuevo', className: 'badgeNuevo' },
  top:    { label: '⭐ Más vendido', className: 'badgeTop' },
}

// Texto de la etiqueta. En las ofertas con precio anterior muestra el % de descuento.
export function badgeLabel(product) {
  const badge = BADGES[product.badge]
  if (!badge) return null
  if (product.badge === 'oferta' && hasOldPrice(product)) {
    const pct = Math.round((1 - product.price / product.priceBefore) * 100)
    if (pct > 0) return `🔥 -${pct}%`
  }
  return badge.label
}

// ¿Hay que mostrar el precio anterior tachado?
export function hasOldPrice(product) {
  return product.badge === 'oferta' && product.priceBefore > product.price
}
