// Genera los íconos de la app (para "Agregar a pantalla de inicio")
// Correr con: node scripts/make-app-icons.cjs
const path = require('path')
const sharp = require(path.join(__dirname, '..', 'node_modules', 'sharp'))
const pub = p => path.join(__dirname, '..', 'public', p)

async function icon(size, file, logoRatio) {
  const bg = Buffer.from(`<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0.3" stop-color="#1B2E6B"/><stop offset="1" stop-color="#C8282E"/>
    </linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/></svg>`)
  // El logo ocupa solo el centro: Android recorta los íconos en círculo
  const logo = await sharp(pub('logo.png')).resize({ width: Math.round(size * logoRatio) }).toBuffer()
  await sharp(bg).composite([{ input: logo, gravity: 'center' }]).png().toFile(pub(file))
}

;(async () => {
  await icon(512, 'icons/icon-512.png', 0.72)
  await icon(192, 'icons/icon-192.png', 0.72)
  await icon(180, 'icons/apple-touch-icon.png', 0.8)
  console.log('ok')
})()
