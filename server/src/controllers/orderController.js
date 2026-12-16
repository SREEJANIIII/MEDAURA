import { Inventory } from '../models/Inventory.js'
import { Order } from '../models/Order.js'
import { Product } from '../models/Product.js'
import { Seller } from '../models/Seller.js'

const productFields = 'name slug sku category brand active'
const sellerFields = 'storeName address fulfilmentOptions'
const transitions = {
  PLACED: new Set(['ACCEPTED', 'REJECTED', 'CANCELLED']),
  ACCEPTED: new Set(['PROCESSING', 'CANCELLED']),
  PROCESSING: new Set(['READY_FOR_PICKUP', 'DISPATCHED', 'CANCELLED']),
  READY_FOR_PICKUP: new Set(['DELIVERED', 'CANCELLED']),
  DISPATCHED: new Set(['DELIVERED']),
  REJECTED: new Set(), DELIVERED: new Set(), CANCELLED: new Set(),
}

function fail(status, code, message) { const error = new Error(message); error.status = status; error.code = code; return error }
function orderView(order) {
  const value = order.toObject ? order.toObject() : order
  return { id: value._id.toString(), seller: value.seller, items: value.items, fulfilmentType: value.fulfilmentType, deliveryAddress: value.deliveryAddress, contactPhone: value.contactPhone, paymentMethod: value.paymentMethod, paymentStatus: value.paymentStatus, orderStatus: value.orderStatus, totalAmount: value.totalAmount, createdAt: value.createdAt, updatedAt: value.updatedAt }
}
function safeOrder(order) { return orderView(order) }
async function sellerForUser(req, res) {
  const seller = await Seller.findOne({ userId: req.user._id, verificationStatus: 'APPROVED' })
  if (!seller) { res.status(403).json({ success: false, error: { code: 'SELLER_NOT_APPROVED', message: 'Only approved sellers may manage orders.' } }); return null }
  return seller
}
function listQuery(req) { return { page: req.validatedQuery.page, limit: req.validatedQuery.limit, skip: (req.validatedQuery.page - 1) * req.validatedQuery.limit } }

async function restoreStock(order) {
  const failedItems = []
  for (const item of order.items) {
    const result = await Inventory.updateOne(
      { _id: item.inventory, seller: order.seller, stockRestoredOrders: { $ne: order._id } },
      { $inc: { stockQuantity: item.quantity }, $addToSet: { stockRestoredOrders: order._id } },
      { runValidators: true },
    )
    if (result.modifiedCount === 1) continue

    const existing = await Inventory.findById(item.inventory).select('+stockRestoredOrders seller').lean()
    const alreadyRestored = existing?.seller?.toString() === order.seller.toString()
      && existing.stockRestoredOrders?.some((id) => id.toString() === order._id.toString())
    if (!alreadyRestored) failedItems.push(item.inventory.toString())
  }

  if (failedItems.length > 0) {
    const error = fail(503, 'STOCK_RESTORATION_FAILED', 'Stock restoration is incomplete and must be retried.')
    error.failedItems = failedItems
    throw error
  }

  const completed = await Order.updateOne({ _id: order._id, stockRestored: false }, { $set: { stockRestored: true } })
  if (completed.matchedCount !== 1 && !(await Order.exists({ _id: order._id, stockRestored: true }))) {
    throw fail(503, 'STOCK_RESTORATION_FAILED', 'Stock was restored but the restoration record could not be finalized.')
  }
  return true
}

async function compensateStock(reservations) {
  const failures = []
  for (const { id, quantity } of reservations) {
    try {
      const result = await Inventory.updateOne({ _id: id, stockQuantity: { $gte: 0 } }, { $inc: { stockQuantity: quantity } }, { runValidators: true })
      if (result.modifiedCount !== 1) failures.push(id.toString())
    } catch {
      failures.push(id.toString())
    }
  }
  if (failures.length > 0) {
    const error = fail(503, 'STOCK_COMPENSATION_FAILED', 'Order creation failed and stock compensation requires recovery.')
    error.failedItems = failures
    throw error
  }
}

export async function createOrder(req, res) {
  const { items, fulfilmentType, deliveryAddress, contactPhone, paymentMethod } = req.validatedBody
  if (fulfilmentType === 'DELIVERY' && !deliveryAddress?.line) throw fail(400, 'DELIVERY_ADDRESS_REQUIRED', 'A delivery address is required for delivery orders.')
  const inventoryIds = items.map((item) => item.inventoryId)
  const inventories = await Inventory.find({ _id: { $in: inventoryIds } }).populate({ path: 'product', select: productFields }).lean()
  if (inventories.length !== new Set(inventoryIds).size) throw fail(404, 'INVENTORY_NOT_FOUND', 'One or more inventory listings were not found.')
  const byId = new Map(inventories.map((item) => [item._id.toString(), item]))
  const sellerIds = new Set(inventories.map((item) => item.seller.toString()))
  if (sellerIds.size !== 1) throw fail(400, 'MULTI_SELLER_CART', 'All items in an order must belong to the same seller.')
  const seller = await Seller.findOne({ _id: inventories[0].seller, verificationStatus: 'APPROVED' }).lean()
  if (!seller) throw fail(403, 'SELLER_NOT_APPROVED', 'Orders can only be placed with approved sellers.')
  const checked = []
  for (const item of items) {
    const listing = byId.get(item.inventoryId)
    if (!listing.product?.active || listing.availability !== 'AVAILABLE' || listing.stockQuantity < item.quantity) throw fail(409, 'INSUFFICIENT_STOCK', 'One or more listings are unavailable or do not have sufficient stock.')
    if (!listing.fulfilmentOptions.includes(fulfilmentType === 'DELIVERY' ? 'delivery' : 'pickup')) throw fail(409, 'FULFILMENT_UNAVAILABLE', 'The selected fulfilment method is not available for one or more listings.')
    checked.push({ listing, quantity: item.quantity })
  }
  const reservations = []
  try {
    for (const { listing: initialListing, quantity } of checked) {
      const currentSeller = await Seller.findOne({ _id: seller._id, verificationStatus: 'APPROVED' }).lean()
      if (!currentSeller) throw fail(409, 'SELLER_NOT_APPROVED', 'Seller approval changed while placing the order.')
      const product = await Product.findOne({ _id: initialListing.product._id, active: true }).select(productFields).lean()
      if (!product) throw fail(409, 'PRODUCT_UNAVAILABLE', 'A product became unavailable while placing the order.')
      const fulfilmentOption = fulfilmentType === 'DELIVERY' ? 'delivery' : 'pickup'
      const listing = await Inventory.findOne({ _id: initialListing._id, seller: seller._id, availability: 'AVAILABLE', fulfilmentOptions: fulfilmentOption, sellingPrice: initialListing.sellingPrice, stockQuantity: { $gte: quantity } }).lean()
      if (!listing || !listing.fulfilmentOptions.includes(fulfilmentType === 'DELIVERY' ? 'delivery' : 'pickup')) throw fail(409, 'FULFILMENT_UNAVAILABLE', 'A listing became unavailable while placing the order.')
      const reserved = await Inventory.findOneAndUpdate({ _id: listing._id, seller: seller._id, availability: 'AVAILABLE', fulfilmentOptions: fulfilmentOption, sellingPrice: listing.sellingPrice, stockQuantity: { $gte: quantity } }, { $inc: { stockQuantity: -quantity } }, { returnDocument: 'after', runValidators: true }).lean()
      if (!reserved) throw fail(409, 'INSUFFICIENT_STOCK', 'Stock changed while placing the order. Please try again.')
      reservations.push({ id: reserved._id, quantity })
      initialListing.product = product
      initialListing.sellingPrice = listing.sellingPrice
    }
    const finalSeller = await Seller.findOne({ _id: seller._id, verificationStatus: 'APPROVED' }).lean()
    if (!finalSeller) throw fail(409, 'SELLER_NOT_APPROVED', 'Seller approval changed while placing the order.')
    const finalListings = await Inventory.find({ _id: { $in: checked.map(({ listing }) => listing._id) }, seller: seller._id, availability: 'AVAILABLE', fulfilmentOptions: fulfilmentType === 'DELIVERY' ? 'delivery' : 'pickup' }).select('_id').lean()
    if (finalListings.length !== checked.length) throw fail(409, 'FULFILMENT_UNAVAILABLE', 'A listing became unavailable while placing the order.')
    const finalProducts = await Product.find({ _id: { $in: checked.map(({ listing }) => listing.product._id) }, active: true }).select(productFields).lean()
    if (finalProducts.length !== new Set(checked.map(({ listing }) => listing.product._id.toString())).size) throw fail(409, 'PRODUCT_UNAVAILABLE', 'A product became unavailable while placing the order.')
    const orderItems = checked.map(({ listing, quantity }) => ({ product: listing.product._id, inventory: listing._id, productNameSnapshot: listing.product.name, quantity, unitPriceSnapshot: listing.sellingPrice, subtotal: Number((listing.sellingPrice * quantity).toFixed(2)) }))
    const totalAmount = Number(orderItems.reduce((sum, item) => sum + item.subtotal, 0).toFixed(2))
    const order = await Order.create({ customer: req.user._id, seller: seller._id, items: orderItems, fulfilmentType, deliveryAddress: fulfilmentType === 'DELIVERY' ? deliveryAddress : undefined, contactPhone, paymentMethod, paymentStatus: 'PENDING', totalAmount })
    res.status(201).json({ success: true, data: { order: safeOrder(order), stockSafety: 'Atomic conditional stock decrements were used; MongoDB transactions are not required by this endpoint.' } })
  } catch (error) {
    if (reservations.length > 0) {
      await compensateStock(reservations)
    }
    throw error
  }
}

async function populateOrders(query, page, limit, res) {
  const [orders, total] = await Promise.all([Order.find(query).populate('seller', sellerFields).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), Order.countDocuments(query)])
  res.json({ success: true, data: { orders: orders.map(safeOrder), pagination: { page, limit, total, pages: Math.ceil(total / limit) } } })
}
export async function listCustomerOrders(req, res) { const { page, limit } = listQuery(req); return populateOrders({ customer: req.user._id }, page, limit, res) }
export async function getCustomerOrder(req, res) { const order = await Order.findOne({ _id: req.validatedParams.orderId, customer: req.user._id }).populate('seller', sellerFields).lean(); if (!order) throw fail(404, 'ORDER_NOT_FOUND', 'Order not found.'); res.json({ success: true, data: { order: safeOrder(order) } }) }
export async function listSellerOrders(req, res) { const seller = await sellerForUser(req, res); if (!seller) return; const { page, limit } = listQuery(req); return populateOrders({ seller: seller._id }, page, limit, res) }
export async function getSellerOrder(req, res) { const seller = await sellerForUser(req, res); if (!seller) return; const order = await Order.findOne({ _id: req.validatedParams.orderId, seller: seller._id }).populate('seller', sellerFields).lean(); if (!order) throw fail(404, 'ORDER_NOT_FOUND', 'Order not found.'); res.json({ success: true, data: { order: safeOrder(order) } }) }

export async function updateSellerOrderStatus(req, res) {
  const seller = await sellerForUser(req, res); if (!seller) return
  const { status } = req.validatedBody
  const existing = await Order.findOne({ _id: req.validatedParams.orderId, seller: seller._id })
  if (!existing) throw fail(404, 'ORDER_NOT_FOUND', 'Order not found.')
  const isRestorationStatus = status === 'CANCELLED' || status === 'REJECTED'
  const isRetry = isRestorationStatus && existing.orderStatus === status && !existing.stockRestored
  if (!isRetry && !transitions[existing.orderStatus]?.has(status)) throw fail(409, 'INVALID_ORDER_TRANSITION', `Cannot change an order from ${existing.orderStatus} to ${status}.`)
  if (status === 'READY_FOR_PICKUP' && existing.fulfilmentType !== 'PICKUP') throw fail(409, 'INVALID_ORDER_TRANSITION', 'Only pickup orders can become ready for pickup.')
  if (status === 'DISPATCHED' && existing.fulfilmentType !== 'DELIVERY') throw fail(409, 'INVALID_ORDER_TRANSITION', 'Only delivery orders can be dispatched.')

  const allowedPrevious = Object.entries(transitions).filter(([, next]) => next.has(status)).map(([current]) => current)
  const order = isRetry
    ? existing
    : await Order.findOneAndUpdate(
      { _id: existing._id, seller: seller._id, orderStatus: { $in: allowedPrevious }, ...(isRestorationStatus ? { stockRestored: false } : {}) },
      { $set: { orderStatus: status, ...(isRestorationStatus ? { stockRestored: false } : {}) } },
      { returnDocument: 'after', runValidators: true },
    )
  if (!order) throw fail(409, 'ORDER_STATE_CHANGED', 'The order changed before this status update could be applied. Please refresh and try again.')
  if (isRestorationStatus && !order.stockRestored) await restoreStock(order)
  await order.populate('seller', sellerFields)
  res.json({ success: true, data: { order: safeOrder(order) } })
}
