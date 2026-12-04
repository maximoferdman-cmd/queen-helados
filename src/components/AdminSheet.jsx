import { useState, useEffect } from 'react'
import { useApp } from '../context/AppContext'
import { useLockBodyScroll } from '../hooks/useLockBodyScroll'
import { GIO_WHOLESALE_PRICE } from '../data/gio'
import { BADGES } from '../utils/badges'
import { DAY_NAMES, DEFAULT_HOURS } from '../utils/hours'
import styles from './AdminSheet.module.css'

const TABS = ['Productos', 'Nuevo', 'Categorías', 'Baldes', 'Config']

const EMPTY_FORM = {
  name: '', desc: '', price: '', emoji: '', image: '', cat: '', subcat: '', showPrice: true, active: true,
  bucketGroupId: '', isGio: false, isSweetCream: false, priceWholesale: '', wholesaleMin: '',
  badge: '', priceBefore: '', details: '', suggestWith: [],
}

// Convierte los campos extra del formulario (etiqueta, precio anterior, detalle,
// sugerencias) al formato que se guarda en Firebase
function extraFieldsToSave(f) {
  return {
    badge: f.badge || null,
    priceBefore: f.badge === 'oferta' ? (parseFloat(f.priceBefore) || null) : null,
    details: (f.details || '').trim(),
    suggestWith: f.suggestWith || [],
  }
}

export default function AdminSheet({ open, onClose }) {
  useLockBodyScroll(open)
  const {
    products, categories, bucketGroups, config, configLoaded,
    addProduct, updateProduct, deleteProduct,
    addCategory, deleteCategory, updateCategory, setConfig, getSubcategories,
    addBucketFlavor, removeBucketFlavor, updateBucketGroupPrice,
    user, login, logout,
  } = useApp()
  const [tab, setTab] = useState(0)
  const [form, setForm] = useState(EMPTY_FORM)
  const [catForm, setCatForm] = useState({ emoji: '', name: '' })
  const [cfgForm, setCfgForm] = useState({ ...config })
  const [cfgDirty, setCfgDirty] = useState(false) // ¿el admin tocó algo sin guardar?
  const [loginForm, setLoginForm] = useState({ email: '', password: '' })
  const [loginError, setLoginError] = useState('')
  const [search, setSearch] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editForm, setEditForm] = useState(null)
  const [editingCatId, setEditingCatId] = useState(null)
  const [editCatForm, setEditCatForm] = useState(null)

  // Antes el formulario de Config copiaba los datos UNA sola vez, al abrir
  // la web. Si Firebase todavía no los había mandado, quedaban los valores
  // vacíos y al guardar se borraba el número de WhatsApp real.
  // Ahora el formulario se actualiza cada vez que llega la config de
  // Firebase, salvo que estés en medio de una edición.
  useEffect(() => {
    if (!cfgDirty) setCfgForm({ ...config })
  }, [config, cfgDirty])

  if (!open) return null

  async function handleLogin() {
    setLoginError('')
    try {
      await login(loginForm.email, loginForm.password)
    } catch (e) {
      setLoginError('Email o contraseña incorrectos')
    }
  }

  function handleAddProduct() {
    if (!form.name.trim()) return alert('Ingresá el nombre')
    const isBucket = !!form.bucketGroupId
    const group = isBucket ? bucketGroups.find(g => g.id === form.bucketGroupId) : null
    let price = parseFloat(form.price) || 0
    if (isBucket) price = group.price
    if (form.isGio) price = GIO_WHOLESALE_PRICE
    const isSpecial = isBucket || form.isGio || form.isSweetCream
    addProduct({
      ...form,
      isBucket,
      price,
      showPrice: true,
      cat: form.cat || categories[0]?.id,
      subcat: form.subcat || null,
      priceWholesale: isSpecial ? null : (parseFloat(form.priceWholesale) || null),
      wholesaleMin: isSpecial ? null : (parseInt(form.wholesaleMin) || null),
      ...extraFieldsToSave(form),
    })
    setForm(EMPTY_FORM)
    setTab(0)
  }

  function startEdit(p) {
    setEditingId(p.id)
    setEditForm({
      name: p.name,
      desc: p.desc || '',
      price: p.price,
      emoji: p.emoji || '',
      image: p.image || '',
      cat: p.cat,
      subcat: p.subcat || '',
      showPrice: p.showPrice,
      priceWholesale: p.priceWholesale || '',
      wholesaleMin: p.wholesaleMin || '',
      badge: p.badge || '',
      priceBefore: p.priceBefore || '',
      details: p.details || '',
      suggestWith: p.suggestWith || [],
    })
  }

  function cancelEdit() {
    setEditingId(null)
    setEditForm(null)
  }

  function saveEdit(id) {
    if (!editForm.name.trim()) return alert('Ingresá el nombre')
    updateProduct(id, {
      ...editForm,
      price: parseFloat(editForm.price) || 0,
      priceWholesale: parseFloat(editForm.priceWholesale) || null,
      wholesaleMin: parseInt(editForm.wholesaleMin) || null,
      subcat: editForm.subcat || null,
      ...extraFieldsToSave(editForm),
    })
    setEditingId(null)
    setEditForm(null)
  }

  async function handleAddCat() {
    if (!catForm.name.trim()) return alert('Ingresá el nombre')
    const id = catForm.name.toLowerCase().replace(/\s+/g, '-')
    const ok = await addCategory({ id, name: catForm.name, emoji: catForm.emoji || '📁' })
    if (!ok) return alert('Ya existe una categoría con ese nombre')
    setCatForm({ emoji: '', name: '' })
  }

  // Si la categoría tiene productos, avisamos: al borrarla dejan de verse
  function handleDeleteCat(c) {
    const count = products.filter(p => p.cat === c.id).length
    const msg = count > 0
      ? `"${c.name}" tiene ${count} producto(s). Si la borrás, esos productos dejan de verse en la web (no se borran: podés pasarlos a otra categoría desde "Editar").\n\n¿Borrar igual?`
      : `¿Eliminar la categoría "${c.name}"?`
    if (window.confirm(msg)) deleteCategory(c.id)
  }

  function startEditCat(c) {
    setEditingCatId(c.id)
    setEditCatForm({ name: c.name, emoji: c.emoji, banner: c.banner || '' })
  }

  function cancelEditCat() {
    setEditingCatId(null)
    setEditCatForm(null)
  }

  function saveEditCat(id) {
    if (!editCatForm.name.trim()) return alert('Ingresá el nombre')
    updateCategory(id, editCatForm)
    setEditingCatId(null)
    setEditCatForm(null)
  }

  async function handleSaveConfig() {
    if (!configLoaded) return alert('Esperá un segundo, todavía se está cargando la configuración.')
    const waNumber = String(cfgForm.waNumber || '').replace(/\D/g, '') // solo números
    if (waNumber.length < 10) {
      return alert('El número de WhatsApp parece incompleto. Escribilo sin + ni espacios, ej: 5491155550000')
    }
    // Horarios: cada día abierto tiene que cerrar después de abrir
    const hours = cfgForm.hours || DEFAULT_HOURS
    const badDay = Object.entries(hours).find(([, h]) => h.open && !(h.from < h.to))
    if (badDay) {
      return alert(`Revisá el horario del ${DAY_NAMES[badDay[0]]}: la hora de cierre tiene que ser después de la de apertura.`)
    }
    // Guardamos solo los campos que se editan acá
    const changes = {
      businessName: cfgForm.businessName,
      tagline: cfgForm.tagline,
      waNumber,
      greeting: cfgForm.greeting,
      showTotals: cfgForm.showTotals,
      hoursEnabled: !!cfgForm.hoursEnabled,
      hours,
    }
    try {
      await setConfig(changes)
      setCfgDirty(false)
      alert('✅ Configuración guardada')
    } catch (e) {
      alert('❌ No se pudo guardar. Revisá tu conexión y probá de nuevo.')
    }
  }

  // Cambiar un campo del formulario de Config
  const editCfg = (field, value) => {
    setCfgDirty(true)
    setCfgForm(f => ({ ...f, [field]: value }))
  }

  const filteredProducts = search.trim()
    ? products.filter(p => p.name.toLowerCase().includes(search.toLowerCase()))
    : products

  // --- Pantalla de login si no está autenticado ---
  if (!user) {
    return (
      <div className={styles.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
        <div className={styles.sheet}>
          <div className={styles.handle} />
          <button className={styles.closeBtn} onClick={onClose}>✕</button>
          <h2 className={styles.title}>Panel Admin ⚙</h2>
          <p className={styles.sub}>Iniciá sesión para gestionar el catálogo</p>

          <label className={styles.label}>Email</label>
          <input
            className={styles.input}
            type="email"
            value={loginForm.email}
            onChange={e => setLoginForm(f => ({ ...f, email: e.target.value }))}
          />
          <label className={styles.label}>Contraseña</label>
          <input
            className={styles.input}
            type="password"
            value={loginForm.password}
            onChange={e => setLoginForm(f => ({ ...f, password: e.target.value }))}
            onKeyDown={e => e.key === 'Enter' && handleLogin()}
          />
          {loginError && <p style={{ color: 'var(--accent2)', fontSize: 13, marginTop: 6 }}>{loginError}</p>}
          <button className={styles.saveBtn} onClick={handleLogin}>Ingresar</button>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div className={styles.sheet}>
        <div className={styles.handle} />
        <button className={styles.closeBtn} onClick={onClose}>✕</button>
        <h2 className={styles.title}>Panel Admin ⚙</h2>
        <p className={styles.sub}>Gestioná tu catálogo</p>
        <button className={styles.miniBtn} style={{ marginBottom: 12 }} onClick={logout}>Cerrar sesión</button>

        <div className={styles.tabs}>
          {TABS.map((t, i) => (
            <button key={t} className={`${styles.tab} ${tab === i ? styles.activeTab : ''}`} onClick={() => setTab(i)}>{t}</button>
          ))}
        </div>

        {/* PRODUCTOS */}
        {tab === 0 && (
          <div>
            <input
              className={styles.input}
              placeholder="🔍 Buscar producto..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              style={{ marginBottom: 12 }}
            />
            <div className={styles.list}>
              {filteredProducts.map(p => (
                editingId === p.id ? (
                  <div key={p.id} className={styles.pItem} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                    <label className={styles.label}>Nombre</label>
                    <input className={styles.input} value={editForm.name} onChange={e => setEditForm(f => ({ ...f, name: e.target.value }))} />
                    <label className={styles.label}>Descripción</label>
                    <input className={styles.input} value={editForm.desc} onChange={e => setEditForm(f => ({ ...f, desc: e.target.value }))} />
                    <div className={styles.row2}>
                      <div>
                        <label className={styles.label}>Precio ($)</label>
                        <input className={styles.input} type="number" value={editForm.price} onChange={e => setEditForm(f => ({ ...f, price: e.target.value }))} />
                      </div>
                      <div>
                        <label className={styles.label}>Emoji</label>
                        <input className={styles.input} value={editForm.emoji} onChange={e => setEditForm(f => ({ ...f, emoji: e.target.value }))} />
                      </div>
                    </div>
                    <label className={styles.label}>Imagen (ruta del archivo)</label>
                    <input className={styles.input} placeholder="/balde-comunes.jpg" value={editForm.image} onChange={e => setEditForm(f => ({ ...f, image: e.target.value }))} />
                    <label className={styles.label}>Precio mayorista ($) — opcional</label>
                    <div className={styles.row2}>
                      <div>
                        <input className={styles.input} type="number" placeholder="Ej: 1000" value={editForm.priceWholesale} onChange={e => setEditForm(f => ({ ...f, priceWholesale: e.target.value }))} />
                        <p className={styles.notice} style={{ marginTop: 4 }}>Precio con descuento</p>
                      </div>
                      <div>
                        <input className={styles.input} type="number" placeholder="Ej: 6" value={editForm.wholesaleMin} onChange={e => setEditForm(f => ({ ...f, wholesaleMin: e.target.value }))} />
                        <p className={styles.notice} style={{ marginTop: 4 }}>Cantidad mínima</p>
                      </div>
                    </div>
                    <label className={styles.label}>Categoría</label>
                    <select className={styles.input} value={editForm.cat} onChange={e => setEditForm(f => ({ ...f, cat: e.target.value, subcat: '' }))}>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
                    </select>
                    <SubcatSelect
                      subcats={getSubcategories(editForm.cat)}
                      value={editForm.subcat}
                      onChange={v => setEditForm(f => ({ ...f, subcat: v }))}
                    />
                    <ExtraFields form={editForm} setForm={setEditForm} categories={categories} />
                    <div className={styles.toggleRow}>
                      <span className={styles.toggleLabel}>Mostrar precio</span>
                      <label className={styles.toggle}><input type="checkbox" checked={editForm.showPrice} onChange={e => setEditForm(f => ({ ...f, showPrice: e.target.checked }))} /><span className={styles.slider} /></label>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className={styles.saveBtn} style={{ flex: 1 }} onClick={() => saveEdit(p.id)}>Guardar ✓</button>
                      <button className={styles.miniBtn} onClick={cancelEdit}>Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <div key={p.id} className={styles.pItem}>
                    <span className={styles.pEmoji}>{p.emoji || '📦'}</span>
                    <div className={styles.pInfo}>
                      <p className={styles.pName}>{p.name}</p>
                      <p className={styles.pMeta}>
                        {categories.find(c => c.id === p.cat)?.name || p.cat} · {p.showPrice ? '$' + (p.price || 0).toLocaleString('es-AR') : 'Sin precio'}
                        {p.priceWholesale && p.wholesaleMin && ` · Mayorista: $${p.priceWholesale.toLocaleString('es-AR')} desde x${p.wholesaleMin}`}
                        {BADGES[p.badge] && ` · ${BADGES[p.badge].label}`}
                      </p>
                    </div>
                    <div className={styles.pActions}>
                      <button className={styles.miniBtn} onClick={() => startEdit(p)}>✏️ Editar</button>
                      <button className={`${styles.miniBtn} ${p.active ? styles.on : ''}`} onClick={() => updateProduct(p.id, { active: !p.active })}>{p.active ? '✓ Activo' : 'Inactivo'}</button>
                      <button className={`${styles.miniBtn} ${styles.del}`} onClick={() => { if (window.confirm('¿Eliminar?')) deleteProduct(p.id) }}>🗑</button>
                    </div>
                  </div>
                )
              ))}
              {filteredProducts.length === 0 && (
                <p className={styles.sub} style={{ textAlign: 'center', padding: 20 }}>No se encontraron productos</p>
              )}
            </div>
          </div>
        )}

        {/* NUEVO */}
        {tab === 1 && (
          <div>
            <div className={styles.notice}>💡 Los cambios se guardan en Firebase y se ven en todos los dispositivos, al instante.</div>
            <label className={styles.label}>Nombre *</label>
            <input className={styles.input} placeholder="Helado Frutilla x500ml" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
            <label className={styles.label}>Descripción</label>
            <input className={styles.input} placeholder="Opcional" value={form.desc} onChange={e => setForm(f => ({ ...f, desc: e.target.value }))} />
            <div className={styles.row2}>
              <div>
                <label className={styles.label}>Precio ($)</label>
                <input className={styles.input} type="number" placeholder="1200" value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} />
              </div>
              <div>
                <label className={styles.label}>Emoji</label>
                <input className={styles.input} placeholder="🍦" value={form.emoji} onChange={e => setForm(f => ({ ...f, emoji: e.target.value }))} />
              </div>
            </div>
            <label className={styles.label}>Imagen (ruta del archivo)</label>
            <input className={styles.input} placeholder="/balde-comunes.jpg" value={form.image} onChange={e => setForm(f => ({ ...f, image: e.target.value }))} />
            <p className={styles.notice}>💡 Primero subí el archivo a la carpeta "public" del proyecto, corré "npm run optimizar-imagenes" y hacé push. Después pegá acá el nombre, empezando con "/" (ej: /balde-comunes.jpg).</p>

            {!form.bucketGroupId && !form.isGio && !form.isSweetCream && (
              <>
                <label className={styles.label}>Precio mayorista ($) — opcional</label>
                <div className={styles.row2}>
                  <div>
                    <input className={styles.input} type="number" placeholder="Ej: 1000" value={form.priceWholesale} onChange={e => setForm(f => ({ ...f, priceWholesale: e.target.value }))} />
                    <p className={styles.notice} style={{ marginTop: 4 }}>Precio con descuento</p>
                  </div>
                  <div>
                    <input className={styles.input} type="number" placeholder="Ej: 6" value={form.wholesaleMin} onChange={e => setForm(f => ({ ...f, wholesaleMin: e.target.value }))} />
                    <p className={styles.notice} style={{ marginTop: 4 }}>Cantidad mínima</p>
                  </div>
                </div>
              </>
            )}
            <label className={styles.label}>¿Es un balde 10L?</label>
            <select className={styles.input} value={form.bucketGroupId} onChange={e => setForm(f => ({ ...f, bucketGroupId: e.target.value }))}>
              <option value="">No, es un producto normal</option>
              {bucketGroups.map(g => (
                <option key={g.id} value={g.id}>{g.label} (${g.price.toLocaleString('es-AR')})</option>
              ))}
            </select>
            {form.bucketGroupId && (
              <p className={styles.notice}>💡 El cliente va a poder elegir el sabor entre los {bucketGroups.find(g => g.id === form.bucketGroupId)?.flavors.length} de "{bucketGroups.find(g => g.id === form.bucketGroupId)?.label}". El precio se toma automático de ese tipo.</p>
            )}

            <div className={styles.toggleRow}>
              <span className={styles.toggleLabel}>Es el producto GIO (10 sabores, promo mayorista combinada)</span>
              <label className={styles.toggle}><input type="checkbox" checked={form.isGio} onChange={e => setForm(f => ({ ...f, isGio: e.target.checked, isSweetCream: false }))} /><span className={styles.slider} /></label>
            </div>
            {form.isGio && (
              <p className={styles.notice}>💡 El cliente va a poder elegir entre los 10 sabores de GIO. El precio baja solo cuando entre todos (menos Pistachos) suman 6 o más.</p>
            )}

            <div className={styles.toggleRow}>
              <span className={styles.toggleLabel}>Es Sweet Cream (caja x40, elegir sabor y cantidad)</span>
              <label className={styles.toggle}><input type="checkbox" checked={form.isSweetCream} onChange={e => setForm(f => ({ ...f, isSweetCream: e.target.checked, isGio: false }))} /><span className={styles.slider} /></label>
            </div>
            {form.isSweetCream && (
              <p className={styles.notice}>💡 El cliente va a elegir 1 sabor de los 9 y cuántas cajas quiere, al precio por caja que pongas arriba.</p>
            )}

            <label className={styles.label}>Categoría</label>
            <select className={styles.input} value={form.cat} onChange={e => setForm(f => ({ ...f, cat: e.target.value, subcat: '' }))}>
              {categories.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
            </select>
            <SubcatSelect
              subcats={getSubcategories(form.cat || categories[0]?.id)}
              value={form.subcat}
              onChange={v => setForm(f => ({ ...f, subcat: v }))}
            />
            <ExtraFields form={form} setForm={setForm} categories={categories} />
            {!form.bucketGroupId && (
              <div className={styles.toggleRow}>
                <span className={styles.toggleLabel}>Mostrar precio</span>
                <label className={styles.toggle}><input type="checkbox" checked={form.showPrice} onChange={e => setForm(f => ({ ...f, showPrice: e.target.checked }))} /><span className={styles.slider} /></label>
              </div>
            )}
            <button className={styles.saveBtn} onClick={handleAddProduct}>Guardar Producto ✓</button>
          </div>
        )}

        {/* CATEGORÍAS */}
        {tab === 2 && (
          <div>
            <div className={styles.row2} style={{ marginBottom: 12 }}>
              <input className={styles.input} placeholder="🧊 Emoji" value={catForm.emoji} onChange={e => setCatForm(f => ({ ...f, emoji: e.target.value }))} />
              <input className={styles.input} placeholder="Nombre" value={catForm.name} onChange={e => setCatForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <button className={styles.saveBtn} style={{ marginBottom: 20 }} onClick={handleAddCat}>+ Agregar Categoría</button>
            <div className={styles.list}>
              {categories.map(c => (
                editingCatId === c.id ? (
                  <div key={c.id} className={styles.catItem} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                    <div className={styles.row2}>
                      <input className={styles.input} placeholder="Emoji" value={editCatForm.emoji} onChange={e => setEditCatForm(f => ({ ...f, emoji: e.target.value }))} />
                      <input className={styles.input} placeholder="Nombre" value={editCatForm.name} onChange={e => setEditCatForm(f => ({ ...f, name: e.target.value }))} />
                    </div>
                    <label className={styles.label}>Mensaje pasajero (opcional)</label>
                    <input className={styles.input} placeholder="Ej: Panificados frescos todos los días 🥖 Pedí antes de las 18hs" value={editCatForm.banner || ''} onChange={e => setEditCatForm(f => ({ ...f, banner: e.target.value }))} />
                    <p className={styles.notice} style={{ marginTop: 0 }}>💡 Se desliza arriba de los productos cuando el cliente entra a esta categoría. Dejalo vacío para sacarlo.</p>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button className={styles.saveBtn} style={{ flex: 1 }} onClick={() => saveEditCat(c.id)}>Guardar ✓</button>
                      <button className={styles.miniBtn} onClick={cancelEditCat}>Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <div key={c.id} className={styles.catItem}>
                    <span>{c.emoji}</span>
                    <span className={styles.catName}>{c.name}</span>
                    <button className={styles.miniBtn} onClick={() => startEditCat(c)}>✏️</button>
                    <button className={`${styles.miniBtn} ${styles.del}`} onClick={() => handleDeleteCat(c)}>🗑</button>
                  </div>
                )
              ))}
            </div>
          </div>
        )}

        {/* BALDES */}
        {tab === 3 && (
          <div>
            <p className={styles.notice}>💡 Acá manejás los sabores de cada tipo de balde y su precio. Los cambios se ven al instante para los clientes.</p>
            {bucketGroups.map(group => (
              <BucketGroupEditor
                key={group.id}
                group={group}
                onAddFlavor={f => addBucketFlavor(group.id, f)}
                onRemoveFlavor={f => removeBucketFlavor(group.id, f)}
                onUpdatePrice={p => updateBucketGroupPrice(group.id, p)}
              />
            ))}
          </div>
        )}

        {/* CONFIG */}
        {tab === 4 && (
          <div>
            <label className={styles.label}>Nombre del negocio</label>
            <input className={styles.input} value={cfgForm.businessName} onChange={e => editCfg('businessName', e.target.value)} />
            <label className={styles.label}>Título grande de la portada</label>
            <input className={styles.input} placeholder="Ej: Queen Helados Bernal" value={cfgForm.tagline} onChange={e => editCfg('tagline', e.target.value)} />
            <label className={styles.label}>Número WhatsApp (sin +)</label>
            <input className={styles.input} placeholder="5491155550000" value={cfgForm.waNumber} onChange={e => editCfg('waNumber', e.target.value)} />
            <label className={styles.label}>Mensaje de saludo</label>
            <input className={styles.input} value={cfgForm.greeting} onChange={e => editCfg('greeting', e.target.value)} />
            <div className={styles.toggleRow}>
              <span className={styles.toggleLabel}>Mostrar totales en carrito</span>
              <label className={styles.toggle}><input type="checkbox" checked={cfgForm.showTotals} onChange={e => editCfg('showTotals', e.target.checked)} /><span className={styles.slider} /></label>
            </div>
            <HoursEditor
              enabled={!!cfgForm.hoursEnabled}
              hours={cfgForm.hours || DEFAULT_HOURS}
              onToggle={v => editCfg('hoursEnabled', v)}
              onChange={h => editCfg('hours', h)}
            />
            <button className={styles.saveBtn} onClick={handleSaveConfig}>Guardar Config ✓</button>
          </div>
        )}
      </div>
    </div>
  )
}

// --- Campos extra del producto: etiqueta, precio anterior, detalle y sugerencias ---
function ExtraFields({ form, setForm, categories }) {
  const set = (field, value) => setForm(f => ({ ...f, [field]: value }))
  const toggleSuggest = catId => setForm(f => {
    const list = f.suggestWith || []
    return { ...f, suggestWith: list.includes(catId) ? list.filter(c => c !== catId) : [...list, catId] }
  })

  return (
    <>
      <label className={styles.label}>Etiqueta</label>
      <select className={styles.input} value={form.badge || ''} onChange={e => set('badge', e.target.value)}>
        <option value="">Sin etiqueta</option>
        {Object.entries(BADGES).map(([id, b]) => <option key={id} value={id}>{b.label}</option>)}
      </select>
      <p className={styles.notice} style={{ marginTop: 6 }}>💡 Los productos con etiqueta aparecen también en la fila "⭐ Destacados", arriba de todo.</p>

      {form.badge === 'oferta' && (
        <>
          <label className={styles.label}>Precio anterior ($) — se muestra tachado</label>
          <input className={styles.input} type="number" placeholder="Ej: 15000" value={form.priceBefore || ''} onChange={e => set('priceBefore', e.target.value)} />
          <p className={styles.notice} style={{ marginTop: 6 }}>💡 Tiene que ser mayor que el precio actual. La etiqueta muestra el % de descuento solo.</p>
        </>
      )}

      <label className={styles.label}>Detalle (opcional) — se ve al tocar la foto</label>
      <textarea
        className={styles.input}
        rows={3}
        placeholder="Ej: Caja con 40 unidades. Ideal para kioscos. Mantener congelado."
        value={form.details || ''}
        onChange={e => set('details', e.target.value)}
        style={{ resize: 'vertical', fontFamily: 'inherit' }}
      />

      <label className={styles.label}>Sugerir en el carrito cuando lleven algo de…</label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {categories.map(c => {
          const on = (form.suggestWith || []).includes(c.id)
          return (
            <button
              key={c.id}
              type="button"
              className={`${styles.miniBtn} ${on ? styles.on : ''}`}
              onClick={() => toggleSuggest(c.id)}
            >
              {on ? '✓ ' : ''}{c.emoji} {c.name}
            </button>
          )
        })}
      </div>
      <p className={styles.notice} style={{ marginTop: 6 }}>💡 Ej: en los conos marcá "Helados": cuando alguien lleve un helado, le sugerimos los conos.</p>
    </>
  )
}

// --- Horarios de atención (pestaña Config) ---
function HoursEditor({ enabled, hours, onToggle, onChange }) {
  const setDay = (d, changes) => onChange({ ...hours, [d]: { ...hours[d], ...changes } })
  // Orden: lunes a domingo
  const days = ['1', '2', '3', '4', '5', '6', '0']

  return (
    <div style={{ marginTop: 20, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
      <div className={styles.toggleRow}>
        <span className={styles.toggleLabel}>🕘 Mostrar horario de atención ("Abierto ahora" / "Cerrado")</span>
        <label className={styles.toggle}><input type="checkbox" checked={enabled} onChange={e => onToggle(e.target.checked)} /><span className={styles.slider} /></label>
      </div>
      {enabled && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {days.map(d => {
            const h = hours[d] || { open: false, from: '09:00', to: '20:00' }
            return (
              <div key={d} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, width: 110, fontSize: 14, color: 'var(--text)' }}>
                  <input type="checkbox" checked={!!h.open} onChange={e => setDay(d, { open: e.target.checked })} />
                  {DAY_NAMES[d]}
                </label>
                {h.open ? (
                  <>
                    <input className={styles.input} type="time" value={h.from} onChange={e => setDay(d, { from: e.target.value })} style={{ padding: '7px 8px' }} />
                    <span style={{ color: 'var(--text2)', fontSize: 13 }}>a</span>
                    <input className={styles.input} type="time" value={h.to} onChange={e => setDay(d, { to: e.target.value })} style={{ padding: '7px 8px' }} />
                  </>
                ) : (
                  <span style={{ color: 'var(--text3)', fontSize: 13 }}>Cerrado</span>
                )}
              </div>
            )
          })}
          <p className={styles.notice} style={{ marginTop: 6 }}>💡 Usa la hora de Argentina. Fuera de horario, los clientes pueden pedir igual, pero ven cuándo les vas a responder.</p>
        </div>
      )}
    </div>
  )
}

// --- Selector de subcategoría: solo aparece si la categoría tiene subcategorías ---
function SubcatSelect({ subcats, value, onChange }) {
  if (!subcats || subcats.length === 0) return null
  return (
    <>
      <label className={styles.label}>Subcategoría</label>
      <select className={styles.input} value={value || ''} onChange={e => onChange(e.target.value)}>
        <option value="">Sin subcategoría (aparece en "Otros")</option>
        {subcats.map(sc => <option key={sc.id} value={sc.id}>{sc.emoji} {sc.name}</option>)}
      </select>
    </>
  )
}

// --- Editor de un grupo de baldes: precio + lista de sabores (agregar/sacar) ---
function BucketGroupEditor({ group, onAddFlavor, onRemoveFlavor, onUpdatePrice }) {
  const [newFlavor, setNewFlavor] = useState('')
  const [priceInput, setPriceInput] = useState(group.price)

  function handleAdd() {
    if (!newFlavor.trim()) return
    onAddFlavor(newFlavor.trim())
    setNewFlavor('')
  }

  function handleSavePrice() {
    const p = parseFloat(priceInput)
    if (!p || p <= 0) return alert('Ingresá un precio válido')
    onUpdatePrice(p)
  }

  return (
    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 12, padding: 14, marginBottom: 16 }}>
      <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 8 }}>🪣 {group.label}</h3>

      <div className={styles.row2} style={{ alignItems: 'flex-end', marginBottom: 12 }}>
        <div>
          <label className={styles.label}>Precio</label>
          <input className={styles.input} type="number" value={priceInput} onChange={e => setPriceInput(e.target.value)} />
        </div>
        <button className={styles.miniBtn} onClick={handleSavePrice}>Guardar precio</button>
      </div>

      <label className={styles.label}>Sabores ({group.flavors.length})</label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
        {group.flavors.map(f => (
          <span
            key={f}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: 20, padding: '5px 10px', fontSize: 12.5,
            }}
          >
            {f}
            <button
              onClick={() => onRemoveFlavor(f)}
              aria-label={`Sacar ${f}`}
              style={{ background: 'none', border: 'none', color: 'var(--accent2)', cursor: 'pointer', fontWeight: 700, fontSize: 13, padding: 0 }}
            >
              ✕
            </button>
          </span>
        ))}
      </div>

      <div className={styles.row2}>
        <input
          className={styles.input}
          placeholder="Nuevo sabor..."
          value={newFlavor}
          onChange={e => setNewFlavor(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleAdd()}
        />
        <button className={styles.miniBtn} onClick={handleAdd}>+ Agregar sabor</button>
      </div>
    </div>
  )
}