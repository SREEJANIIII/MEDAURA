import { useEffect, useMemo, useState } from 'react'
import { CartContext } from './cart-context.js'

function readCart() {
  try {
    return JSON.parse(localStorage.getItem('medaura-cart') || '[]')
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
    addItem(product, sellerId) {
      setItems((current) => {
        const existing = current.find((item) => item.productId === product.id && item.sellerId === sellerId)
        if (existing) return current.map((item) => item === existing ? { ...item, quantity: item.quantity + 1 } : item)
        return [...current, { productId: product.id, quantity: 1, price: product.price, sellerId: sellerId || null }]
      })
    },
    updateQuantity(productId, sellerId, quantity) {
      if (quantity < 1) return
      setItems((current) => current.map((item) => item.productId === productId && item.sellerId === sellerId ? { ...item, quantity } : item))
    },
    removeItem(productId, sellerId) {
      setItems((current) => current.filter((item) => !(item.productId === productId && item.sellerId === sellerId)))
    },
    clear() {
      setItems([])
    },
  }), [items])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
