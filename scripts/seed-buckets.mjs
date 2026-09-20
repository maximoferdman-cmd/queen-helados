// Ejecutar UNA SOLA VEZ para subir los grupos de sabores de los Baldes 10L
// (con los sabores actuales) a Firestore, para que de ahí en más sean
// editables desde el Panel Admin.
//
// ANTES: en Firestore → Reglas, poné temporalmente:
//   allow read, write: if true;
// DESPUÉS: volvé a poner las reglas seguras (ver abajo, hay que sumar
// una regla nueva para la colección "bucketGroups").
//
// Correr con: node scripts/seed-buckets.mjs

import { initializeApp } from 'firebase/app'
import { getFirestore, doc, setDoc } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: "AIzaSyDz6hOy0Jx3vxYFRnUzdw8NtrgxM2nefCg",
  authDomain: "queen-helados.firebaseapp.com",
  projectId: "queen-helados",
  storageBucket: "queen-helados.firebasestorage.app",
  messagingSenderId: "434273830049",
  appId: "1:434273830049:web:dec287a6212116b42d1ce0",
}

const app = initializeApp(firebaseConfig)
const db = getFirestore(app)

const bucketGroups = [
  {
    id: 'comunes', order: 0, label: 'Comunes', price: 27500,
    flavors: ['Americana', 'Ananá', 'Crema del Cielo', 'Limón', 'Durazno', 'Vainilla'],
  },
  {
    id: 'especiales', order: 1, label: 'Especiales', price: 31500,
    flavors: [
      'Arco Iris', 'Banana Split', 'Cereza', 'Chocolate',
      'Choco Blanco', 'Choco Granizado', 'Dulce de Leche',
      'Dulce Granizado', 'Dulce Relleno', 'Frutilla a la Crema',
      'Frutilla Granizada', 'Granizado', 'Mantecol', 'Frutilla Reina',
      'Menta Granizada', 'Flan', 'Bananita Dolca', 'Maracuyá',
      'Frutos del Bosque', 'Naranja c/Frutilla',
    ],
  },
  {
    id: 'extras', order: 2, label: 'Extras', price: 36000,
    flavors: [
      'Almendrado', 'Choco Bariloche', 'Choco c/Almendras',
      'Choco Nevado', 'Choco Split', 'Kinotos al Whisky',
      'Sambayón', 'Sambayón c/Cerezas', 'Crema Rusa',
      'Crema Oreo', 'Tramontana',
    ],
  },
  {
    id: 'super-extras', order: 3, label: 'Super Extras', price: 40000,
    flavors: ['Cabsha', 'Marroc', 'Mascarpone', 'Kinder', 'Dulce Bombón', 'Super Dulce'],
  },
]

async function seed() {
  for (const g of bucketGroups) {
    const { id, ...rest } = g
    await setDoc(doc(db, 'bucketGroups', id), rest)
    console.log(`✓ ${id} subido (${rest.flavors.length} sabores)`)
  }
  console.log('✅ Listo!')
  process.exit(0)
}

seed().catch(err => { console.error('❌ Error:', err); process.exit(1) })
