import { useEffect, useState } from 'react'
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import {
  ArrowLeft, ArrowRight, BadgeCheck, Check, ChevronDown, ChevronRight, Clock3,
  HeartPulse, MapPin, Menu, Navigation, PackageCheck, Search, ShieldCheck,
  ShoppingCart, Stethoscope, Store, Truck, X, Cross, Activity, Pill,
  UserRound, CircleHelp, Phone, FileText, Shield, Info, LocateFixed,
} from 'lucide-react'
import { products } from './data/mockProducts'
import { getSellerPrice, sellers } from './data/mockSellers'
import { SellerApplicationForm } from './components/SellerApplicationForm'
import { LiveProductsPage, LiveProductDetailsPage, CartPage as LiveCartPage, CheckoutPage as LiveCheckoutPage, OrderConfirmationPage, OrdersPage as LiveOrdersPage, OrderDetailsPage as LiveOrderDetailsPage } from './components/CustomerCommerce'
import { CartProvider } from './context/CartContext'
import { AuthProvider } from './context/AuthContext'
import { useCart } from './hooks/useCart'
import { useAuth } from './hooks/useAuth'
import { api } from './services/api'
import { SellerDashboard } from './components/SellerDashboard'
import { SellerOrders } from './components/SellerOrders'
import { AdminDashboard } from './components/AdminDashboard'

const money = (value) => `₹${Number(value).toLocaleString('en-IN')}`
const productById = (id) => products.find((product) => product.id === id)
const sellerById = (id) => sellers.find((seller) => seller.id === id)

function useLocalState(key, fallback) {
  const [value, setValue] = useState(() => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback } catch { return fallback }
  })
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value))
  }, [key, value])
  return [value, setValue]
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

function Header({ locationName, onLocation }) {
  const { count } = useCart()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const navClass = (query) => ({ isActive }) => {
    const active = query ? location.pathname === '/products' && new URLSearchParams(location.search).get('type') === query : isActive
    return active ? 'active' : ''
  }
  return (
    <header className="site-header">
      <div className="topline">
        <div className="container topline-inner">
          <span><ShieldCheck size={14} /> Healthcare essentials, from trusted neighbourhood sellers</span>
          <button className="top-location" onClick={onLocation}><MapPin size={14} /> {locationName} <ChevronDown size={13} /></button>
        </div>
      </div>
      <div className="container header-main">
        <Link to="/" className="brand" aria-label="Medaura home"><span className="brand-mark"><Cross size={20} strokeWidth={3} /></span><span>medaura<span className="brand-dot">.</span></span></Link>
        <nav className={`main-nav ${open ? 'nav-open' : ''}`} aria-label="Main navigation">
          <NavLink to="/" end onClick={() => setOpen(false)}>Home</NavLink>
          <NavLink to="/products?type=medicine" className={navClass('medicine')} onClick={() => setOpen(false)}>Medicines</NavLink>
          <NavLink to="/products?type=equipment" className={navClass('equipment')} onClick={() => setOpen(false)}>Medical equipment</NavLink>
          <NavLink to="/nearby-stores" onClick={() => setOpen(false)}>Nearby stores</NavLink>
          <NavLink to={user ? '/account' : '/login'} onClick={() => setOpen(false)}>{user ? 'My account' : 'Sign in'}</NavLink>
        </nav>
        <div className="header-actions">
          <button className="icon-button search-shortcut" aria-label="Search products" onClick={() => navigate('/products?focus=1')}><Search size={19} /></button>
          <button className="icon-button profile-button" aria-label={user ? 'Your account' : 'Sign in'} onClick={() => navigate(user ? '/account' : '/login')}><UserRound size={19} /></button>
          <Link className="cart-link" to="/cart" aria-label={`Cart with ${count} items`}><ShoppingCart size={20} /><span className="cart-label">Cart</span>{count > 0 && <span className="cart-count">{count}</span>}</Link>
          <button className="mobile-menu icon-button" aria-label={open ? 'Close navigation' : 'Open navigation'} onClick={() => setOpen((value) => !value)}>{open ? <X size={21} /> : <Menu size={21} />}</button>
        </div>
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-main">
        <div className="footer-about"><Link to="/" className="brand footer-brand"><span className="brand-mark"><Cross size={18} strokeWidth={3} /></span><span>medaura<span className="brand-dot">.</span></span></Link><p>Better access to everyday healthcare, from the people and pharmacies around you.</p><span className="demo-note"><BadgeCheck size={14} /> A neighbourhood healthcare demo</span></div>
        <div className="footer-column"><strong>Explore</strong><Link to="/">Home</Link><Link to="/products?type=medicine">Medicines</Link><Link to="/products?type=equipment">Medical equipment</Link><Link to="/nearby-stores">Nearby stores</Link></div>
        <div className="footer-column"><strong>About Medaura</strong><Link to="/about">Our approach</Link><Link to="/contact">Contact</Link><Link to="/help">Help centre</Link><Link to="/orders">Your orders</Link></div>
        <div className="footer-column"><strong>Information</strong><Link to="/privacy">Privacy policy</Link><Link to="/terms">Terms & conditions</Link><Link to="/login">Customer account</Link></div>
      </div>
      <div className="footer-bottom"><div className="container footer-bottom-inner"><span>© 2026 Medaura. Built for better neighbourhood care.</span><span>Live order requests · Payments remain pending</span></div></div>
    </footer>
  )
}

function LocationDialog({ open, onClose, value, setValue, onSelect }) {
  if (!open) return null
  const areas = ['Indiranagar, Bengaluru', 'Koramangala, Bengaluru', 'Jayanagar, Bengaluru', 'Whitefield, Bengaluru']
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="location-modal" role="dialog" aria-modal="true" aria-labelledby="location-title">
      <button className="modal-close icon-button" aria-label="Close location selector" onClick={onClose}><X size={19} /></button>
      <span className="eyebrow">YOUR NEIGHBOURHOOD</span><h2 id="location-title">Where should we look?</h2><p>See nearby availability and delivery options around you.</p>
      <label className="field-label" htmlFor="location-input">City, area or PIN code</label>
      <div className="location-input"><MapPin size={18} /><input id="location-input" value={value} onChange={(event) => setValue(event.target.value)} placeholder="e.g. Indiranagar, Bengaluru" autoFocus /></div>
      <button className="detect-location" onClick={() => setValue('Indiranagar, Bengaluru')}><LocateFixed size={16} /> Use my current area</button>
      <span className="suggest-label">POPULAR IN BENGALURU</span>
      <div className="area-options">{areas.map((area) => <button key={area} onClick={() => setValue(area)} className={value === area ? 'selected-area' : ''}><MapPin size={15} />{area}{value === area && <Check size={15} />}</button>)}</div>
      <button className="button button-primary full-button" onClick={() => { if (value.trim()) onSelect(value.trim()); onClose() }}>Set location <ArrowRight size={16} /></button>
    </section>
  </div>
}

function AppLayout() {
  const { sessionError } = useAuth()
  const [locationName, setLocationName] = useLocalState('medaura-location', 'Indiranagar, Bengaluru')
  const [locationOpen, setLocationOpen] = useState(false)
  const [locationDraft, setLocationDraft] = useState(locationName)
  useEffect(() => {
    const open = () => {
      setLocationDraft(locationName)
      setLocationOpen(true)
    }
    document.addEventListener('open-location', open)
    return () => document.removeEventListener('open-location', open)
  }, [locationName])
  const openLocation = () => {
    setLocationDraft(locationName)
    setLocationOpen(true)
  }
  return <><ScrollToTop /><Header locationName={locationName.split(',')[0]} onLocation={openLocation} />{sessionError && <div className="container session-error" role="alert">{sessionError}</div>}<main><Routes>
    <Route path="/" element={<HomePage locationName={locationName} />} />
    <Route path="/products" element={<LiveProductsPage />} />
    <Route path="/products/:productId" element={<LiveProductDetailsPage />} />
    <Route path="/nearby-stores" element={<NearbyStoresPage />} />
    <Route path="/cart" element={<LiveCartPage />} />
    <Route path="/checkout" element={<ProtectedRoute roles={['customer']}><LiveCheckoutPage /></ProtectedRoute>} />
    <Route path="/order-confirmation" element={<ProtectedRoute roles={['customer']}><OrderConfirmationPage /></ProtectedRoute>} />
    <Route path="/orders" element={<ProtectedRoute roles={['customer']}><LiveOrdersPage /></ProtectedRoute>} />
    <Route path="/orders/:orderId" element={<ProtectedRoute roles={['customer']}><LiveOrderDetailsPage /></ProtectedRoute>} />
    <Route path="/login" element={<AuthPage mode="login" />} />
    <Route path="/register" element={<AuthPage mode="register" />} />
    <Route path="/account" element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
    <Route path="/seller/application" element={<ProtectedRoute roles={['seller']}><SellerApplicationPage /></ProtectedRoute>} />
    <Route path="/seller/dashboard" element={<ProtectedRoute roles={['seller']}><SellerDashboard /></ProtectedRoute>} />
    <Route path="/seller/orders" element={<ProtectedRoute roles={['seller']}><SellerOrders /></ProtectedRoute>} />
    <Route path="/seller/orders/:orderId" element={<ProtectedRoute roles={['seller']}><SellerOrders /></ProtectedRoute>} />
    <Route path="/admin/dashboard" element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />
    <Route path="/:infoPage" element={<InformationPage />} />
    <Route path="*" element={<NotFoundPage />} />
  </Routes></main><Footer /><LocationDialog open={locationOpen} onClose={() => setLocationOpen(false)} value={locationDraft} setValue={setLocationDraft} onSelect={setLocationName} /></>
}

function ProductCard({ product, compact = false }) {
  const navigate = useNavigate()
  const location = useLocation()
  const listingPath = location.pathname === '/products' ? `${location.pathname}${location.search}` : '/products'
  const availableSellers = sellers.filter((seller) => seller.inventory.includes(product.id)).sort((a, b) => getSellerPrice(a, product) - getSellerPrice(b, product))
  const price = availableSellers.length ? getSellerPrice(availableSellers[0], product) : product.price
  const liveSearch = `/products?search=${encodeURIComponent(product.name)}`
  return <article className={`product-card ${compact ? 'product-card-compact' : ''}`}>
    <Link to={liveSearch} state={{ from: listingPath }} className="product-card-image"><img src={product.image} alt={product.name} loading="lazy" /><span className="product-category-tag">{product.type === 'medicine' ? 'MEDICINE' : 'EQUIPMENT'}</span></Link>
    <div className="product-card-content"><span className="product-brand">{product.brand}</span><Link to={`/products/${product.id}`} state={{ from: listingPath }} className="product-title">{product.name}</Link>
      <span className={`stock-label ${product.stock === 'Out of stock' ? 'stock-out' : product.stock === 'Low stock' ? 'stock-low' : ''}`}><span />{product.stock}</span>
      <div className="product-card-bottom"><div><strong>{money(price)}</strong>{product.mrp > price && <del>{money(product.mrp)}</del>}</div><button className="add-icon" aria-label={`Find live ${product.name} listings`} onClick={() => navigate(liveSearch)}><Search size={17} /></button></div>
      <button className="seller-count" onClick={() => navigate(`/nearby-stores?productId=${product.id}`)}><Store size={13} /> {availableSellers.length} nearby sellers</button>
    </div>
  </article>
}

function SectionHeading({ eyebrow, title, action, to }) {
  return <div className="section-heading"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div>{action && <Link className="text-link" to={to}>{action}<ArrowRight size={16} /></Link>}</div>
}

function HomePage({ locationName }) {
  const navigate = useNavigate()
  const routeLocation = useLocation()
  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('All')
  const quickCategories = [
    { name: 'Medicines', label: 'Everyday medicines', icon: Pill, query: 'type=medicine', color: 'mint' },
    { name: 'Respiratory', label: 'Respiratory care', icon: Activity, query: 'category=respiratory', color: 'blue' },
    { name: 'Monitoring', label: 'Health monitoring', icon: HeartPulse, query: 'category=monitoring', color: 'peach' },
    { name: 'First aid', label: 'First aid essentials', icon: ShieldCheck, query: 'category=first-aid', color: 'sand' },
    { name: 'Mobility support', label: 'Mobility support', icon: Stethoscope, query: 'category=mobility-support', color: 'blue' },
  ]
  const featured = [products[7], products[0], products[8], products[1], products[5], products[9]]
  const matchingProducts = featured.filter((product) => activeCategory === 'All' || product.type === activeCategory)
  const nearby = [...sellers].sort((a, b) => a.distance - b.distance).slice(0, 3)
  function submitSearch(event) { event.preventDefault(); navigate(`/products?search=${encodeURIComponent(query.trim())}`) }
  return <>
    <section className="hero">{routeLocation.state?.demoOnly && <div className="container"><p className="demo-disclaimer"><Info size={14} /> Demo mode: you’re browsing as a guest. No account was authenticated.</p></div>}<div className="container hero-inner"><div className="hero-copy"><span className="hero-kicker"><span className="kicker-line" /> CARE, CLOSER TO HOME</span><h1>Healthcare essentials,<br /><span>closer to you.</span></h1><p>Find everyday health products from trusted pharmacies and medical suppliers in your neighbourhood.</p>
      <form className="hero-search" onSubmit={submitSearch}><Search size={20} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search medicines, equipment, and more" aria-label="Search medicines and equipment" /><button className="button button-primary" type="submit">Search</button></form>
      <button className="hero-location" onClick={() => document.dispatchEvent(new CustomEvent('open-location'))}><MapPin size={15} /><span>Showing nearby options around</span><strong>{locationName.split(',')[0]}</strong><ChevronDown size={14} /></button>
      <div className="hero-proof"><span><ShieldCheck size={15} /> Local demo sellers</span><i /><span><Clock3 size={15} /> Convenient pickup</span></div>
    </div><div className="hero-visual"><div className="hero-image-wrap"><img src="https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=1100&q=88" alt="Healthcare professional helping a customer" /><div className="hero-image-caption"><span className="caption-icon"><MapPin size={17} /></span><span><strong>Good care, right nearby</strong><small>From the sellers you know</small></span></div></div><div className="hero-side-note"><span className="note-number">01</span><span>Made for your<br />neighbourhood</span></div></div></div>
      <div className="container hero-stats"><div><strong>Local first</strong><span>Shop sellers around you</span></div><div><strong>Easy to compare</strong><span>Prices and stock, side by side</span></div><div><strong>Care made simple</strong><span>Pickup or home delivery</span></div></div>
    </section>
    <section className="category-section container"><SectionHeading eyebrow="FIND WHAT YOU NEED" title="Shop by category" /><div className="category-grid">{quickCategories.map(({ name, label, icon: Icon, query: params, color }) => <Link className="category-tile" to={`/products?${params}`} key={name}><span className={`category-icon ${color}`}><Icon size={22} /></span><span><strong>{label}</strong><small>Explore products</small></span><ChevronRight size={17} /></Link>)}</div></section>
    <section className="featured-section"><div className="container"><SectionHeading eyebrow="POPULAR NEAR YOU" title="Everyday essentials" action="View all products" to="/products" /><div className="filter-pills" role="group" aria-label="Filter featured products">{['All', 'medicine', 'equipment'].map((type) => <button key={type} className={activeCategory === type ? 'active' : ''} onClick={() => setActiveCategory(type)}>{type === 'All' ? 'All essentials' : type === 'medicine' ? 'Medicines' : 'Medical equipment'}</button>)}</div><div className="product-grid">{matchingProducts.slice(0, 4).map((product) => <ProductCard key={product.id} product={product} />)}</div></div></section>
    <section className="seller-section container"><div className="seller-section-intro"><span className="eyebrow">IN YOUR NEIGHBOURHOOD</span><h2>Good care starts close by.</h2><p>Find local pharmacies and healthcare suppliers, with availability and prices that are easy to compare.</p><Link className="button button-outline" to="/nearby-stores">Find nearby stores <ArrowRight size={16} /></Link><span className="demo-note"><Info size={14} /> Seller profiles and stock are sample demo data.</span></div><div className="seller-preview-list">{nearby.map((seller, index) => <Link to={`/nearby-stores?sellerId=${seller.id}`} className="seller-preview" key={seller.id}><span className={`seller-avatar seller-avatar-${index}`}><Store size={19} /></span><span className="seller-preview-copy"><strong>{seller.name}</strong><small><MapPin size={13} /> {seller.area} <span>·</span> {seller.distance.toFixed(1)} km</small><span className="seller-stock">{seller.inventory.length} sample products available</span></span><ChevronRight size={17} /></Link>)}<Link to="/nearby-stores" className="seller-list-link">Browse all 8 demo sellers <ArrowRight size={15} /></Link></div></section>
    <section className="compare-band"><div className="container compare-band-inner"><div className="compare-copy"><span className="eyebrow">A BETTER WAY TO SHOP</span><h2>Compare nearby.<br />Choose with confidence.</h2><p>Prices, stock, pickup and delivery — all in one place. Find the option that fits your day.</p><Link className="button button-primary" to="/nearby-stores">Compare local sellers <ArrowRight size={16} /></Link></div><div className="compare-visual"><div className="compare-table-head"><span>POPULAR NEARBY</span><span>PRICE</span></div>{['seller-riverbend', 'seller-green-cross', 'seller-parkway'].map((id, i) => { const seller = sellerById(id); const product = productById('nebulizer'); return <Link key={id} to="/products/nebulizer" className="compare-row"><span><i className={`compare-dot dot-${i}`} /><span><strong>{seller.name}</strong><small>{seller.distance} km away</small></span></span><strong>{money(getSellerPrice(seller, product))}</strong></Link> })}<div className="compare-demo"><BadgeCheck size={14} /> Sample inventory for demonstration</div></div></div></section>
    <section className="equipment-spotlight container"><div className="equipment-photo"><img src="https://images.unsplash.com/photo-1584982751601-97dcc096659c?auto=format&fit=crop&w=1100&q=85" alt="Home healthcare equipment" loading="lazy" /><span className="photo-caption"><Activity size={16} /> SUPPORT FOR EVERYDAY WELLNESS</span></div><div className="equipment-copy"><span className="eyebrow">MEDICAL EQUIPMENT</span><h2>Support for the moments that matter.</h2><p>From home monitoring to respiratory care, find practical equipment from suppliers around you.</p><ul><li><Check size={15} /> Compare equipment and local availability</li><li><Check size={15} /> Choose convenient pickup or delivery</li><li><Check size={15} /> Shop sample listings with transparent pricing</li></ul><Link to="/products?type=equipment" className="button button-primary">Explore medical equipment <ArrowRight size={16} /></Link></div></section>
    <section className="how-section"><div className="container"><SectionHeading eyebrow="SIMPLE BY DESIGN" title="Care in a few easy steps" /><div className="steps-grid">{[{ number: '01', title: 'Find what you need', text: 'Search medicines and equipment from one simple place.', icon: Search }, { number: '02', title: 'Compare nearby', text: 'See local stock, seller prices and fulfilment choices.', icon: Store }, { number: '03', title: 'Choose your way', text: 'Select pickup or delivery, then place a demo order.', icon: PackageCheck }].map(({ number, title, text, icon: Icon }) => <div className="step-card" key={number}><span className="step-number">{number}</span><Icon size={22} /><h3>{title}</h3><p>{text}</p></div>)}</div></div></section>
  </>
}

function Breadcrumbs({ items }) {
  return <nav className="breadcrumbs" aria-label="Breadcrumb"><Link to="/">Home</Link>{items.map((item, index) => <span key={index}><ChevronRight size={13} />{item.to ? <Link to={item.to}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}</span>)}</nav>
}

/* Legacy mock catalogue screens are no longer routed.
function ProductsPage() {
  const [params, setParams] = useSearchParams()
  const searchInput = useRef(null)
  const query = params.get('search') || ''
  const category = params.get('category') || ''
  const [sort, setSort] = useState('relevance')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const type = params.get('type') || ''
  const sellerId = params.get('sellerId')
  useEffect(() => {
    const input = searchInput.current
    if (params.get('focus') === '1' && input) input.focus()
  }, [params])
  let visible = products.filter((product) => {
    const text = `${product.name} ${product.brand} ${product.category}`.toLowerCase()
    const hasSeller = !sellerId || sellers.some((seller) => seller.id === sellerId && seller.inventory.includes(product.id))
    const cheapestPrice = lowestSellerPrice(product)
    return (!type || product.type === type) && (!category || product.category.toLowerCase() === category.replaceAll('-', ' ')) && (!query || text.includes(query.toLowerCase())) && (!inStockOnly || product.stock !== 'Out of stock') && (!minPrice || cheapestPrice >= Number(minPrice)) && (!maxPrice || cheapestPrice <= Number(maxPrice)) && hasSeller
  })
  if (sort === 'price-low') visible = [...visible].sort((a, b) => lowestSellerPrice(a) - lowestSellerPrice(b))
  if (sort === 'price-high') visible = [...visible].sort((a, b) => lowestSellerPrice(b) - lowestSellerPrice(a))
  if (sort === 'distance') visible = [...visible].sort((a, b) => (sellers.find((seller) => seller.inventory.includes(a.id))?.distance ?? Infinity) - (sellers.find((seller) => seller.inventory.includes(b.id))?.distance ?? Infinity))
  const title = type === 'medicine' ? 'Medicines' : type === 'equipment' ? 'Medical equipment' : sellerId ? `${sellerById(sellerId)?.name || 'Seller'} products` : 'Shop health essentials'
  function setCategoryFilter(value) {
    const next = new URLSearchParams(params)
    if (value) next.set('category', value)
    else next.delete('category')
    setParams(next, { replace: true })
  }
  function setSearch(value) {
    const next = new URLSearchParams(params)
    if (value) next.set('search', value)
    else next.delete('search')
    next.delete('focus')
    setParams(next, { replace: true })
  }
  return <div className="page-wrap container"><Breadcrumbs items={[{ label: title }]} /><div className="page-heading listing-heading"><div><span className="eyebrow">LOCAL HEALTHCARE, MADE SIMPLE</span><h1>{title}</h1><p>Explore sample products and compare availability from nearby demo sellers.</p></div><Link className="button button-outline nearby-cta" to={`/nearby-stores${params.get('search') ? `?search=${encodeURIComponent(params.get('search'))}` : ''}`}><MapPin size={16} /> Find nearby sellers</Link></div>
    <div className="listing-toolbar"><label className="listing-search"><Search size={18} /><input ref={searchInput} value={query} onChange={(event) => setSearch(event.target.value)} placeholder="Search medicines and equipment" /><button aria-label="Clear search" onClick={() => setSearch('')}><X size={16} /></button></label><div className="toolbar-sort"><ArrowDownWideNarrow size={16} /><label htmlFor="sort-products">Sort by</label><select id="sort-products" value={sort} onChange={(event) => setSort(event.target.value)}><option value="relevance">Recommended</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="distance">Nearest seller</option></select></div></div>
    <div className="listing-layout"><aside className="filter-sidebar"><div className="filter-title"><SlidersHorizontal size={17} /><strong>Filters</strong><button onClick={() => { setCategoryFilter(''); setInStockOnly(false); setMinPrice(''); setMaxPrice('') }}>Clear all</button></div><div className="filter-group"><strong>Product type</strong><label><input type="radio" name="type" checked={!type} onChange={() => { const next = new URLSearchParams(params); next.delete('type'); setParams(next) }} /> All products</label><label><input type="radio" name="type" checked={type === 'medicine'} onChange={() => { const next = new URLSearchParams(params); next.set('type', 'medicine'); setParams(next) }} /> Medicines</label><label><input type="radio" name="type" checked={type === 'equipment'} onChange={() => { const next = new URLSearchParams(params); next.set('type', 'equipment'); setParams(next) }} /> Medical equipment</label></div><div className="filter-group"><strong>Category</strong>{productCategories.slice(1).map((item) => { const value = item.toLowerCase().replaceAll(' ', '-'); return <label key={item}><input type="radio" name="category" checked={category === value} onChange={() => setCategoryFilter(category === value ? '' : value)} /> {item}</label> })}</div><div className="filter-group"><strong>Price range</strong><div className="price-range-inputs"><label>Min<input aria-label="Minimum price" type="number" min="0" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} placeholder="₹0" /></label><label>Max<input aria-label="Maximum price" type="number" min="0" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} placeholder="No limit" /></label></div></div><div className="filter-group"><strong>Availability</strong><label><input type="checkbox" checked={inStockOnly} onChange={(event) => setInStockOnly(event.target.checked)} /> In stock nearby</label></div></aside>
      <section className="listing-results"><div className="results-meta"><span><strong>{visible.length}</strong> products {query && <>for <strong>“{query}”</strong></>}</span><button className="mobile-filter" onClick={() => document.querySelector('.filter-sidebar')?.classList.toggle('filters-visible')}><SlidersHorizontal size={15} /> Filters</button></div>{visible.length ? <div className="product-grid listing-grid">{visible.map((product) => <ProductCard product={product} key={product.id} />)}</div> : <div className="empty-results"><Search size={28} /><h2>No products found</h2><p>Try a different search or clear some filters to see more products.</p><button className="button button-outline" onClick={() => { setSearch(''); setCategoryFilter(''); setInStockOnly(false); setMinPrice(''); setMaxPrice('') }}>Clear filters</button></div>}</section></div>
  </div>
}

function ProductDetailsPage() {
  const { productId } = useParams()
  const product = productById(productId)
  const navigate = useNavigate()
  const location = useLocation()
  const { addItem } = useCart()
  const [selectedSeller, setSelectedSeller] = useState(() => new URLSearchParams(location.search).get('sellerId'))
  const [added, setAdded] = useState(false)
  if (!product) return <NotFoundPage />
  const available = sellers.filter((seller) => seller.inventory.includes(product.id)).sort((a, b) => getSellerPrice(a, product) - getSellerPrice(b, product))
  const chosenSeller = available.find((seller) => seller.id === selectedSeller) || available[0]
  return <div className="page-wrap container"><Breadcrumbs items={[{ label: 'Products', to: location.state?.from || '/products' }, { label: product.name }]} /><button className="back-link" onClick={() => location.state?.from ? navigate(location.state.from) : navigate(-1)}><ArrowLeft size={15} /> Back to products</button>
    <div className="detail-layout"><div className="detail-image"><img src={product.image} alt={product.name} /><span className="product-category-tag">{product.type === 'medicine' ? 'MEDICINE' : 'MEDICAL EQUIPMENT'}</span></div><div className="detail-content"><span className="eyebrow">{product.brand} · {product.category}</span><h1>{product.name}</h1><p className="detail-pack">{product.pack}</p><div className="detail-price">{money(chosenSeller ? getSellerPrice(chosenSeller, product) : product.price)} <del>{money(product.mrp)}</del><span>{Math.round((1 - (chosenSeller ? getSellerPrice(chosenSeller, product) : product.price) / product.mrp) * 100)}% off</span></div><p className="detail-description">{product.description}</p><div className="detail-points"><span className={`stock-label ${available.length ? product.stock === 'Low stock' ? 'stock-low' : '' : 'stock-out'}`}><span />{available.length ? `${available.length} nearby sellers listing this item` : 'No nearby sellers currently list this item'}</span><span><ShieldCheck size={15} /> {product.prescription ? 'Prescription may be required' : 'No prescription required'}</span></div>
      <div className="fulfillment-note"><span><Store size={17} /><strong>Pickup</strong><small>Available from local sellers</small></span><span><Truck size={17} /><strong>Home delivery</strong><small>Check seller availability</small></span></div>
      {chosenSeller && <div className="selected-seller-card"><div><span className="eyebrow">BEST NEARBY PRICE</span><strong>{chosenSeller.name}</strong><small>{chosenSeller.distance.toFixed(1)} km away · {chosenSeller.area}</small></div><strong>{money(getSellerPrice(chosenSeller, product))}</strong></div>}
      <div className="detail-actions"><button className="button button-primary" disabled={!available.length} onClick={() => { addItem({ ...product, price: chosenSeller ? getSellerPrice(chosenSeller, product) : product.price }, chosenSeller?.id); setAdded(true) }}>{added ? <Check size={17} /> : <ShoppingCart size={17} />}{added ? 'Added to cart' : 'Add to cart'}</button><Link className="button button-outline" to="/cart">View cart</Link></div>
      <button className="compare-seller-link" onClick={() => navigate(`/nearby-stores?productId=${product.id}`)}>Compare all {available.length} sellers <ArrowRight size={15} /></button>
    </div></div>
    <section className="detail-sellers"><SectionHeading eyebrow="COMPARE NEARBY OPTIONS" title="Available from these sellers" /><div className="seller-table">{available.map((seller) => <div key={seller.id} className={`seller-table-row ${selectedSeller === seller.id ? 'chosen-seller' : ''}`}><button className="seller-row-main" onClick={() => setSelectedSeller(seller.id)}><span className="seller-mini-icon"><Store size={18} /></span><span><strong>{seller.name}</strong><small>{seller.area} · {seller.distance.toFixed(1)} km away</small></span></button><span className="seller-fulfill"><span><Check size={13} /> Pickup</span>{seller.delivery && <span><Check size={13} /> Delivery</span>}</span><strong className="seller-row-price">{money(getSellerPrice(seller, product))}</strong><Link to={`/nearby-stores?productId=${product.id}&sellerId=${seller.id}`} className="small-action">View seller</Link></div>)}</div></section>
  </div>
}

*/

const markerIcon = new L.DivIcon({ className: 'map-pin-wrap', html: '<div class="map-pin"><span></span></div>', iconSize: [28, 38], iconAnchor: [14, 35] })
const equipmentMarkerIcon = new L.DivIcon({ className: 'map-pin-wrap', html: '<div class="map-pin map-pin-equipment"><span></span></div>', iconSize: [28, 38], iconAnchor: [14, 35] })
const activeMarkerIcon = new L.DivIcon({ className: 'map-pin-wrap', html: '<div class="map-pin map-pin-active"><span></span></div>', iconSize: [32, 42], iconAnchor: [16, 39] })
function MapController({ selected }) {
  const map = useMap()
  useEffect(() => {
    if (selected) {
      const seller = sellerById(selected)
      if (seller) map.flyTo([seller.lat, seller.lng], 13, { duration: 0.6 })
    }
  }, [map, selected])
  return null
}

function NearbyStoresPage() {
  const [params, setParams] = useSearchParams()
  const productId = params.get('productId')
  const searchTerm = params.get('search') || ''
  const matchingProducts = searchTerm ? products.filter((item) => `${item.name} ${item.brand} ${item.category}`.toLowerCase().includes(searchTerm.toLowerCase())) : []
  const product = productById(productId) || (matchingProducts.length === 1 ? matchingProducts[0] : null)
  const activeProductId = product?.id || productId
  const selected = params.get('sellerId') || ''
  const [sort, setSort] = useState('distance')
  const [deliveryOnly, setDeliveryOnly] = useState(false)
  const navigate = useNavigate()
  let shown = sellers.filter((seller) => (!activeProductId || seller.inventory.includes(activeProductId)) && (!deliveryOnly || seller.delivery))
  shown = [...shown].sort((a, b) => sort === 'price' && product ? getSellerPrice(a, product) - getSellerPrice(b, product) : a.distance - b.distance)
  function selectSeller(seller) { const next = new URLSearchParams(params); next.set('sellerId', seller.id); setParams(next, { replace: true }) }
  return <div className="page-wrap container"><Breadcrumbs items={[{ label: 'Nearby stores' }]} /><div className="page-heading"><div><span className="eyebrow">YOUR LOCAL HEALTH NETWORK</span><h1>Nearby sellers</h1><p>Explore sample pharmacies and medical suppliers near Indiranagar, Bengaluru.</p></div><span className="demo-badge"><Info size={14} /> Fictional demo sellers</span></div>
    {product && <div className="seller-context"><span>Comparing sample sellers for <strong>{product.name}</strong></span><button onClick={() => { const next = new URLSearchParams(params); next.delete('productId'); next.delete('search'); setParams(next) }}>Clear product <X size={14} /></button><Link to={`/products?search=${encodeURIComponent(product.name)}`}>Find live listings <ArrowRight size={14} /></Link></div>}
    {!product && searchTerm && <div className="seller-context"><span>Seller search context: <strong>“{searchTerm}”</strong></span><Link to={`/products?search=${encodeURIComponent(searchTerm)}`}>View search results <ArrowRight size={14} /></Link></div>}
    <div className="nearby-layout"><section className="nearby-map-section"><div className="map-header"><div><strong>Seller map</strong><span><MapPin size={13} /> Around Indiranagar, Bengaluru</span></div><span className="map-demo-label"><i /> Approximate demo locations</span></div>
      <MapContainer className="seller-map" center={[12.957, 77.646]} zoom={12} scrollWheelZoom={false}><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" /><MapController selected={selected} />{shown.map((seller) => <Marker key={seller.id} position={[seller.lat, seller.lng]} title={`${seller.name} demo location`} alt={`${seller.name} demo location`} icon={seller.id === selected ? activeMarkerIcon : seller.type === 'Medical equipment' ? equipmentMarkerIcon : markerIcon} eventHandlers={{ click: () => selectSeller(seller) }}><Popup><strong>{seller.name}</strong><br />{seller.distance.toFixed(1)} km · Demo seller</Popup></Marker>)}</MapContainer>
      <div className="map-legend"><span><i className="legend-teal" /> Sample pharmacy</span><span><i className="legend-navy" /> Equipment supplier</span><span><Info size={13} /> Locations are illustrative</span></div></section>
      <section className="seller-directory"><div className="directory-heading"><div><strong>{shown.length} sellers nearby</strong><small>Demo profiles · Sample stock</small></div><select aria-label="Sort sellers" value={sort} onChange={(event) => setSort(event.target.value)}><option value="distance">Nearest first</option><option value="price" disabled={!product}>Lowest price</option></select></div><label className="delivery-filter"><input type="checkbox" checked={deliveryOnly} onChange={(event) => setDeliveryOnly(event.target.checked)} /> Home delivery available</label>
        <div className="seller-cards">{shown.map((seller) => <article key={seller.id} onClick={() => selectSeller(seller)} className={`nearby-seller-card ${selected === seller.id ? 'nearby-seller-selected' : ''}`}><div className="nearby-seller-top"><span className={`seller-avatar seller-avatar-${sellers.indexOf(seller) % 3}`}><Store size={18} /></span><span className="seller-rating">★ {seller.rating}</span></div><strong className="nearby-seller-name">{seller.name}</strong><span className="nearby-seller-type">{seller.type} <span>·</span> {seller.area}</span><span className="nearby-distance"><Navigation size={13} /> {seller.distance.toFixed(1)} km away <span>·</span> {seller.inventory.length} demo items</span>{product && <div className="nearby-product-price"><span>{product.name}</span><strong>{money(getSellerPrice(seller, product))}</strong></div>}<div className="seller-options">{seller.pickup && <span><Store size={13} /> Pickup</span>}{seller.delivery && <span><Truck size={13} /> Delivery</span>}</div><div className="nearby-card-actions"><Link to={`/products?search=${encodeURIComponent(product?.name || '')}`} onClick={(event) => event.stopPropagation()}>View live listings <ArrowRight size={14} /></Link>{product && <Link to={`/products?search=${encodeURIComponent(product.name)}`} onClick={(event) => event.stopPropagation()}>Find item <ChevronRight size={14} /></Link>}</div>{product && selected === seller.id && <button className="button button-primary seller-add-button" onClick={(event) => { event.stopPropagation(); navigate(`/products?search=${encodeURIComponent(product.name)}`) }}>Find live listing <ArrowRight size={14} /></button>}</article>)}</div>
        {!shown.length && <div className="empty-results compact-empty"><Store size={24} /><p>No sellers match those options.</p></div>}</section></div>
    <p className="demo-disclaimer"><Info size={14} /> All seller records, inventory, prices, distances and map markers on this page are fictional demo data.</p>
  </div>
}

/* Legacy demo cart and local order pages are no longer routed.
function CartPage() {
  const { items, subtotal, updateQuantity, removeItem } = useCart()
  const navigate = useNavigate()
  const delivery = subtotal >= 499 || subtotal === 0 ? 0 : 49
  return <div className="page-wrap container"><Breadcrumbs items={[{ label: 'Your cart' }]} /><div className="page-heading"><div><span className="eyebrow">ALMOST THERE</span><h1>Your cart</h1><p>{items.length ? 'Review your selected healthcare essentials.' : 'Your cart is ready when you are.'}</p></div></div>
    {items.length ? <div className="cart-layout"><section className="cart-items">{items.map((item) => { const product = productById(item.productId); const seller = sellerById(item.sellerId); if (!product) return null; return <article className="cart-item" key={`${item.productId}-${item.sellerId}`}><Link to={`/products/${product.id}`} className="cart-item-image"><img src={product.image} alt="" /></Link><div className="cart-item-info"><Link to={`/products/${product.id}`}><strong>{product.name}</strong></Link><span>{product.brand} · {product.pack}</span>{seller && <small><Store size={13} /> {seller.name}</small>}<div className="quantity-control"><button aria-label={`Decrease ${product.name} quantity`} disabled={item.quantity <= 1} onClick={() => updateQuantity(item.productId, item.sellerId, item.quantity - 1)}><Minus size={14} /></button><span>{item.quantity}</span><button aria-label={`Increase ${product.name} quantity`} onClick={() => updateQuantity(item.productId, item.sellerId, item.quantity + 1)}><Plus size={14} /></button></div></div><div className="cart-item-end"><strong>{money(item.price * item.quantity)}</strong><button className="remove-item" onClick={() => removeItem(item.productId, item.sellerId)}><Trash2 size={15} /> Remove</button></div></article> })}<Link to="/products" className="continue-shopping"><ArrowLeft size={15} /> Continue shopping</Link></section><aside className="order-summary"><h2>Order summary</h2><div className="summary-line"><span>Subtotal</span><span>{money(subtotal)}</span></div><div className="summary-line"><span>Delivery</span><span>{delivery === 0 ? 'Free' : money(delivery)}</span></div>{delivery > 0 && <p className="delivery-hint">Free delivery on orders over ₹499.</p>}<div className="summary-total"><strong>Total</strong><strong>{money(subtotal + delivery)}</strong></div><button className="button button-primary full-button" onClick={() => navigate('/checkout')}>Proceed to checkout <ArrowRight size={16} /></button><div className="summary-safe"><ShieldCheck size={15} /><span>Demo experience. No payment is collected.</span></div><div className="summary-support"><CircleHelp size={15} /><span>Need help? <Link to="/help">Visit our help centre</Link></span></div></aside></div> : <div className="cart-empty"><span className="empty-icon"><ShoppingBag size={27} /></span><h2>Your cart is empty</h2><p>Find health essentials from the neighbourhood sellers around you.</p><Link to="/products" className="button button-primary">Shop products <ArrowRight size={16} /></Link></div>}
  </div>
}

function CheckoutPage() {
  const cart = useCart()
  const navigate = useNavigate()
  const [fulfillment, setFulfillment] = useState(() => cart.items.some((item) => sellerById(item.sellerId)?.delivery === false) ? 'pickup' : 'delivery')
  const [payment, setPayment] = useState('upi')
  const [address, setAddress] = useState({ name: '', phone: '', line: '', city: 'Bengaluru', pin: '' })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [savedOrders, setSavedOrders] = useLocalState('medaura-orders', [])
  const deliveryAvailable = cart.items.every((item) => sellerById(item.sellerId)?.delivery !== false)
  const delivery = fulfillment === 'delivery' && cart.subtotal < 499 ? 49 : 0
  function placeOrder(event) {
    event.preventDefault()
    if (!cart.items.length) { setError('Your cart is empty. Add a product before checkout.'); return }
    if (fulfillment === 'delivery' && (!address.name.trim() || !address.phone.trim() || !address.line.trim() || !address.city.trim() || !address.pin.trim())) { setError('Please complete all delivery address fields.'); return }
    if (fulfillment === 'delivery' && !/^[0-9+ ()-]{8,15}$/.test(address.phone.trim())) { setError('Enter a valid phone number.'); return }
    if (fulfillment === 'delivery' && !/^[0-9]{6}$/.test(address.pin.trim())) { setError('Enter a valid 6-digit PIN code.'); return }
    if (submitting) return
    setSubmitting(true); setError('')
    const orderId = `MED-${Math.floor(10000 + Math.random() * 89999)}`
    const firstItem = cart.items[0]
    const order = { id: orderId, date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }), status: fulfillment === 'delivery' ? 'Order confirmed' : 'Preparing for pickup', fulfillment: fulfillment === 'delivery' ? 'Home delivery' : 'Pickup', total: cart.subtotal + delivery, sellerId: firstItem.sellerId || sellers[0].id, items: cart.items.map((item) => ({ ...item })), address: fulfillment === 'delivery' ? address : null, paymentMethod: payment, simulated: true }
    const next = [...savedOrders, order]
    setSavedOrders(next)
    cart.clear()
    navigate(`/orders/${orderId}`, { state: { created: true } })
    setSubmitting(false)
  }
  if (!cart.items.length) return <div className="page-wrap container"><Breadcrumbs items={[{ label: 'Checkout' }]} /><div className="cart-empty"><span className="empty-icon"><ShoppingBag size={27} /></span><h2>Nothing to check out yet</h2><p>Add a product to your cart to continue.</p><Link to="/products" className="button button-primary">Browse products <ArrowRight size={16} /></Link></div></div>
  return <div className="page-wrap container"><Breadcrumbs items={[{ label: 'Your cart', to: '/cart' }, { label: 'Checkout' }]} /><div className="page-heading"><div><span className="eyebrow">DEMO CHECKOUT</span><h1>Complete your order</h1><p>Your choices are simulated for this frontend demo.</p></div><span className="demo-badge"><ShieldCheck size={14} /> No real payment</span></div>
    <form className="checkout-layout" onSubmit={placeOrder} noValidate><div className="checkout-main"><section className="checkout-panel"><div className="checkout-panel-title"><span className="step-circle">1</span><div><h2>How would you like to receive it?</h2><p>Choose pickup or home delivery.</p></div></div><div className="fulfillment-choices"><label className={`fulfillment-choice ${fulfillment === 'delivery' ? 'chosen' : ''} ${deliveryAvailable ? '' : 'unavailable'}`}><input type="radio" name="fulfillment" value="delivery" checked={fulfillment === 'delivery'} disabled={!deliveryAvailable} onChange={() => { setFulfillment('delivery'); if (payment === 'pay-later') setPayment('upi') }} /><Truck size={19} /><span><strong>Home delivery</strong><small>{deliveryAvailable ? `Delivery fee ${cart.subtotal >= 499 ? 'free' : '₹49'}` : 'Unavailable for one or more selected sellers'}</small></span><span className="choice-radio" /></label><label className={fulfillment === 'pickup' ? 'fulfillment-choice chosen' : 'fulfillment-choice'}><input type="radio" name="fulfillment" value="pickup" checked={fulfillment === 'pickup'} onChange={() => setFulfillment('pickup')} /><Store size={19} /><span><strong>Pickup from seller</strong><small>Collect from a nearby demo seller</small></span><span className="choice-radio" /></label></div></section>
      {fulfillment === 'delivery' && <section className="checkout-panel"><div className="checkout-panel-title"><span className="step-circle">2</span><div><h2>Delivery address</h2><p>Where should your order be delivered?</p></div></div><div className="address-grid"><label className="form-field"><span>Full name</span><input required value={address.name} onChange={(event) => setAddress({ ...address, name: event.target.value })} placeholder="Name for delivery" /></label><label className="form-field"><span>Phone number</span><input required type="tel" pattern="[0-9+ ()-]{8,15}" value={address.phone} onChange={(event) => setAddress({ ...address, phone: event.target.value })} placeholder="10-digit mobile number" /></label><label className="form-field address-wide"><span>House / street address</span><input required value={address.line} onChange={(event) => setAddress({ ...address, line: event.target.value })} placeholder="Flat, building, street" /></label><label className="form-field"><span>City</span><input required value={address.city} onChange={(event) => setAddress({ ...address, city: event.target.value })} /></label><label className="form-field"><span>PIN code</span><input required inputMode="numeric" pattern="[0-9]{6}" value={address.pin} onChange={(event) => setAddress({ ...address, pin: event.target.value })} placeholder="6-digit PIN code" /></label></div></section>}
      <section className="checkout-panel"><div className="checkout-panel-title"><span className="step-circle">{fulfillment === 'delivery' ? '3' : '2'}</span><div><h2>Simulated payment</h2><p>Choose a demo payment option. No transaction will be made.</p></div></div><div className="payment-choices"><label className={payment === 'upi' ? 'payment-choice chosen' : 'payment-choice'}><input type="radio" name="payment" value="upi" checked={payment === 'upi'} onChange={() => setPayment('upi')} /><CreditCard size={18} /><span>UPI (simulated)</span></label><label className={payment === 'card' ? 'payment-choice chosen' : 'payment-choice'}><input type="radio" name="payment" value="card" checked={payment === 'card'} onChange={() => setPayment('card')} /><CreditCard size={18} /><span>Card (simulated)</span></label>{fulfillment === 'pickup' && <label className={payment === 'pay-later' ? 'payment-choice chosen' : 'payment-choice'}><input type="radio" name="payment" value="pay-later" checked={payment === 'pay-later'} onChange={() => setPayment('pay-later')} /><Store size={18} /><span>Pay at pickup</span></label>}</div><p className="payment-disclaimer"><Info size={14} /> This frontend does not process payments or share your information.</p></section>{error && <p className="form-error" role="alert">{error}</p>}</div>
      <aside className="order-summary checkout-summary"><h2>Order summary</h2>{cart.items.map((item) => { const product = productById(item.productId); return product ? <div className="checkout-item" key={`${item.productId}-${item.sellerId}`}><img src={product.image} alt="" /><span><strong>{product.name}</strong><small>Qty {item.quantity}</small></span><b>{money(item.price * item.quantity)}</b></div> : null })}<div className="summary-line"><span>Subtotal</span><span>{money(cart.subtotal)}</span></div><div className="summary-line"><span>{fulfillment === 'pickup' ? 'Pickup' : 'Delivery'}</span><span>{delivery ? money(delivery) : 'Free'}</span></div><div className="summary-total"><strong>Total</strong><strong>{money(cart.subtotal + delivery)}</strong></div><button className="button button-primary full-button" type="submit" disabled={submitting}>{submitting ? 'Placing demo order…' : 'Place demo order'} <ArrowRight size={16} /></button><div className="summary-safe"><ShieldCheck size={15} /><span>Simulated checkout only. No payment collected.</span></div><Link className="summary-back" to="/cart"><ArrowLeft size={14} /> Return to cart</Link></aside>
    </form>
  </div>
}

function getOrders() {
  try { return [...JSON.parse(localStorage.getItem('medaura-orders') || '[]'), ...sampleOrders] } catch { return sampleOrders }
}

function OrdersPage() {
  const orders = getOrders()
  return <div className="page-wrap container"><Breadcrumbs items={[{ label: 'Your orders' }]} /><div className="page-heading"><div><span className="eyebrow">YOUR MEDAURA ACTIVITY</span><h1>Your orders</h1><p>Review sample orders and the demo orders you have placed in this browser.</p></div><span className="demo-badge"><Info size={14} /> Sample & demo orders</span></div>{orders.length ? <div className="order-list">{orders.map((order) => { const seller = sellerById(order.sellerId); const first = productById(order.items[0]?.productId); return <Link to={`/orders/${order.id}`} className="order-list-card" key={order.id}><div className="order-id"><span>ORDER</span><strong>{order.id}</strong></div><div className="order-list-product">{first && <img src={first.image} alt="" />}<span><strong>{first?.name || 'Healthcare essentials'}</strong><small>{order.items.length > 1 ? `and ${order.items.length - 1} more item${order.items.length > 2 ? 's' : ''}` : `Qty ${order.items[0]?.quantity || 1}`} · {order.date}</small></span></div><div className="order-list-seller"><Store size={14} /><span>{seller?.name || 'Neighbourhood seller'}</span></div><span className="order-status-pill">{order.status}</span><strong className="order-list-total">{money(order.total)}</strong><ChevronRight size={18} /></Link> })}</div> : <div className="cart-empty"><span className="empty-icon"><PackageCheck size={26} /></span><h2>No orders just yet</h2><p>Your orders will appear here after you check out.</p><Link to="/products" className="button button-primary">Explore products</Link></div>}</div>
}

function OrderDetailsPage() {
  const { orderId } = useParams()
  const order = getOrders().find((item) => item.id === orderId)
  if (!order) return <div className="page-wrap container"><Breadcrumbs items={[{ label: 'Your orders', to: '/orders' }, { label: 'Order not found' }]} /><div className="empty-results"><PackageCheck size={28} /><h2>We couldn’t find that order</h2><p>Check the order reference or browse your orders.</p><Link to="/orders" className="button button-outline">View all orders</Link></div></div>
  const orderSellers = [...new Set(order.items.map((item) => item.sellerId || order.sellerId))].map(sellerById).filter(Boolean)
  const steps = order.fulfillment === 'Pickup' ? ['Order placed', 'Preparing your order', 'Ready for pickup', 'Collected'] : ['Order placed', 'Being prepared', 'On the way', 'Delivered']
  const active = order.status === 'Delivered' ? 3 : order.status.toLowerCase().includes('pickup') ? 2 : 1
  return <div className="page-wrap container"><Breadcrumbs items={[{ label: 'Your orders', to: '/orders' }, { label: order.id }]} /><div className="page-heading order-heading"><div><span className="eyebrow">ORDER TRACKING</span><h1>Thanks, your order is in good hands.</h1><p>Order <strong>{order.id}</strong> · placed {order.date}</p></div><span className="order-status-pill">{order.status}</span></div>
    <div className="order-detail-layout"><section className="order-detail-main"><div className="timeline-panel"><h2>Order progress <span>DEMO STATUS</span></h2><div className="order-timeline">{steps.map((step, index) => <div className={`timeline-step ${index <= active ? 'step-done' : ''} ${index === active ? 'step-current' : ''}`} key={step}><span className="timeline-dot">{index < active ? <Check size={12} /> : index + 1}</span><span><strong>{step}</strong><small>{index === 0 ? order.date : index === active ? 'Current status' : 'Upcoming'}</small></span></div>)}</div></div>
      <div className="order-products-panel"><h2>Items in your order</h2>{order.items.map((item, index) => { const product = productById(item.productId); const itemSeller = sellerById(item.sellerId || order.sellerId); return product ? <div className="order-product-row" key={`${item.productId}-${index}`}><img src={product.image} alt="" /><span><strong>{product.name}</strong><small>{product.brand} · Qty {item.quantity} · {itemSeller?.name || 'Neighbourhood seller'}</small></span><strong>{money(item.price * item.quantity)}</strong></div> : null })}</div>
    </section><aside className="order-summary order-info-card"><h2>Order details</h2><div className="order-info-block"><span>FULFILMENT</span><strong>{order.fulfillment}</strong>{order.address && <small>{order.address.name}<br />{order.address.line}<br />{order.address.city} {order.address.pin}</small>}</div><div className="order-info-block"><span>{orderSellers.length > 1 ? 'SELLERS' : 'SELLER'}</span>{orderSellers.length ? orderSellers.map((itemSeller) => <div key={itemSeller.id}><strong>{itemSeller.name}</strong><small>{itemSeller.address}</small></div>) : <strong>Neighbourhood seller</strong>}</div><div className="order-info-block"><span>PAYMENT</span><strong>{order.simulated ? `${order.paymentMethod === 'upi' ? 'UPI' : order.paymentMethod === 'card' ? 'Card' : 'Pay at pickup'} · simulated` : 'Demo order'}</strong></div><div className="summary-total"><strong>Total</strong><strong>{money(order.total)}</strong></div><Link to="/orders" className="button button-outline full-button">View all orders</Link><Link className="order-home-link" to="/">Back to home</Link></aside></div>
    <p className="demo-disclaimer"><Info size={14} /> This is a sample order status for demonstration. It is not connected to a live seller.</p>
  </div>
}

*/

function AuthPage({ mode }) {
  const login = mode === 'login'
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', phone: '', accountType: 'customer' })
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const auth = useAuth()
  function update(key, value) { setForm((current) => ({ ...current, [key]: value })) }
  async function submit(event) {
    event.preventDefault()
    setMessage('')
    if (!login && form.password !== form.confirm) {
      setMessage('Your passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      const user = login
        ? await auth.login({ email: form.email, password: form.password })
        : await auth.register({
          name: form.name,
          email: form.email,
          password: form.password,
          phone: form.phone,
          accountType: form.accountType,
        })
      const intendedPath = location.state?.from?.pathname
      const destination = intendedPath || (user.role === 'seller' ? '/seller/application' : '/account')
      navigate(destination, {
        replace: true,
        state: { notice: login ? 'You are signed in.' : 'Your account has been created.' },
      })
    } catch (error) {
      const details = error.response?.data?.error?.details
      setMessage(details?.map((item) => item.message).join(' ') || error.response?.data?.error?.message || 'We could not connect to Medaura. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }
  return <div className="auth-page container"><div className="auth-aside"><span className="auth-mark"><HeartPulse size={25} /></span><span className="eyebrow">YOUR HEALTH, CLOSE TO HOME</span><h1>{login ? 'Welcome back to better local care.' : 'A healthier neighbourhood starts here.'}</h1><p>Discover nearby pharmacies and medical suppliers, all in one easy place.</p><div className="auth-aside-benefits"><span><Check size={15} /> Find local essentials</span><span><Check size={15} /> Compare nearby sellers</span><span><Check size={15} /> Choose pickup or delivery</span></div><Link to="/" className="auth-home-link"><ArrowLeft size={14} /> Return to home</Link></div>
    <div className="auth-form-wrap"><span className="eyebrow">{login ? 'CUSTOMER ACCOUNT' : 'JOIN MEDAURA'}</span><h2>{login ? 'Sign in' : 'Create your account'}</h2><p>{login ? 'Enter your details to continue.' : 'A few details to get started.'}</p><form onSubmit={submit} className="auth-form">{!login && <><label className="form-field"><span>Full name</span><input required autoComplete="name" value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="Your name" /></label><label className="form-field"><span>Phone number</span><input required type="tel" autoComplete="tel" value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="+91 98765 43210" /></label><label className="form-field"><span>Account type</span><select value={form.accountType} onChange={(event) => update('accountType', event.target.value)}><option value="customer">Customer</option><option value="seller">Seller applicant</option></select></label></>}<label className="form-field"><span>Email address</span><input required type="email" autoComplete="email" value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="you@example.com" /></label><label className="form-field"><span>Password</span><input required type="password" autoComplete={login ? 'current-password' : 'new-password'} minLength={login ? 1 : 8} value={form.password} onChange={(event) => update('password', event.target.value)} placeholder={login ? 'Your password' : '8+ characters, upper/lowercase and a number'} /></label>{!login && <label className="form-field"><span>Confirm password</span><input required type="password" autoComplete="new-password" minLength="8" value={form.confirm} onChange={(event) => update('confirm', event.target.value)} placeholder="Re-enter your password" /></label>}<button className="button button-primary full-button" type="submit" disabled={submitting}>{submitting ? 'Please wait…' : login ? 'Sign in' : 'Create account'} <ArrowRight size={16} /></button>{message && <p className="form-message form-error" role="alert">{message}</p>}</form><div className="auth-switch">{login ? <>New to Medaura? <Link to="/register">Create an account</Link></> : <>Already have an account? <Link to="/login">Sign in</Link></>}</div><p className="auth-disclaimer"><ShieldCheck size={14} /> Authentication uses a secure server session cookie.</p></div>
  </div>
}

function ProtectedRoute({ children, roles }) {
  const auth = useAuth()
  const location = useLocation()
  if (auth.loading) return <div className="page-wrap container" role="status">Checking your session…</div>
  if (!auth.user) return <Navigate to="/login" replace state={{ from: location }} />
  if (roles && !roles.includes(auth.user.role)) return <Navigate to="/account" replace />
  return children
}

function AccountPage() {
  const auth = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: auth.user.name, phone: auth.user.phone })
  const [message, setMessage] = useState(location.state?.notice || '')
  const [submitting, setSubmitting] = useState(false)
  async function saveProfile(event) {
    event.preventDefault()
    setSubmitting(true)
    setMessage('')
    try {
      const user = await auth.updateProfile(form)
      setForm({ name: user.name, phone: user.phone })
      setMessage('Your profile has been updated.')
    } catch (error) {
      const details = error.response?.data?.error?.details
      setMessage(details?.map((item) => item.message).join(' ') || error.response?.data?.error?.message || 'Your profile could not be updated.')
    } finally {
      setSubmitting(false)
    }
  }
  async function signOut() {
    try {
      await auth.logout()
      navigate('/', { replace: true })
    } catch (error) {
      setMessage(error.response?.data?.error?.message || 'We could not sign you out. Please try again.')
    }
  }
  return <div className="page-wrap container account-page"><Breadcrumbs items={[{ label: 'Your account' }]} /><div className="page-heading"><div><span className="eyebrow">YOUR MEDAURA ACCOUNT</span><h1>Account details</h1><p>Manage your basic profile information.</p></div><span className="demo-badge"><ShieldCheck size={14} /> {auth.user.role}</span></div><section className="account-panel"><form onSubmit={saveProfile} className="auth-form"><label className="form-field"><span>Full name</span><input required autoComplete="name" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} /></label><label className="form-field"><span>Email address</span><input type="email" value={auth.user.email} readOnly /></label><label className="form-field"><span>Phone number</span><input required type="tel" autoComplete="tel" value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))} /></label><div className="account-actions"><button className="button button-primary" type="submit" disabled={submitting}>{submitting ? 'Saving…' : 'Save changes'}</button>{auth.user.role === 'seller' && <Link className="button button-outline" to="/seller/application">Seller application</Link>}<button className="text-link" type="button" onClick={signOut}>Sign out</button></div>{message && <p className="form-message" role="status">{message}</p>}</form></section></div>
}

function SellerApplicationPage() {
  const location = useLocation()
  const [form, setForm] = useState({
    storeName: '',
    businessType: 'pharmacy',
    ownerName: '',
    businessPhone: '',
    businessEmail: '',
    address: { line1: '', line2: '', city: '', state: '', postalCode: '' },
    latitude: '',
    longitude: '',
    serviceRadius: '10',
    fulfilmentOptions: ['pickup'],
    licenceType: '',
    licenceNumber: '',
    verificationDocument: null,
    rejectionReason: '',
  })
  const [status, setStatus] = useState('')
  const [message, setMessage] = useState(location.state?.notice || '')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    api.get('/sellers/application')
      .then(({ data }) => {
        if (!active) return
        const seller = data.data.seller
        setStatus(seller.verificationStatus)
        if (seller.submitted) {
          setForm({
            storeName: seller.storeName,
            businessType: seller.businessType,
          ownerName: seller.ownerName || '',
          businessPhone: seller.businessPhone || '',
          businessEmail: seller.businessEmail || '',
            address: seller.address,
            latitude: String(seller.location?.latitude ?? ''),
            longitude: String(seller.location?.longitude ?? ''),
            serviceRadius: String(seller.serviceRadius),
            fulfilmentOptions: seller.fulfilmentOptions,
          licenceType: seller.licenceType || '',
          licenceNumber: seller.licenceNumber || '',
          verificationDocument: null,
          rejectionReason: seller.rejectionReason || '',
          })
        }
      })
      .catch((error) => {
        if (active) setMessage(error.response?.data?.error?.message || 'Your application could not be loaded.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  function updateAddress(key, value) {
    setForm((current) => ({ ...current, address: { ...current.address, [key]: value } }))
  }
  function toggleFulfilment(value) {
    setForm((current) => ({
      ...current,
      fulfilmentOptions: current.fulfilmentOptions.includes(value)
        ? current.fulfilmentOptions.filter((option) => option !== value)
        : [...current.fulfilmentOptions, value],
    }))
  }
  async function submitApplication(event) {
    event.preventDefault()
    setSubmitting(true)
    setMessage('')
    try {
      const payload = {
        storeName: form.storeName,
        businessType: form.businessType,
        address: form.address,
        location: { latitude: Number(form.latitude), longitude: Number(form.longitude) },
        serviceRadius: Number(form.serviceRadius),
        fulfilmentOptions: form.fulfilmentOptions,
        ownerName: form.ownerName,
        businessPhone: form.businessPhone,
        businessEmail: form.businessEmail,
        licenceType: form.licenceType,
        licenceNumber: form.licenceNumber,
        ...(form.verificationDocument ? { verificationDocument: form.verificationDocument } : {}),
      }
      const { data } = await api.put('/sellers/application', payload)
      setStatus(data.data.seller.verificationStatus)
      setMessage(data.data.message)
    } catch (error) {
      const details = error.response?.data?.error?.details
      setMessage(details?.map((item) => item.message).join(' ') || error.response?.data?.error?.message || 'Your application could not be submitted.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <div className="page-wrap container" role="status">Loading your seller application…</div>
  return <SellerApplicationForm form={form} setForm={setForm} status={status} message={message} submitting={submitting} updateAddress={updateAddress} toggleFulfilment={toggleFulfilment} submitApplication={submitApplication} />
  return <div className="page-wrap container account-page"><Breadcrumbs items={[{ label: 'Your account', to: '/account' }, { label: 'Seller application' }]} /><div className="page-heading"><div><span className="eyebrow">SELLER ONBOARDING</span><h1>Business application</h1><p>Submit your business details for review. Verification is required before marketplace selling features can be enabled.</p></div><span className="demo-badge"><ShieldCheck size={14} /> {status || 'Not submitted'}</span></div><section className="account-panel"><form onSubmit={submitApplication} className="auth-form"><label className="form-field"><span>Store name</span><input required minLength="2" maxLength="120" value={form.storeName} onChange={(event) => setForm((current) => ({ ...current, storeName: event.target.value }))} /></label><label className="form-field"><span>Business type</span><select value={form.businessType} onChange={(event) => setForm((current) => ({ ...current, businessType: event.target.value }))}><option value="pharmacy">Pharmacy</option><option value="medical-equipment">Medical equipment supplier</option><option value="combined">Combined</option></select></label><label className="form-field"><span>Street address</span><input required value={form.address.line1} onChange={(event) => updateAddress('line1', event.target.value)} /></label><label className="form-field"><span>Address line 2 (optional)</span><input value={form.address.line2} onChange={(event) => updateAddress('line2', event.target.value)} /></label><div className="account-form-grid"><label className="form-field"><span>City</span><input required value={form.address.city} onChange={(event) => updateAddress('city', event.target.value)} /></label><label className="form-field"><span>State</span><input required value={form.address.state} onChange={(event) => updateAddress('state', event.target.value)} /></label><label className="form-field"><span>Postal code</span><input required value={form.address.postalCode} onChange={(event) => updateAddress('postalCode', event.target.value)} /></label><label className="form-field"><span>Service radius (km)</span><input required type="number" min="1" max="100" value={form.serviceRadius} onChange={(event) => setForm((current) => ({ ...current, serviceRadius: event.target.value }))} /></label><label className="form-field"><span>Latitude</span><input required type="number" min="-90" max="90" step="any" value={form.latitude} onChange={(event) => setForm((current) => ({ ...current, latitude: event.target.value }))} /></label><label className="form-field"><span>Longitude</span><input required type="number" min="-180" max="180" step="any" value={form.longitude} onChange={(event) => setForm((current) => ({ ...current, longitude: event.target.value }))} /></label></div><fieldset className="fulfilment-choices"><legend>Fulfilment options</legend><label><input type="checkbox" checked={form.fulfilmentOptions.includes('pickup')} onChange={() => toggleFulfilment('pickup')} /> Pickup</label><label><input type="checkbox" checked={form.fulfilmentOptions.includes('delivery')} onChange={() => toggleFulfilment('delivery')} /> Delivery</label></fieldset><button className="button button-primary" type="submit" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit application'} <ArrowRight size={16} /></button>{message && <p className={`form-message ${status === 'rejected' ? 'form-error' : ''}`} role="status">{message}</p>}</form></section></div>
}

const infoContent = {
  about: { title: 'Care that starts closer to home.', eyebrow: 'ABOUT MEDAURA', text: 'Medaura is a healthcare marketplace concept designed to make it easier to find everyday medicines and medical equipment from neighbourhood sellers.', sections: [['Local care, made easier', 'Discover nearby pharmacies and medical suppliers, compare sample prices, and explore convenient pickup and delivery choices.'], ['Built around clarity', 'We believe finding healthcare essentials should feel clear, considered and human — with practical information at every step.'], ['A frontend demo', 'This experience uses fictional sellers and sample inventory. No orders, payments, or healthcare services are live.']] },
  contact: { title: 'We’re here to help.', eyebrow: 'CONTACT', text: 'Have a question about this Medaura demo? Get in touch through one of these sample contact channels.', sections: [['Email', 'hello@medaura.example'], ['Phone', '+91 80 0000 0000 (demo number)'], ['Hours', 'Monday to Saturday, 9 am – 6 pm (illustrative)']] },
  help: { title: 'How can we help?', eyebrow: 'HELP CENTRE', text: 'A few helpful notes for exploring the Medaura demonstration.', sections: [['How do I find a product?', 'Use search from the home page or browse Medicines and Medical Equipment in the main navigation.'], ['Are the sellers and prices real?', 'No. Marketplace sellers, map locations, availability and pricing are fictional sample data.'], ['Can I complete a purchase?', 'You can place a simulated demo order to preview the customer flow. No payment or real order is created. Account registration and seller applications use the configured Medaura API.']] },
  privacy: { title: 'Your privacy matters.', eyebrow: 'PRIVACY POLICY', text: 'Account details and seller applications are sent to the configured Medaura API and stored in its MongoDB database.', sections: [['Data in this demo', 'Cart contents, a selected neighbourhood and demo orders are stored locally in your browser using localStorage. Account profile details and seller application information are stored by the backend.'], ['Authentication and payments', 'Authentication uses an HTTP-only session cookie. Never use a production password in a local or demo environment. Payment methods are illustrative only and no payment details are sent.'], ['Clear local demo data', 'You can clear the Medaura cart, location and sample order entries from your browser local storage. Account data must be managed through the configured backend.']] },
  terms: { title: 'A clear note about this demo.', eyebrow: 'TERMS & CONDITIONS', text: 'Medaura combines a working account backend with an illustrative healthcare marketplace frontend.', sections: [['Sample marketplace data', 'Product listings, marketplace sellers, prices, locations, availability, order tracking and delivery details are fictional and are not an offer to sell.'], ['Not medical advice', 'Information shown is for interface demonstration only and does not replace professional medical advice.'], ['No real transactions', 'Checkout, payment choices and order tracking are simulated. Account registration and seller application data are processed by the configured backend; no real payment or order is processed.']] },
}

function InformationPage() {
  const { infoPage } = useParams()
  const data = infoContent[infoPage]
  if (!data) return <NotFoundPage />
  const Icon = infoPage === 'contact' ? Phone : infoPage === 'help' ? CircleHelp : infoPage === 'privacy' ? Shield : infoPage === 'terms' ? FileText : Info
  return <div className="page-wrap container info-page"><Breadcrumbs items={[{ label: data.eyebrow.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()) }]} /><section className="info-hero"><span className="info-icon"><Icon size={23} /></span><span className="eyebrow">{data.eyebrow}</span><h1>{data.title}</h1><p>{data.text}</p></section><div className="info-sections">{data.sections.map(([title, text]) => <article key={title}><span className="info-section-icon"><Check size={16} /></span><div><h2>{title}</h2><p>{text}</p></div></article>)}</div><div className="info-bottom"><Link className="button button-primary" to="/products">Explore products <ArrowRight size={16} /></Link><Link className="text-link" to="/contact">Get in touch <ArrowRight size={15} /></Link></div></div>
}

function NotFoundPage() {
  return <div className="not-found container"><span className="not-found-code">404</span><span className="eyebrow">PAGE NOT FOUND</span><h1>Looks like this page took a detour.</h1><p>The page you’re looking for may have moved or is not part of this demo.</p><Link to="/" className="button button-primary"><ArrowLeft size={16} /> Back to home</Link></div>
}

export default function App() {
  return <BrowserRouter><AuthProvider><CartProvider><AppLayout /></CartProvider></AuthProvider></BrowserRouter>
}
