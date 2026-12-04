// Crea versiones livianas (WebP) de las fotos de /public dentro de /public/opt.
// Los originales NO se tocan: la web intenta primero la versión liviana
// y, si no existe, usa la original (ver src/utils/image.js).
//
// Correr con: npm run optimizar-imagenes
// Conviene correrlo cada vez que agregás fotos nuevas a /public.

import sharp from 'sharp'
import { readdir, stat, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))
const publicDir = path.join(root, '..', 'public')
const outDir = path.join(publicDir, 'opt')
const MAX_SIZE = 600 // px: suficiente para que se vea nítido en celulares
const VALID = new Set(['.png', '.jpg', '.jpeg', '.svg'])

await mkdir(outDir, { recursive: true })

const files = (await readdir(publicDir)).filter(f => VALID.has(path.extname(f).toLowerCase()))
const seen = new Map()
let before = 0, after = 0, done = 0, skipped = 0

for (const file of files) {
  const name = path.parse(file).name
  if (seen.has(name)) {
    console.warn(`⚠️  "${file}" y "${seen.get(name)}" tienen el mismo nombre: se salta "${file}"`)
    continue
  }
  seen.set(name, file)

  const input = path.join(publicDir, file)
  const output = path.join(outDir, `${name}.webp`)
  const inStat = await stat(input)
  before += inStat.size

  const outStat = await stat(output).catch(() => null)
  if (outStat && outStat.mtimeMs > inStat.mtimeMs) {
    after += outStat.size
    skipped++
    continue
  }

  try {
    await sharp(input, { limitInputPixels: false })
      .resize(MAX_SIZE, MAX_SIZE, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 78 })
      .toFile(output)
    after += (await stat(output)).size
    done++
  } catch (e) {
    console.warn(`⚠️  No se pudo convertir "${file}": ${e.message}`)
  }
}

const mb = n => (n / 1024 / 1024).toFixed(1) + ' MB'
console.log(`✅ ${done} convertidas, ${skipped} ya estaban al día`)
console.log(`   Antes: ${mb(before)}  →  Ahora: ${mb(after)}`)
