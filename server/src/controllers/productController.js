import { Inventory } from '../models/Inventory.js'
import { Product } from '../models/Product.js'
import { Seller } from '../models/Seller.js'

function productView(product, offers = [], sellersById = new Map()) {
  const specifications = product.specifications instanceof Map ? Object.fromEntries(product.specifications) : (product.specifications || {})
  return { id: product._id.toString(), name: product.name, slug: product.slug, sku: product.sku, description: product.description, category: product.category, subcategory: product.subcategory, brand: product.brand, manufacturer: product.manufacturer, images: product.images, specifications, prescriptionRequired: product.prescriptionRequired, offers: offers.map((offer) => { const seller = sellersById.get(offer.seller.toString()); return { id: offer._id.toString(), sellerId: offer.seller.toString(), storeName: seller?.storeName || 'Local seller', storeAddress: seller?.address, sellingPrice: offer.sellingPrice, stockQuantity: offer.stockQuantity, fulfilmentOptions: offer.fulfilmentOptions } }) }
}
const publicOfferFilter = (product) => ({ product, availability: 'AVAILABLE', stockQuantity: { $gt: 0 } })

export async function listProducts(req, res) {
  const { search, category, page, limit } = req.validatedQuery
  const filter = { active: true }
  if (category) filter.category = category
  if (search) filter.$or = [{ name: { $regex: search, $options: 'i' } }, { brand: { $regex: search, $options: 'i' } }]
  const [products, total, approvedSellers] = await Promise.all([Product.find(filter).sort({ name: 1 }).skip((page - 1) * limit).limit(limit).lean(), Product.countDocuments(filter), Seller.find({ verificationStatus: 'APPROVED' }).select('_id').lean()])
  const ids = products.map((product) => product._id)
  const offers = await Inventory.find({ ...publicOfferFilter(ids), product: { $in: ids }, seller: { $in: approvedSellers.map((seller) => seller._id) } }).select('product seller sellingPrice stockQuantity fulfilmentOptions').lean()
  const sellerIds = [...new Set(offers.map((offer) => offer.seller.toString()))]
  const sellers = await Seller.find({ _id: { $in: sellerIds }, verificationStatus: 'APPROVED' }).select('storeName address').lean()
  const sellersById = new Map(sellers.map((seller) => [seller._id.toString(), seller]))
  const byProduct = new Map()
  for (const offer of offers) byProduct.set(offer.product.toString(), [...(byProduct.get(offer.product.toString()) || []), offer])
  res.json({ success: true, data: { products: products.map((product) => productView(product, byProduct.get(product._id.toString()) || [], sellersById)), pagination: { page, limit, total, pages: Math.ceil(total / limit) } } })
}

export async function getProduct(req, res) {
  const product = await Product.findOne({ _id: req.validatedParams.productId, active: true }).lean()
  if (!product) return res.status(404).json({ success: false, error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found.' } })
  const approvedSellers = await Seller.find({ verificationStatus: 'APPROVED' }).select('_id').lean()
  const offers = await Inventory.find({ ...publicOfferFilter(product._id), seller: { $in: approvedSellers.map((seller) => seller._id) } }).select('product seller sellingPrice stockQuantity fulfilmentOptions').lean()
  const sellers = await Seller.find({ _id: { $in: offers.map((offer) => offer.seller) }, verificationStatus: 'APPROVED' }).select('storeName address').lean()
  const sellersById = new Map(sellers.map((seller) => [seller._id.toString(), seller]))
  res.json({ success: true, data: { product: productView(product, offers, sellersById) } })
}
