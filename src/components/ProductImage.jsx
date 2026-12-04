import { useState } from 'react'
import { optimizedSrc } from '../utils/image'

// Muestra la foto liviana del producto. Si todavía no existe
// (por ejemplo, una foto nueva a la que no le corriste
// "npm run optimizar-imagenes"), usa la foto original.
// loading="lazy": la foto se descarga recién cuando el cliente
// scrollea cerca de ella, no todas de golpe al abrir la web.
export default function ProductImage({ src, alt, className }) {
  const [failed, setFailed] = useState(false)
  return (
    <img
      src={failed ? src : optimizedSrc(src)}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  )
}
