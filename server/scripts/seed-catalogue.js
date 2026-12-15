import 'dotenv/config'
import { connectDB, disconnectDB } from '../src/config/db.js'
import { Product } from '../src/models/Product.js'

const catalogue = [
  { name: 'DemoCare Paracetamol 650 mg', slug: 'democare-paracetamol-650mg', sku: 'DEMO-MED-PARA-650', category: 'MEDICINES', subcategory: 'Pain relief', brand: 'DemoCare', manufacturer: 'DemoCare Labs', description: 'Fictional demo catalogue medicine for development environments.', prescriptionRequired: false },
  { name: 'DemoCare Oral Rehydration Salts', slug: 'democare-oral-rehydration-salts', sku: 'DEMO-MED-ORS-001', category: 'MEDICINES', subcategory: 'Hydration', brand: 'DemoCare', manufacturer: 'DemoCare Labs', description: 'Fictional demo catalogue medicine for development environments.', prescriptionRequired: false },
  { name: 'Medaura Flex Digital Thermometer', slug: 'medaura-flex-digital-thermometer', sku: 'DEMO-EQP-THERMO-001', category: 'MEDICAL_EQUIPMENT', subcategory: 'Monitoring', brand: 'Medaura Demo', manufacturer: 'Medaura Demo Works', description: 'Fictional demo catalogue medical equipment.', prescriptionRequired: false },
  { name: 'Medaura Compact Pulse Oximeter', slug: 'medaura-compact-pulse-oximeter', sku: 'DEMO-EQP-OXIMETER-001', category: 'MEDICAL_EQUIPMENT', subcategory: 'Monitoring', brand: 'Medaura Demo', manufacturer: 'Medaura Demo Works', description: 'Fictional demo catalogue medical equipment.', prescriptionRequired: false },
]

async function seedCatalogue() {
  await connectDB()
  let created = 0
  for (const item of catalogue) {
    const existing = await Product.exists({ slug: item.slug })
    if (!existing) { await Product.create(item); created += 1 }
  }
  console.info(`Catalogue seed complete. ${created} demo product(s) added; existing entries were unchanged.`)
}

seedCatalogue().catch((error) => { console.error(`Catalogue seed failed: ${error.message}`); process.exitCode = 1 }).finally(disconnectDB)
