import { useEffect, useMemo, useState } from 'react'
import { CartContext } from './cart-context.js'

function readCart() {
  try {
    const saved = JSON.parse(localStorage.getItem('medaura-cart') || '[]')
    return Array.isArray(saved) ? saved.filter((item) => item?.inventoryId && item?.productId && item?.sellerId && Number.isInteger(item.quantity) && item.quantity > 0) : []
  } catch {
    return []
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart)

  useEffect(() => {
    localStorage.setItem('medaura-cart', JSON.stringify(items))
  }, [items])

  const value = useMemo(() => ({
    items,
    count: items.reduce((total, item) => total + item.quantity, 0),
    subtotal: items.reduce((total, item) => total + item.price * item.quantity, 0),
    addItem(product, offer) {
      if (!offer?.id || !offer.sellerId) return
      setItems((current) => {
        const existing = current.find((item) => item.inventoryId === offer.id)
        if (existing) return current.map((item) => item === existing ? { ...item, quantity: Math.min(item.quantity + 1, offer.stockQuantity) } : item)
        return [...current, { productId: product.id, inventoryId: offer.id, sellerId: offer.sellerId, sellerName: offer.storeName, productName: product.name, brand: product.brand, image: product.images?.[0]?.url || '', price: offer.sellingPrice, stockQuantity: offer.stockQuantity, fulfilmentOptions: offer.fulfilmentOptions, quantity: 1 }]
      })
    },
    updateQuantity(inventoryId, quantity) {
      if (quantity < 1) return
      setItems((current) => current.map((item) => item.inventoryId === inventoryId ? { ...item, quantity: Math.min(quantity, item.stockQuantity || quantity) } : item))
    },
    removeItem(inventoryId) {
      setItems((current) => current.filter((item) => item.inventoryId !== inventoryId))
    },
    updateListing(inventoryId, listing) {
      setItems((current) => current.map((item) => item.inventoryId === inventoryId ? { ...item, ...listing } : item))
    },
    removeItems(inventoryIds) {
      const removed = new Set(inventoryIds)
      setItems((current) => current.filter((item) => !removed.has(item.inventoryId)))
    },
    clear() {
      setItems([])
    },
  }), [items])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
