// Arma la imagen de vista previa (1200x630) para WhatsApp/Instagram/Facebook
const path = require('path')
// Correr con: node scripts/make-og-image.cjs  (genera public/og-image.jpg)
const proj = path.join(__dirname, '..')
const sharp = require(path.join(proj, 'node_modules', 'sharp'))
const pub = p => path.join(proj, 'public', p)

;(async () => {
  const W = 1200, H = 630
  const bg = Buffer.from(`
  <svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0.35" stop-color="#1B2E6B"/>
        <stop offset="1" stop-color="#C8282E"/>
      </linearGradient>
      <radialGradient id="glow" cx="0.78" cy="0.55" r="0.45">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.18"/>
        <stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <rect width="100%" height="100%" fill="url(#glow)"/>
    <text x="64" y="415" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="50" fill="#ffffff">Helados, snacks y más</text>
    <text x="64" y="472" font-family="Arial, sans-serif" font-weight="700" font-size="30" fill="#FFD23F">Pedí online y confirmamos por WhatsApp</text>
    <rect x="64" y="510" rx="26" ry="26" width="400" height="52" fill="#ffffff" fill-opacity="0.15"/>
    <text x="90" y="545" font-family="Arial, sans-serif" font-weight="700" font-size="24" fill="#ffffff">Entregas sin cargo en tu zona</text>
  </svg>`)

  const logo = await sharp(pub('logo.png')).resize({ width: 380 }).toBuffer()
  const prod = (file, h) => sharp(pub(file)).resize({ height: h }).toBuffer()
  const [agua, balde, bombon] = await Promise.all([
    prod('aguaaca.png', 330), prod('baldecom.png', 300), prod('bomaca.png', 400),
  ])

  await sharp(bg)
    .composite([
      { input: logo, left: 56, top: 40 },
      { input: agua, left: 770, top: 50 },
      { input: bombon, left: 990, top: 90 },
      { input: balde, left: 840, top: 300 },
    ])
    .jpeg({ quality: 86 })
    .toFile(pub('og-image.jpg'))
  console.log('ok')
})()
