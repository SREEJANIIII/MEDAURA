import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ChevronRight, Minus, PackageCheck, Plus, ShoppingBag, Store, Trash2, Truck } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../hooks/useAuth'
import { useCart } from '../hooks/useCart'

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const dateText = (value) => new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
const readable = (value = '') => value.toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
const errorText = (error, fallback) => error.response?.data?.error?.message || fallback

function Crumb({ children }) { return <nav className="breadcrumbs" aria-label="Breadcrumb"><Link to="/">Home</Link><ChevronRight size={13} /><span>{children}</span></nav> }
function productImage(product) { return product.images?.[0]?.url || '' }
export function LiveProductsPage() {
  const [params, setParams] = useSearchParams()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const search = params.get('search') || ''
  const category = params.get('type') === 'medicine' ? 'MEDICINES' : params.get('type') === 'equipment' ? 'MEDICAL_EQUIPMENT' : undefined
  useEffect(() => {
    let live = true
    setLoading(true); setError('')
    api.get('/products', { params: { search: search || undefined, category, page: 1, limit: 50 } })
      .then(({ data }) => { if (live) setProducts(data.data.products) })
      .catch((requestError) => { if (live) setError(errorText(requestError, 'Products could not be loaded.')) })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [search, category])
  const filtered = useMemo(() => products.filter((product) => !params.get('category') || product.subcategory?.toLowerCase().replaceAll(' ', '-') === params.get('category')), [products, params])
  return <div className="page-wrap container"><Crumb>Products</Crumb><div className="page-heading"><div><span className="eyebrow">LIVE LOCAL CATALOGUE</span><h1>{category === 'MEDICINES' ? 'Medicines' : category === 'MEDICAL_EQUIPMENT' ? 'Medical equipment' : 'Shop health essentials'}</h1><p>Current listings, prices, stock and fulfilment options from approved sellers.</p></div></div><label className="listing-search"><input aria-label="Search products" value={search} onChange={(event) => { const next = new URLSearchParams(params); if (event.target.value) next.set('search', event.target.value); else next.delete('search'); setParams(next, { replace: true }) }} placeholder="Search products" /></label>
    {loading ? <p role="status">Loading catalogue…</p> : error ? <p className="form-error" role="alert">{error}</p> : filtered.length ? <div className="product-grid listing-grid">{filtered.map((product) => <LiveProductCard key={product.id} product={product} />)}</div> : <div className="empty-results"><h2>No listings found</h2><p>Try another search or check back later.</p></div>}
  </div>
}

function LiveProductCard({ product }) {
  const { addItem } = useCart()
  const offers = [...product.offers].sort((a, b) => a.sellingPrice - b.sellingPrice)
  const offer = offers[0]
  return <article className="product-card"><Link to={`/products/${product.id}`} className="product-card-image">{productImage(product) ? <img src={productImage(product)} alt={product.name} loading="lazy" /> : null}<span className="product-category-tag">{readable(product.category)}</span></Link><div className="product-card-content"><span className="product-brand">{product.brand || product.manufacturer}</span><Link to={`/products/${product.id}`} className="product-title">{product.name}</Link>{offer ? <><span className="stock-label"><span />{offer.stockQuantity} available</span><div className="product-card-bottom"><strong>{money(offer.sellingPrice)}</strong><button className="add-icon" aria-label={`Add ${product.name} from ${offer.storeName}`} onClick={() => addItem(product, offer)}><Plus size={18} /></button></div><small><Store size={13} /> {offer.storeName} · {offer.fulfilmentOptions.map(readable).join(' / ')}</small></> : <span className="stock-label stock-out"><span />Currently unavailable</span>}</div></article>
}

export function LiveProductDetailsPage() {
  const { productId } = useParams()
  const { addItem } = useCart()
  const [product, setProduct] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { let live = true; api.get(`/products/${productId}`).then(({ data }) => { if (live) setProduct(data.data.product) }).catch((requestError) => { if (live) setError(errorText(requestError, 'Product details could not be loaded.')) }); return () => { live = false } }, [productId])
  if (error) return <div className="page-wrap container"><Crumb>Product</Crumb><p className="form-error" role="alert">{error}</p><Link to="/products">Back to products</Link></div>
  if (!product) return <div className="page-wrap container" role="status">Loading product…</div>
  return <div className="page-wrap container"><Crumb>{product.name}</Crumb><div className="page-heading"><div><span className="eyebrow">{readable(product.category)}</span><h1>{product.name}</h1><p>{product.description}</p></div></div><section className="order-products-panel"><h2>Seller listings</h2>{product.offers.length ? product.offers.map((offer) => <div className="seller-table-row" key={offer.id}><span><Store size={17} /> <strong>{offer.storeName}</strong></span><span>{offer.stockQuantity} in stock</span><span>{offer.fulfilmentOptions.map(readable).join(' / ')}</span><strong>{money(offer.sellingPrice)}</strong><button className="button button-outline" onClick={() => addItem(product, offer)}>Add to cart</button></div>) : <p>No approved seller has an available listing for this product.</p>}</section></div>
}

export function CartPage() {
  const cart = useCart()
  const groups = useMemo(() => Object.groupBy ? Object.groupBy(cart.items, (item) => item.sellerId) : cart.items.reduce((all, item) => ({ ...all, [item.sellerId]: [...(all[item.sellerId] || []), item] }), {}), [cart.items])
  const [refreshing, setRefreshing] = useState(false)
  const [message, setMessage] = useState('')
  async function refreshListings() {
    setRefreshing(true); setMessage('')
    const result = await Promise.all(cart.items.map(async (item) => {
      try {
        const { data } = await api.get(`/products/${item.productId}`)
        const product = data.data.product
        const offer = product.offers.find((entry) => entry.id === item.inventoryId)
        if (!offer) return { item, unavailable: true }
        cart.updateListing(item.inventoryId, { price: offer.sellingPrice, stockQuantity: offer.stockQuantity, fulfilmentOptions: offer.fulfilmentOptions, sellerName: offer.storeName, productName: product.name, brand: product.brand, image: productImage(product) })
        return { item, unavailable: offer.stockQuantity < item.quantity, offer }
      } catch { return { item, unavailable: true } }
    }))
    const unavailable = result.filter((entry) => entry.unavailable)
    if (unavailable.length) setMessage(`${unavailable.length} listing${unavailable.length > 1 ? 's are' : ' is'} no longer available. Remove ${unavailable.length > 1 ? 'them' : 'it'} to continue.`)
    else if (result.some(({ item, offer }) => offer.sellingPrice !== item.price)) setMessage('Prices have been refreshed. Review the updated cart totals before checkout.')
    setRefreshing(false)
  }
  const unavailable = cart.items.filter((item) => !item.inventoryId || !item.sellerId || !item.stockQuantity || item.quantity > item.stockQuantity)
  return <div className="page-wrap container"><Crumb>Your cart</Crumb><div className="page-heading"><div><span className="eyebrow">YOUR SELECTED LISTINGS</span><h1>Your cart</h1><p>Listings are grouped by seller. Prices shown are current catalogue prices.</p></div></div>
    {message && <p className="form-error" role="alert">{message}</p>}
    {!cart.items.length ? <div className="cart-empty"><ShoppingBag size={28} /><h2>Your cart is empty</h2><Link className="button button-primary" to="/products">Browse live listings</Link></div> : <><div className="cart-layout"><section className="cart-items">{Object.entries(groups).map(([sellerId, items]) => <section className="order-products-panel" key={sellerId}><h2><Store size={16} /> {items[0].sellerName || 'Seller'}</h2>{items.map((item) => <article className="cart-item" key={item.inventoryId}><div className="cart-item-image">{item.image && <img src={item.image} alt="" />}</div><div className="cart-item-info"><strong>{item.productName || 'Product'}</strong><span>{money(item.price)} each · Stock {item.stockQuantity}</span><small>Available: {item.fulfilmentOptions?.map(readable).join(' / ') || 'None'}</small><div className="quantity-control"><button aria-label="Decrease quantity" disabled={item.quantity <= 1} onClick={() => cart.updateQuantity(item.inventoryId, item.quantity - 1)}><Minus size={14} /></button><span>{item.quantity}</span><button aria-label="Increase quantity" disabled={item.quantity >= item.stockQuantity} onClick={() => cart.updateQuantity(item.inventoryId, item.quantity + 1)}><Plus size={14} /></button></div>{item.quantity > item.stockQuantity && <small className="form-error">Quantity exceeds current stock.</small>}</div><div className="cart-item-end"><strong>{money(item.price * item.quantity)}</strong><button className="remove-item" onClick={() => cart.removeItem(item.inventoryId)}><Trash2 size={15} /> Remove</button></div></article>)}</section>)}<Link to="/products" className="continue-shopping"><ArrowLeft size={15} /> Continue shopping</Link></section><aside className="order-summary"><h2>Current estimate</h2><div className="summary-line"><span>{cart.items.length} listings</span><span>{money(cart.subtotal)}</span></div><p>Delivery charges, if any, are confirmed by the seller during fulfilment.</p><button className="button button-outline full-button" onClick={refreshListings} disabled={refreshing}>{refreshing ? 'Checking listings…' : 'Refresh prices and stock'}</button><Link aria-disabled={Boolean(unavailable.length)} className={`button button-primary full-button ${unavailable.length ? 'is-disabled' : ''}`} to={unavailable.length ? '#' : '/checkout'} onClick={(event) => unavailable.length && event.preventDefault()}>Continue to checkout <ArrowRight size={16} /></Link></aside></div></>}
  </div>
}

export function CheckoutPage() {
  const cart = useCart()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [deliveryBySeller, setDeliveryBySeller] = useState({})
  const [paymentBySeller, setPaymentBySeller] = useState({})
  const [address, setAddress] = useState({ name: user?.name || '', phone: user?.phone || '', line: '', city: '', pin: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [preflighting, setPreflighting] = useState(false)
  const submitLock = useRef(false)
  const groups = useMemo(() => cart.items.reduce((all, item) => ({ ...all, [item.sellerId]: [...(all[item.sellerId] || []), item] }), {}), [cart.items])
  const sellers = Object.entries(groups)
  async function submit(event) {
    event.preventDefault()
    if (submitLock.current || submitting) return
    if (!cart.items.length) { setError('Your cart is empty.'); return }
    if (!user) { navigate('/login', { state: { from: { pathname: '/checkout' } } }); return }
    const deliverySellers = sellers.filter(([sellerId, items]) => (deliveryBySeller[sellerId] || (items.every((item) => item.fulfilmentOptions?.includes('delivery')) ? 'DELIVERY' : 'PICKUP')) === 'DELIVERY')
    if (deliverySellers.length && (!address.name.trim() || !address.phone.trim() || !/^[+\d ()-]{8,20}$/.test(address.phone.trim()) || !address.line.trim() || !address.city.trim() || !/^\d{4,12}$/.test(address.pin.trim()))) { setError('Enter a name, valid contact phone, street address, city and valid postal code for delivery.'); return }
    submitLock.current = true; setSubmitting(true); setPreflighting(true); setError('')
    const checks = await Promise.all(cart.items.map(async (item) => {
      try {
        const { data } = await api.get(`/products/${item.productId}`)
        const product = data.data.product
        const offer = product.offers.find((entry) => entry.id === item.inventoryId)
        if (!offer || offer.stockQuantity < item.quantity) return { item, issue: 'availability' }
        if (offer.sellingPrice !== item.price) { cart.updateListing(item.inventoryId, { price: offer.sellingPrice, stockQuantity: offer.stockQuantity }); return { item, issue: 'price' } }
        return { item, offer }
      } catch { return { item, issue: 'availability' } }
    }))
    setPreflighting(false)
    const issues = checks.filter((entry) => entry.issue)
    if (issues.length) {
      setError(issues.some((entry) => entry.issue === 'price') ? 'A listing price changed. The cart has been updated; review the new total and submit again.' : 'A listing is unavailable or has insufficient stock. Update your cart before trying again.')
      submitLock.current = false; setSubmitting(false); return
    }
    const createdOrders = []
    const failures = []
    for (const [sellerId, items] of sellers) {
      const fulfilmentType = deliveryBySeller[sellerId] || (items.every((item) => item.fulfilmentOptions?.includes('delivery')) ? 'DELIVERY' : 'PICKUP')
      const requestedPaymentMethod = paymentBySeller[sellerId]
      const paymentMethod = fulfilmentType === 'DELIVERY' && requestedPaymentMethod === 'PAY_AT_PICKUP' ? 'UPI' : requestedPaymentMethod || (fulfilmentType === 'PICKUP' ? 'PAY_AT_PICKUP' : 'UPI')
      const requestBody = {
        items: items.map((item) => ({ inventoryId: item.inventoryId, quantity: item.quantity })),
        fulfilmentType,
        paymentMethod,
        contactPhone: address.phone || user.phone || '',
        ...(fulfilmentType === 'DELIVERY' ? { deliveryAddress: { ...address } } : {}),
      }
      try {
        const { data } = await api.post('/orders', requestBody)
        const order = data.data.order
        createdOrders.push({ ...order, sellerName: items[0].sellerName, fulfilmentType })
        cart.removeItems(items.map((item) => item.inventoryId))
      } catch (requestError) {
        failures.push({ sellerName: items[0].sellerName, message: errorText(requestError, 'This seller order could not be placed.') })
      }
    }
    if (createdOrders.length) {
      navigate('/order-confirmation', { replace: true, state: { orders: createdOrders, failures } })
    } else {
      setError(failures.map(({ sellerName, message }) => `${sellerName}: ${message}`).join(' '))
      submitLock.current = false; setSubmitting(false)
    }
  }
  if (!cart.items.length) return <div className="page-wrap container"><Crumb>Checkout</Crumb><div className="cart-empty"><ShoppingBag size={28} /><h2>Nothing to check out</h2><Link to="/products" className="button button-primary">Browse listings</Link></div></div>
  if (!user) return <div className="page-wrap container"><Crumb>Checkout</Crumb><h1>Sign in to place your order</h1><p>Your cart will remain saved in this browser.</p><Link to="/login" state={{ from: { pathname: '/checkout' } }} className="button button-primary">Sign in</Link></div>
  return <div className="page-wrap container"><Crumb>Checkout</Crumb><div className="page-heading"><div><span className="eyebrow">SECURE ORDER REQUEST</span><h1>Review and place orders</h1><p>Each seller receives a separate order. Prices and totals are calculated by the server.</p></div></div><form className="checkout-layout" onSubmit={submit} noValidate><section className="checkout-main">
    {sellers.map(([sellerId, items]) => { const canDeliver = items.every((item) => item.fulfilmentOptions?.includes('delivery')); const selected = deliveryBySeller[sellerId] || (canDeliver ? 'DELIVERY' : 'PICKUP'); return <section className="checkout-panel" key={sellerId}><div className="checkout-panel-title"><Store size={18} /><div><h2>{items[0].sellerName || 'Seller'}</h2><p>{items.length} listing{items.length > 1 ? 's' : ''} · subtotal {money(items.reduce((sum, item) => sum + item.price * item.quantity, 0))}</p></div></div><div className="fulfillment-choices"><label className={`fulfillment-choice ${selected === 'DELIVERY' ? 'chosen' : ''}`}><input type="radio" name={`fulfilment-${sellerId}`} checked={selected === 'DELIVERY'} disabled={!canDeliver} onChange={() => setDeliveryBySeller((value) => ({ ...value, [sellerId]: 'DELIVERY' }))} /><Truck size={18} /><span><strong>Delivery</strong><small>{canDeliver ? 'Address shared for delivery orders' : 'Not offered by every listing'}</small></span></label><label className={`fulfillment-choice ${selected === 'PICKUP' ? 'chosen' : ''}`}><input type="radio" name={`fulfilment-${sellerId}`} checked={selected === 'PICKUP'} onChange={() => { setDeliveryBySeller((value) => ({ ...value, [sellerId]: 'PICKUP' })); setPaymentBySeller((value) => ({ ...value, [sellerId]: value[sellerId] || 'PAY_AT_PICKUP' })) }} /><Store size={18} /><span><strong>Pickup</strong><small>Collect from {items[0].sellerName}</small></span></label></div><label className="form-field"><span>Simulated payment method</span><select value={paymentBySeller[sellerId] || (selected === 'PICKUP' ? 'PAY_AT_PICKUP' : 'UPI')} onChange={(event) => setPaymentBySeller((value) => ({ ...value, [sellerId]: event.target.value }))}><option value="UPI">UPI (pending)</option><option value="CARD">Card (pending)</option>{selected === 'PICKUP' && <option value="PAY_AT_PICKUP">Pay at pickup</option>}</select></label></section> })}
    {sellers.some(([sellerId, items]) => (deliveryBySeller[sellerId] || (items.every((item) => item.fulfilmentOptions?.includes('delivery')) ? 'DELIVERY' : 'PICKUP')) === 'DELIVERY') && <section className="checkout-panel"><div className="checkout-panel-title"><Truck size={18} /><div><h2>Delivery contact and address</h2><p>Used for each seller order marked for delivery.</p></div></div><div className="address-grid">{[['name','Full name'],['phone','Contact phone'],['line','Street address'],['city','City'],['pin','Postal code']].map(([key,label]) => <label className={`form-field ${key === 'line' ? 'address-wide' : ''}`} key={key}><span>{label}</span><input value={address[key]} inputMode={key === 'pin' ? 'numeric' : undefined} onChange={(event) => setAddress((value) => ({ ...value, [key]: event.target.value }))} /></label>)}</div></section>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </section><aside className="order-summary checkout-summary"><h2>Checkout summary</h2>{sellers.map(([sellerId, items]) => <div key={sellerId} className="summary-line"><span>{items[0].sellerName}</span><strong>{money(items.reduce((sum, item) => sum + item.price * item.quantity, 0))}</strong></div>)}<div className="summary-total"><strong>Items total</strong><strong>{money(cart.subtotal)}</strong></div><button className="button button-primary full-button" type="submit" disabled={submitting || preflighting}>{preflighting ? 'Checking live prices and stock…' : submitting ? 'Placing seller orders…' : `Place ${sellers.length} order${sellers.length === 1 ? '' : 's'}`}</button><p className="payment-disclaimer">Payment status remains pending. No payment is processed.</p><Link className="summary-back" to="/cart"><ArrowLeft size={14} /> Return to cart</Link></aside></form></div>
}

export function OrderConfirmationPage() {
  const { state } = useLocation()
  const orders = state?.orders || []
  const failures = state?.failures || []
  if (!orders.length) return <div className="page-wrap container"><Crumb>Order confirmation</Crumb><div className="empty-results"><h2>Confirmation unavailable</h2><p>Open an order from your order history to view its current status.</p><Link to="/orders" className="button button-primary">Order history</Link></div></div>
  return <div className="page-wrap container"><Crumb>Order confirmation</Crumb><div className="page-heading"><div><span className="eyebrow">CONFIRMED BY MEDAURA</span><h1>{failures.length ? 'Some seller orders were placed' : 'Your order is confirmed'}</h1><p>{orders.length} confirmed order{orders.length === 1 ? '' : 's'} from the server.</p></div><PackageCheck size={30} /></div>{failures.length > 0 && <div className="form-error" role="alert"><strong>Not all orders were placed.</strong>{failures.map((failure, index) => <p key={`${failure.sellerName}-${index}`}>{failure.sellerName}: {failure.message} Items for this seller remain in your cart.</p>)}</div>}<div className="order-list">{orders.map((order) => <Link to={`/orders/${order.id}`} className="order-list-card" key={order.id}><div className="order-id"><span>ORDER ID</span><strong>{order.id}</strong></div><div className="order-list-seller"><Store size={15} /> {order.sellerName || 'Seller'}</div><span>{readable(order.fulfilmentType)}</span><span className="order-status-pill">{readable(order.orderStatus)}</span><strong className="order-list-total">{money(order.totalAmount)}</strong><ChevronRight size={18} /><small className="confirmation-items">{order.items?.map((item) => `${item.productNameSnapshot} × ${item.quantity}`).join(', ')}</small></Link>)}</div><p><Link to="/orders">View order history</Link></p></div>
}

export function OrdersPage() {
  const [orders, setOrders] = useState([])
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => { let live = true; setLoading(true); api.get('/orders', { params: { page, limit: 10 } }).then(({ data }) => { if (live) { setOrders(data.data.orders); setPagination(data.data.pagination) } }).catch((requestError) => { if (live) setError(errorText(requestError, 'Orders could not be loaded.')) }).finally(() => { if (live) setLoading(false) }); return () => { live = false } }, [page])
  return <div className="page-wrap container"><Crumb>Your orders</Crumb><div className="page-heading"><div><span className="eyebrow">YOUR MEDAURA ACCOUNT</span><h1>Order history</h1><p>Orders confirmed by the Medaura API.</p></div></div>{loading ? <p role="status">Loading your orders…</p> : error ? <div className="empty-results" role="alert"><p>{error}</p><button className="button button-outline" onClick={() => setPage(page)}>Try again</button></div> : orders.length ? <><div className="order-list">{orders.map((order) => <Link to={`/orders/${order.id}`} className="order-list-card" key={order.id}><div className="order-id"><span>ORDER</span><strong>{order.id}</strong></div><div className="order-list-product"><span><strong>{order.items[0]?.productNameSnapshot || 'Order items'}</strong><small>{order.items.length > 1 ? `${order.items.length} items` : `Qty ${order.items[0]?.quantity}`} · {dateText(order.createdAt)}</small></span></div><div className="order-list-seller"><Store size={14} />{order.seller?.storeName || 'Seller'}</div><span className="order-status-pill">{readable(order.orderStatus)}</span><strong className="order-list-total">{money(order.totalAmount)}</strong><ChevronRight size={18} /></Link>)}</div>{pagination?.pages > 1 && <div className="commerce-pagination"><button className="button button-outline" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><span>Page {page} of {pagination.pages}</span><button className="button button-outline" disabled={page >= pagination.pages} onClick={() => setPage((value) => value + 1)}>Next</button></div>}</> : <div className="cart-empty"><PackageCheck size={28} /><h2>No orders yet</h2><p>Orders you place will appear here.</p><Link to="/products" className="button button-primary">Browse listings</Link></div>}</div>
}

export function OrderDetailsPage() {
  const { orderId } = useParams()
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { let live = true; setOrder(null); setError(''); api.get(`/orders/${orderId}`).then(({ data }) => { if (live) setOrder(data.data.order) }).catch((requestError) => { if (live) setError(errorText(requestError, 'Order details could not be loaded.')) }); return () => { live = false } }, [orderId])
  if (error) return <div className="page-wrap container"><Crumb><Link to="/orders">Order history</Link> / Details</Crumb><div className="empty-results" role="alert"><h2>Order unavailable</h2><p>{error}</p><Link to="/orders" className="button button-outline">Back to order history</Link></div></div>
  if (!order) return <div className="page-wrap container" role="status">Loading order…</div>
  const seller = order.seller || {}
  return <div className="page-wrap container"><Crumb><Link to="/orders">Order history</Link> / {order.id}</Crumb><div className="page-heading order-heading"><div><span className="eyebrow">ORDER DETAILS</span><h1>Order {order.id}</h1><p>Placed {dateText(order.createdAt)}</p></div><span className="order-status-pill">{readable(order.orderStatus)}</span></div><div className="order-detail-layout"><section className="order-products-panel"><h2>Items · {seller.storeName || 'Seller'}</h2>{order.items.map((item, index) => <div className="order-product-row" key={`${item.inventory}-${index}`}><span><strong>{item.productNameSnapshot}</strong><small>Qty {item.quantity} · Unit price {money(item.unitPriceSnapshot)}</small></span><strong>{money(item.subtotal)}</strong></div>)}</section><aside className="order-summary order-info-card"><h2>Order information</h2><div className="order-info-block"><span>SELLER</span><strong>{seller.storeName || 'Seller'}</strong>{seller.address && <small>{[seller.address.line1, seller.address.line2, seller.address.city, seller.address.state, seller.address.postalCode].filter(Boolean).join(', ')}</small>}</div><div className="order-info-block"><span>FULFILMENT</span><strong>{readable(order.fulfilmentType)}</strong>{order.contactPhone && <small>Contact: {order.contactPhone}</small>}{order.deliveryAddress && <small>{[order.deliveryAddress.name, order.deliveryAddress.line, order.deliveryAddress.city, order.deliveryAddress.pin].filter(Boolean).join(', ')}</small>}</div><div className="order-info-block"><span>PAYMENT</span><strong>{readable(order.paymentMethod)}</strong><small>Status: {readable(order.paymentStatus)} · no payment was processed here.</small></div><div className="summary-total"><strong>Total</strong><strong>{money(order.totalAmount)}</strong></div><Link to="/orders" className="button button-outline full-button">Order history</Link></aside></div></div>
}
