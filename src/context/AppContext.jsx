import { createContext, useContext, useState, useEffect } from 'react'
import {
  collection, doc, onSnapshot, addDoc, updateDoc, deleteDoc, setDoc, query, orderBy,
} from 'firebase/firestore'
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { db, auth } from '../firebase'
import { GIO_RETAIL_PRICE, GIO_WHOLESALE_PRICE, GIO_WHOLESALE_MIN, GIO_PISTACHO_PRICE } from '../data/gio'
import { promos } from '../data/promos'

function slugify(s) {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

const AppContext = createContext(null)

const defaultConfig = {
  businessName: 'Mi Negocio',
  tagline: '',
  description: '',
  waNumber: '',
  greeting: 'Hola, quiero hacer este pedido:',
  farewell: 'Gracias',
  showTotals: true,
}

// --- Carrito guardado en el navegador del cliente ---
// Así, si recarga la página o se le cierra el navegador, no pierde el pedido.
// Se descarta si tiene más de 2 días, para no mostrar pedidos viejos.
const CART_KEY = 'queen-cart'
const CART_MAX_AGE = 2 * 24 * 60 * 60 * 1000

function loadSavedCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(CART_KEY))
    if (!saved || !Array.isArray(saved.items)) return []
    if (Date.now() - saved.savedAt > CART_MAX_AGE) return []
    return saved.items
  } catch {
    return []
  }
}

// --- Último pedido enviado (para el botón "Repetir mi último pedido") ---
const LAST_ORDER_KEY = 'queen-last-order'

function loadLastOrder() {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_ORDER_KEY))
    return saved && Array.isArray(saved.items) && saved.items.length > 0 ? saved : null
  } catch {
    return null
  }
}

// Precio de un producto común según la cantidad (mayorista si llega al mínimo)
function priceForQty(product, qty) {
  if (product.priceWholesale && product.wholesaleMin && qty >= product.wholesaleMin) {
    return product.priceWholesale
  }
  return product.price
}

// Ítems del carrito que no son productos comunes del catálogo
const isSpecialItem = item =>
  item.isPromo || item.isBucket || item.giosGroup === 'gio' || item.isSweetCreamItem

export function AppProvider({ children }) {
  const [products, setProducts]         = useState([])
  const [categories, setCategories]     = useState([])
  const [bucketGroups, setBucketGroups] = useState([])
  const [config, setConfigRaw]          = useState(defaultConfig)
  const [configLoaded, setConfigLoaded] = useState(false)
  const [cart, setCart]                 = useState(loadSavedCart)
  const [loading, setLoading]           = useState(true)
  const [loadError, setLoadError]       = useState(false)
  const [user, setUser]                 = useState(null)
  const [lastOrder, setLastOrder]       = useState(loadLastOrder)
  const [repeatInfo, setRepeatInfo]     = useState(null) // resultado de "Repetir pedido"

  // --- Suscripciones en tiempo real a Firestore ---
  useEffect(() => {
    // Si Firebase no responde (sin internet, error de permisos, etc.)
    // mostramos un aviso en vez de quedarnos en "Cargando..." para siempre.
    const onError = err => {
      console.error('Error al leer Firebase:', err)
      setLoadError(true)
      setLoading(false)
    }

    const productsQuery = query(collection(db, 'products'), orderBy('order'))
    const unsubProducts = onSnapshot(productsQuery, snap => {
      setProducts(snap.docs.map(d => ({ id: d.id, ...d.data() })))
      setLoadError(false)
      setLoading(false)
    }, onError)

    const categoriesQuery = query(collection(db, 'categories'), orderBy('order'))
    const unsubCategories = onSnapshot(categoriesQuery, snap => {
      setCategories(snap.docs.map(d => ({ id: d.id, ...d.data() })))
    }, onError)

    const bucketGroupsQuery = query(collection(db, 'bucketGroups'), orderBy('order'))
    const unsubBucketGroups = onSnapshot(bucketGroupsQuery, snap => {
      setBucketGroups(snap.docs.map(d => ({ id: d.id, ...d.data() })))
    }, onError)

    const unsubConfig = onSnapshot(doc(db, 'config', 'general'), snap => {
      if (snap.exists()) setConfigRaw({ ...defaultConfig, ...snap.data() })
      setConfigLoaded(true)
    }, onError)

    const unsubAuth = onAuthStateChanged(auth, setUser)

    return () => { unsubProducts(); unsubCategories(); unsubBucketGroups(); unsubConfig(); unsubAuth() }
  }, [])

  // Guardar el carrito en el navegador cada vez que cambia
  useEffect(() => {
    try {
      if (cart.length === 0) localStorage.removeItem(CART_KEY)
      else localStorage.setItem(CART_KEY, JSON.stringify({ savedAt: Date.now(), items: cart }))
    } catch {
      // Navegador en modo privado o sin espacio: seguimos sin guardar
    }
  }, [cart])

  // Mantener el carrito al día con el catálogo: si cambiaste un precio o
  // un nombre desde el panel, el carrito del cliente se actualiza; si
  // borraste o desactivaste un producto, se saca del carrito.
  useEffect(() => {
    if (loading || loadError) return
    setCart(prev => {
      let changed = false
      const next = prev.flatMap(item => {
        if (item.isBucket && item.bucketGroupId) {
          const group = bucketGroups.find(g => g.id === item.bucketGroupId)
          if (group && group.price !== item.price) {
            changed = true
            return [{ ...item, price: group.price }]
          }
          return [item]
        }
        if (item.isSweetCreamItem) {
          const sc = products.find(p => p.isSweetCream && p.active)
          if (sc && sc.price && sc.price !== item.price) {
            changed = true
            return [{ ...item, price: sc.price }]
          }
          return [item]
        }
        if (isSpecialItem(item)) return [item]

        const product = products.find(p => p.id === item.id)
        if (!product || !product.active) {
          changed = true
          return []
        }
        const price = priceForQty(product, item.qty)
        if (price !== item.price || product.name !== item.name || product.showPrice !== item.showPrice) {
          changed = true
          return [{ ...item, price, name: product.name, showPrice: product.showPrice, emoji: product.emoji }]
        }
        return [item]
      })
      return changed ? next : prev
    })
  }, [products, bucketGroups, loading, loadError])

  async function setConfig(v) {
    await setDoc(doc(db, 'config', 'general'), v, { merge: true })
  }

  // --- Auth ---
  async function login(email, password) {
    await signInWithEmailAndPassword(auth, email, password)
  }
  async function logout() {
    await signOut(auth)
  }

  // --- Cart helpers (siguen en memoria local, no van a Firestore) ---
  const cartCount = cart.reduce((a, c) => a + c.qty, 0)
  const hasPrice  = cart.some(c => c.showPrice)

  // Precio real de un ítem del carrito. Para la mayoría de los productos
  // es simplemente su precio guardado. Para GIO (sin contar Pistachos) el
  // precio depende de cuánto se acumuló EN TOTAL entre todos los sabores
  // del carrito: si entre todos llegan a 6 unidades, todos pasan a precio
  // mayorista — por eso no se puede guardar un precio fijo por ítem.
  function effectiveUnitPrice(item) {
    if (item.giosGroup === 'gio' && item.giosPromoEligible) {
      const totalEligible = cart
        .filter(c => c.giosGroup === 'gio' && c.giosPromoEligible)
        .reduce((s, c) => s + c.qty, 0)
      return totalEligible >= GIO_WHOLESALE_MIN ? GIO_WHOLESALE_PRICE : GIO_RETAIL_PRICE
    }
    return item.price
  }

  const cartTotal = cart.reduce((a, c) => a + (c.showPrice ? effectiveUnitPrice(c) * c.qty : 0), 0)

  function setItemQty(productId, qty) {
    const product = products.find(p => p.id === productId)
    if (!product) return

    const getPrice = (q) => priceForQty(product, q)

    setCart(prev => {
      const exists = prev.find(c => c.id === productId)
      if (qty <= 0) return prev.filter(c => c.id !== productId)
      if (exists) return prev.map(c => c.id === productId ? { ...c, qty, price: getPrice(qty) } : c)
      return [...prev, { id: productId, name: product.name, emoji: product.emoji, price: getPrice(qty), showPrice: product.showPrice, qty }]
    })
  }

  function getItemQty(productId) {
    return cart.find(c => c.id === productId)?.qty || 0
  }

  function removeFromCart(productId) {
    setCart(prev => prev.filter(c => c.id !== productId))
  }

  function clearCart() { setCart([]) }

  // Guarda el carrito actual como "último pedido" (se llama al enviar por WhatsApp)
  function rememberOrder() {
    if (cart.length === 0) return
    const saved = { savedAt: Date.now(), items: cart }
    setLastOrder(saved)
    try { localStorage.setItem(LAST_ORDER_KEY, JSON.stringify(saved)) } catch { /* sin espacio */ }
  }

  // Vuelve a cargar el último pedido en el carrito, con los precios de HOY.
  // Lo que ya no está disponible (producto desactivado, sabor que se sacó,
  // promo que ya no existe) se saltea y se avisa cuántos fueron.
  function repeatLastOrder() {
    if (!lastOrder) return
    let skipped = 0
    const fresh = []
    lastOrder.items.forEach((item, i) => {
      const uid = `${Date.now()}_${i}`
      if (item.isPromo) {
        const promo = item.promoId != null ? promos.find(p => p.id === item.promoId) : null
        if (item.promoId != null && !promo) { skipped++; return }
        fresh.push({ ...item, id: `promo_${item.promoId ?? 'x'}_${uid}`, price: promo ? promo.price : item.price })
      } else if (item.isBucket) {
        const group = bucketGroups.find(g => g.id === item.bucketGroupId)
        if (!group || (item.flavor && !group.flavors.includes(item.flavor))) { skipped++; return }
        fresh.push({ ...item, id: `bucket_${group.id}_${uid}`, price: group.price })
      } else if (item.giosGroup === 'gio') {
        if (!products.some(p => p.isGio && p.active)) { skipped++; return }
        fresh.push(item)
      } else if (item.isSweetCreamItem) {
        const sc = products.find(p => p.isSweetCream && p.active)
        if (!sc) { skipped++; return }
        fresh.push({ ...item, price: sc.price || item.price })
      } else {
        const product = products.find(p => p.id === item.id)
        if (!product || !product.active) { skipped++; return }
        fresh.push({ ...item, name: product.name, emoji: product.emoji, showPrice: product.showPrice, price: priceForQty(product, item.qty) })
      }
    })

    // Lo sumamos a lo que ya haya en el carrito (si un producto ya está, suma cantidades)
    setCart(prev => {
      const next = [...prev]
      fresh.forEach(item => {
        const idx = next.findIndex(c => c.id === item.id)
        if (idx === -1) return next.push(item)
        const qty = next[idx].qty + item.qty
        const product = products.find(p => p.id === item.id)
        next[idx] = { ...next[idx], qty, price: product ? priceForQty(product, qty) : next[idx].price }
      })
      return next
    })
    setRepeatInfo({ added: fresh.length, skipped })
  }

  // ¿De qué categoría es este ítem del carrito? (para las sugerencias)
  function itemCategory(item) {
    if (item.isPromo) return null
    if (item.isBucket) return products.find(p => p.isBucket && p.bucketGroupId === item.bucketGroupId)?.cat ?? null
    if (item.giosGroup === 'gio') return products.find(p => p.isGio)?.cat ?? null
    if (item.isSweetCreamItem) return products.find(p => p.isSweetCream)?.cat ?? null
    return products.find(p => p.id === item.id)?.cat ?? null
  }

  function addPromoToCart(promo, selections) {
    const id = `promo_${promo.id}_${Date.now()}`
    const variantDesc = promo.items
      .filter(item => item.variants)
      .map(item => `${item.name}: ${selections[item.id]}`)
      .join(' · ')
    setCart(prev => [...prev, {
      id,
      name: promo.name,
      emoji: '🎁',
      price: promo.price,
      showPrice: true,
      qty: 1,
      isPromo: true,
      promoId: promo.id,
      variantDesc,
    }])
  }

  function addBucketToCart(group, flavor) {
    const id = `bucket_${group.id}_${Date.now()}`
    setCart(prev => [...prev, {
      id,
      name: `Balde 10L ${group.label} - ${flavor}`,
      emoji: '🪣',
      price: group.price,
      showPrice: true,
      qty: 1,
      isBucket: true,
      bucketGroupId: group.id,
      flavor,
    }])
  }

  // --- Edición de los grupos de sabores de los Baldes 10L (desde el panel) ---
  async function addBucketFlavor(groupId, flavor) {
    const group = bucketGroups.find(g => g.id === groupId)
    if (!group) return
    const trimmed = flavor.trim()
    if (!trimmed || group.flavors.includes(trimmed)) return
    await updateDoc(doc(db, 'bucketGroups', groupId), { flavors: [...group.flavors, trimmed] })
  }

  async function removeBucketFlavor(groupId, flavor) {
    const group = bucketGroups.find(g => g.id === groupId)
    if (!group) return
    await updateDoc(doc(db, 'bucketGroups', groupId), { flavors: group.flavors.filter(f => f !== flavor) })
  }

  async function updateBucketGroupPrice(groupId, price) {
    await updateDoc(doc(db, 'bucketGroups', groupId), { price })
  }

  // --- GIO: 10 sabores, uno de los cuales (Pistachos) queda afuera de la
  // promo mayorista. Cada sabor es su propio ítem de carrito con id estable
  // (así reabrir el panel actualiza en vez de duplicar). El precio real de
  // cada uno se calcula con effectiveUnitPrice(), no se guarda fijo acá.
  function getGioFlavorQty(flavorName) {
    const id = `gio_${slugify(flavorName)}`
    return cart.find(c => c.id === id)?.qty || 0
  }

  function setGioFlavorQty(flavorName, qty, isPistacho) {
    const id = `gio_${slugify(flavorName)}`
    setCart(prev => {
      if (qty <= 0) return prev.filter(c => c.id !== id)
      const basePrice = isPistacho ? GIO_PISTACHO_PRICE : GIO_RETAIL_PRICE
      const item = {
        id,
        name: `GIO ${flavorName}`,
        emoji: '🍫',
        price: basePrice,
        showPrice: true,
        qty,
        giosGroup: 'gio',
        giosPromoEligible: !isPistacho,
      }
      const exists = prev.find(c => c.id === id)
      if (exists) return prev.map(c => c.id === id ? item : c)
      return [...prev, item]
    })
  }

  // --- Sweet Cream: caja x40 de un solo sabor, sin descuento por cantidad.
  function getSweetCreamFlavorQty(flavorName) {
    const id = `sweetcream_${slugify(flavorName)}`
    return cart.find(c => c.id === id)?.qty || 0
  }

  function setSweetCreamFlavorQty(flavorName, qty, price) {
    const id = `sweetcream_${slugify(flavorName)}`
    setCart(prev => {
      if (qty <= 0) return prev.filter(c => c.id !== id)
      const item = {
        id,
        name: `Sweet Cream ${flavorName} (caja x40)`,
        emoji: '🧊',
        price,
        showPrice: true,
        qty,
        isSweetCreamItem: true,
      }
      const exists = prev.find(c => c.id === id)
      if (exists) return prev.map(c => c.id === id ? item : c)
      return [...prev, item]
    })
  }

  function buildWhatsAppUrl(clientName, clientAddress) {
    let msg = config.greeting + '\n\n'
    cart.forEach(item => {
      const unitPrice = effectiveUnitPrice(item)
      let line = `• ${item.qty} ${item.name}`
      if (item.variantDesc) line += `\n   (${item.variantDesc})`
      msg += item.showPrice
        ? `${line} — $${(unitPrice * item.qty).toLocaleString('es-AR')}\n`
        : `${line}\n`
    })
    if (hasPrice && config.showTotals) {
      msg += `\n*Total estimado: $${cartTotal.toLocaleString('es-AR')}*\n`
    }
    if (clientName) msg += `\nNombre: ${clientName}`
    if (clientAddress) msg += `\nDirección: ${clientAddress}`
    msg += '\n\n' + config.farewell
    return `https://wa.me/${config.waNumber}?text=${encodeURIComponent(msg)}`
  }

  // --- Product helpers (ahora escriben en Firestore) ---
  async function addProduct(product) {
    const maxOrder = products.reduce((max, p) => Math.max(max, p.order ?? 0), 0)
    await addDoc(collection(db, 'products'), { ...product, active: true, order: maxOrder + 1 })
  }

  async function updateProduct(id, changes) {
    await updateDoc(doc(db, 'products', id), changes)
  }

  async function deleteProduct(id) {
    await deleteDoc(doc(db, 'products', id))
    removeFromCart(id)
  }

  // --- Category helpers ---
  async function addCategory(cat) {
    if (categories.find(c => c.id === cat.id)) return false
    const maxOrder = categories.reduce((max, c) => Math.max(max, c.order ?? 0), 0)
    await setDoc(doc(db, 'categories', cat.id), {
      name: cat.name,
      emoji: cat.emoji,
      subcategories: cat.subcategories || [],
      order: maxOrder + 1,
    })
    return true
  }

  async function updateCategory(id, changes) {
    await updateDoc(doc(db, 'categories', id), changes)
  }

  async function deleteCategory(id) {
    await deleteDoc(doc(db, 'categories', id))
  }

  function getSubcategories(catId) {
    const cat = categories.find(c => c.id === catId)
    return cat?.subcategories || []
  }

  return (
    <AppContext.Provider value={{
      products, categories, bucketGroups, config, configLoaded, cart, loading, loadError, user,
      cartCount, cartTotal, hasPrice, effectiveUnitPrice,
      setItemQty, getItemQty, removeFromCart, clearCart, buildWhatsAppUrl,
      addProduct, updateProduct, deleteProduct,
      addCategory, deleteCategory, updateCategory,
      setConfig, getSubcategories,
      addPromoToCart, addBucketToCart, login, logout,
      addBucketFlavor, removeBucketFlavor, updateBucketGroupPrice,
      getGioFlavorQty, setGioFlavorQty,
      getSweetCreamFlavorQty, setSweetCreamFlavorQty,
      lastOrder, rememberOrder, repeatLastOrder, repeatInfo, setRepeatInfo, itemCategory,
    }}>
      {children}
    </AppContext.Provider>
  )
}
export const useApp = () => useContext(AppContext)