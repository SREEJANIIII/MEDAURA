import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, ArrowLeft, Check, ChevronLeft, ChevronRight, Clock3, Package, Search, Store, Truck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../services/api'

const statuses = ['PLACED', 'ACCEPTED', 'PROCESSING', 'READY_FOR_PICKUP', 'DISPATCHED', 'DELIVERED', 'REJECTED', 'CANCELLED']
const labels = { PLACED: 'New', ACCEPTED: 'Accepted', PROCESSING: 'Processing', READY_FOR_PICKUP: 'Ready for pickup', DISPATCHED: 'Dispatched', DELIVERED: 'Delivered', REJECTED: 'Rejected', CANCELLED: 'Cancelled' }
const nextStatus = (order) => {
  const choices = { PLACED: ['ACCEPTED', 'REJECTED', 'CANCELLED'], ACCEPTED: ['PROCESSING', 'CANCELLED'], PROCESSING: [order.fulfilmentType === 'PICKUP' ? 'READY_FOR_PICKUP' : 'DISPATCHED', 'CANCELLED'], READY_FOR_PICKUP: ['DELIVERED', 'CANCELLED'], DISPATCHED: ['DELIVERED'], REJECTED: [], DELIVERED: [], CANCELLED: [] }
  return choices[order.orderStatus] || []
}
const money = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN')}`
const dateText = (value) => value ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : 'Date unavailable'
const errorText = (error) => error.response?.data?.error?.message || 'Orders could not be loaded. Please try again.'

function StatusBadge({ status }) { return <span className={`seller-order-status status-${String(status || '').toLowerCase()}`}>{labels[status] || status}</span> }
function OrderSummary({ orders, pagination }) {
  const counts = useMemo(() => statuses.map((status) => [status, orders.filter((order) => order.orderStatus === status).length]), [orders])
  return <section className="seller-orders-overview" aria-label="Order overview">
    <article className="seller-orders-total"><span>Orders on this page</span><strong>{orders.length}</strong><small>{pagination?.total ?? orders.length} total orders</small></article>
    {counts.map(([status, count]) => <article className={`seller-order-metric metric-${status.toLowerCase()}`} key={status}><span><StatusBadge status={status} /><small> this page</small></span><strong>{count}</strong></article>)}
  </section>
}

function OrderDetail({ order, updating, feedback, onUpdate }) {
  const choices = nextStatus(order)
  const update = async (status) => {
    if (['REJECTED', 'CANCELLED'].includes(status) && !window.confirm(`${status === 'REJECTED' ? 'Reject' : 'Cancel'} order ${order.id}? This cannot be undone.`)) return
    await onUpdate(status)
  }
  return <>
    <div className="seller-order-detail-heading"><Link className="seller-orders-back" to="/seller/orders"><ArrowLeft size={16} /> All orders</Link><div className="page-heading"><div><span className="eyebrow">ORDER DETAILS</span><h1>Order {order.id}</h1><p>Placed {dateText(order.createdAt)}</p></div><StatusBadge status={order.orderStatus} /></div></div>
    {feedback && <p className="form-message" role="status">{feedback}</p>}
    <div className="seller-order-detail-layout">
      <section className="seller-order-items"><h2><Package size={18} /> Ordered products <span>{order.items?.length || 0} item{order.items?.length === 1 ? '' : 's'}</span></h2>
        {(order.items || []).map((item, index) => <article className="seller-order-item" key={`${item.inventory || item.productNameSnapshot}-${index}`}><div><strong>{item.productNameSnapshot || 'Product'}</strong><small>Quantity {item.quantity} · Unit price {money(item.unitPriceSnapshot)}</small></div><strong>{money(item.subtotal ?? Number(item.unitPriceSnapshot) * Number(item.quantity))}</strong></article>)}
        <div className="seller-order-totals"><div><span>Subtotal</span><strong>{money((order.items || []).reduce((sum, item) => sum + Number(item.subtotal ?? Number(item.unitPriceSnapshot) * Number(item.quantity)), 0))}</strong></div><div className="seller-order-grand-total"><span>Total</span><strong>{money(order.totalAmount)}</strong></div></div>
      </section>
      <aside className="seller-order-info"><h2>Fulfilment & payment</h2><div className="seller-order-info-block"><span>FULFILMENT</span><strong>{order.fulfilmentType === 'PICKUP' ? <><Store size={15} /> Pickup</> : <><Truck size={15} /> Delivery</>}</strong>{order.fulfilmentType === 'DELIVERY' && order.deliveryAddress && <small>{[order.deliveryAddress.name, order.deliveryAddress.line, order.deliveryAddress.city, order.deliveryAddress.pin].filter(Boolean).join(', ')}</small>}{order.contactPhone && (order.fulfilmentType === 'DELIVERY' || order.orderStatus === 'READY_FOR_PICKUP') && <small>Customer contact: <a href={`tel:${order.contactPhone}`}>{order.contactPhone}</a></small>}</div><div className="seller-order-info-block"><span>PAYMENT</span><strong>{String(order.paymentMethod || '').replaceAll('_', ' ')}</strong><small>Status: {order.paymentStatus}</small></div><div className="seller-order-info-block"><span>ORDER STATUS</span><StatusBadge status={order.orderStatus} /></div></aside>
    </div>
    {choices.length > 0 && <section className="seller-order-actions"><div><h2>Next actions</h2><p>Available actions follow the order’s current status and fulfilment method.</p></div><div>{choices.map((status) => <button key={status} className={`button ${['REJECTED', 'CANCELLED'].includes(status) ? 'button-outline seller-order-danger' : 'button-primary'}`} disabled={updating} onClick={() => update(status)}>{updating ? 'Updating…' : (status === 'READY_FOR_PICKUP' ? 'Mark ready for pickup' : status === 'DISPATCHED' ? 'Mark dispatched' : status === 'DELIVERED' ? 'Mark delivered' : status === 'PROCESSING' ? 'Start processing' : status === 'ACCEPTED' ? 'Accept order' : status === 'REJECTED' ? 'Reject order' : 'Cancel order')} {status === 'ACCEPTED' && <Check size={15} />}</button>)}</div></section>}
  </>
}

export function SellerOrders() {
  const { orderId } = useParams()
  const [orders, setOrders] = useState([]); const [pagination, setPagination] = useState(null); const [page, setPage] = useState(1); const [filter, setFilter] = useState('ALL'); const [search, setSearch] = useState('')
  const [detail, setDetail] = useState(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [updating, setUpdating] = useState(false); const [feedback, setFeedback] = useState('')
  const loadList = useCallback(async () => { setLoading(true); setError(''); try { const { data } = await api.get('/sellers/orders', { params: { page, limit: 20 } }); setOrders(data.data.orders || []); setPagination(data.data.pagination || null) } catch (requestError) { setError(errorText(requestError)) } finally { setLoading(false) } }, [page])
  const loadDetail = useCallback(async () => { if (!orderId) return; setLoading(true); setError(''); setFeedback(''); try { const { data } = await api.get(`/sellers/orders/${orderId}`); setDetail(data.data.order) } catch (requestError) { setDetail(null); setError(errorText(requestError)) } finally { setLoading(false) } }, [orderId])
  useEffect(() => { if (orderId) loadDetail(); else loadList() }, [orderId, loadDetail, loadList])
  async function updateOrderStatus(status) {
    if (updating) return
    setUpdating(true); setFeedback('')
    try {
      await api.patch(`/sellers/orders/${detail.id}/status`, { status })
      setFeedback(`Order status updated to ${labels[status] || status}.`)
      try { const { data } = await api.get(`/sellers/orders/${detail.id}`); setDetail(data.data.order) }
      catch { setFeedback(`Order status updated to ${labels[status] || status}, but refreshed details could not be loaded. Please reload this order.`) }
      await loadList()
    } catch (requestError) { setFeedback(errorText(requestError)) } finally { setUpdating(false) }
  }
  const filteredOrders = useMemo(() => orders.filter((order) => (filter === 'ALL' || order.orderStatus === filter) && order.id.toLowerCase().includes(search.trim().toLowerCase())), [orders, filter, search])
  if (orderId) {
    if (loading) return <div className="page-wrap container seller-orders-page" role="status">Loading order…</div>
    if (error || !detail) return <div className="page-wrap container seller-orders-page"><div className="empty-results"><AlertCircle size={27} /><h2>Order unavailable</h2><p>{error || 'This order could not be found.'}</p><button className="button button-outline" onClick={loadDetail}>Try again</button><Link className="button button-outline" to="/seller/orders">Back to orders</Link></div></div>
    return <div className="page-wrap container seller-orders-page"><OrderDetail order={detail} updating={updating} feedback={feedback} onUpdate={updateOrderStatus} /></div>
  }
  return <div className="page-wrap container seller-orders-page">
    <Link className="seller-orders-back" to="/seller/dashboard"><ArrowLeft size={16} /> Seller dashboard</Link>
    <div className="page-heading seller-orders-heading"><div><span className="eyebrow">SELLER WORKSPACE</span><h1>Order management</h1><p>Review and fulfil orders placed with your store.</p></div></div>
    <OrderSummary orders={orders} pagination={pagination} />
    <section className="seller-orders-panel"><div className="seller-orders-toolbar"><label className="seller-search"><Search size={16} /><input aria-label="Search order ID" placeholder="Search order ID" value={search} onChange={(event) => setSearch(event.target.value)} /></label><label className="seller-order-filter">Status<select aria-label="Filter orders by status" value={filter} onChange={(event) => setFilter(event.target.value)}><option value="ALL">All statuses</option>{statuses.map((status) => <option key={status} value={status}>{labels[status]}</option>)}</select></label><span>{pagination?.total ?? orders.length} orders</span></div>
      {loading ? <div className="seller-orders-loading" role="status"><span /> Loading orders…</div> : error ? <div className="empty-results"><AlertCircle size={27} /><h2>Orders unavailable</h2><p>{error}</p><button className="button button-outline" onClick={loadList}>Try again</button></div> : (
        filteredOrders.length ? <>
          <div className="seller-order-list">{filteredOrders.map((order) => <Link to={`/seller/orders/${order.id}`} className="seller-order-row" key={order.id}><div className="seller-order-id"><span>ORDER ID</span><strong>{order.id}</strong><small>{dateText(order.createdAt)}</small></div><div className="seller-order-row-products"><strong>{order.items?.length === 1 ? order.items[0].productNameSnapshot : `${order.items?.length || 0} products`}</strong><small>{order.items?.length || 0} line item{order.items?.length === 1 ? '' : 's'}</small></div><span className="seller-order-fulfilment">{order.fulfilmentType === 'PICKUP' ? <><Store size={15} /> Pickup</> : <><Truck size={15} /> Delivery</>}</span><StatusBadge status={order.orderStatus} /><strong className="seller-order-amount">{money(order.totalAmount)}</strong><ChevronRight size={17} /></Link>)}</div>
          {pagination?.pages > 1 && <div className="commerce-pagination"><button className="button button-outline" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}><ChevronLeft size={15} /> Previous</button><span>Page {pagination.page} of {pagination.pages}</span><button className="button button-outline" disabled={page >= pagination.pages || loading} onClick={() => setPage((value) => value + 1)}>Next <ChevronRight size={15} /></button></div>}
        </> : <div className="empty-results"><Clock3 size={27} /><h2>{orders.length ? 'No matching orders' : 'No orders yet'}</h2><p>{orders.length ? 'Try changing your order search or status filter.' : 'Orders placed with your store will appear here.'}</p></div>
      )}
    </section>
  </div>
}
