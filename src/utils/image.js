// Devuelve la ruta de la versión liviana (WebP) de una foto de /public.
// Ej: "/aguaaca.png" → "/opt/aguaaca.webp"
// Las versiones livianas se generan con: npm run optimizar-imagenes
// Si la foto es externa (http...) se devuelve tal cual.
export function optimizedSrc(src) {
  if (!src || !src.startsWith('/') || src.startsWith('/opt/')) return src
  const name = src.slice(1).replace(/\.[^.]+$/, '')
  return `/opt/${name}.webp`
}
