import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, ArrowLeft, Building2, Check, ChevronLeft, ChevronRight, Clock3, FileText, Search, ShieldCheck, X } from 'lucide-react'
import { api } from '../services/api'

const tabs = [['ALL', 'All'], ['PENDING', 'Pending'], ['APPROVED', 'Approved'], ['REJECTED', 'Rejected']]
const statusLabels = { PENDING: 'Pending review', APPROVED: 'Approved', REJECTED: 'Rejected', NOT_SUBMITTED: 'Not submitted' }
const categoryLabels = { pharmacy: 'Pharmacy', 'medical-equipment': 'Medical equipment', combined: 'Pharmacy and equipment' }

function errorMessage(error, fallback) {
  return error.response?.data?.error?.details?.map((item) => item.message).join(' ') || error.response?.data?.error?.message || fallback
}

function StatusPill({ status }) {
  return <span className={`admin-status-pill admin-status-${status.toLowerCase()}`}><span />{statusLabels[status] || status}</span>
}

function Metric({ label, value, tone }) {
  return <article className={`admin-metric ${tone}`}><span>{label}</span><strong>{value ?? '—'}</strong></article>
}

function DetailField({ label, children }) {
  return <div className="admin-detail-field"><span>{label}</span><strong>{children || 'Not provided'}</strong></div>
}

export function AdminDashboard() {
  const [applications, setApplications] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [overview, setOverview] = useState({ ALL: 0, PENDING: 0, APPROVED: 0, REJECTED: 0, recent: [] })
  const [status, setStatus] = useState('ALL'); const [searchInput, setSearchInput] = useState(''); const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(''); const [detail, setDetail] = useState(null); const [detailLoading, setDetailLoading] = useState(false); const [detailError, setDetailError] = useState('')
  const [loading, setLoading] = useState(true); const [listError, setListError] = useState(''); const [feedback, setFeedback] = useState(''); const [actionError, setActionError] = useState('')
  const [dialog, setDialog] = useState(null); const [rejectionReason, setRejectionReason] = useState(''); const [submitting, setSubmitting] = useState(false)

  async function loadOverview() {
    const statuses = ['PENDING', 'APPROVED', 'REJECTED']
    const responses = await Promise.all([api.get('/admin/seller-applications', { params: { limit: 5, sort: 'desc' } }), ...statuses.map((item) => api.get('/admin/seller-applications', { params: { status: item, limit: 1 } }))])
    const counts = Object.fromEntries(statuses.map((item, index) => [item, responses[index + 1].data.data.pagination.total]))
    setOverview({ ALL: responses[0].data.data.pagination.total, ...counts, recent: responses[0].data.data.applications })
  }
  const loadApplications = useCallback(async (page = 1) => {
    setLoading(true); setListError('')
    try { const { data } = await api.get('/admin/seller-applications', { params: { status: status === 'ALL' ? undefined : status, search: search || undefined, page, limit: 8, sort: 'desc' } }); setApplications(data.data.applications); setPagination(data.data.pagination) } catch (error) { setListError(errorMessage(error, 'Applications could not be loaded.')) } finally { setLoading(false) }
  }, [search, status])
  async function loadDetail(applicationId) {
    setSelectedId(applicationId); setDetail(null); setDetailError(''); setDetailLoading(true)
    try { const { data } = await api.get(`/admin/seller-applications/${applicationId}`); setDetail(data.data.application) } catch (error) { setDetailError(errorMessage(error, 'Application details could not be loaded.')) } finally { setDetailLoading(false) }
  }
  async function refreshAll() { await Promise.all([loadApplications(pagination.page), loadOverview()]); if (selectedId) await loadDetail(selectedId) }
  useEffect(() => { Promise.all([loadApplications(), loadOverview()]).catch(() => {}) }, [loadApplications])
  const recent = useMemo(() => overview.recent.slice(0, 5), [overview.recent])

  function chooseTab(nextStatus) { setStatus(nextStatus); setSelectedId(''); setDetail(null) }
  function submitSearch(event) { event.preventDefault(); setSearch(searchInput.trim()) }
  function openApproval() { setActionError(''); setDialog({ type: 'approve' }) }
  function openRejection() { setActionError(''); setRejectionReason(''); setDialog({ type: 'reject' }) }
  async function submitDecision() {
    if (!detail) return
    if (dialog.type === 'reject' && rejectionReason.trim().length < 3) { setActionError('Please provide a meaningful rejection reason.'); return }
    setSubmitting(true); setActionError('')
    try {
      const endpoint = `/admin/seller-applications/${detail.id}/${dialog.type}`
      await api.patch(endpoint, dialog.type === 'reject' ? { reason: rejectionReason.trim() } : {})
      setDialog(null); setFeedback(dialog.type === 'approve' ? 'Application approved successfully.' : 'Application rejected and feedback saved.')
      await refreshAll()
    } catch (error) { setActionError(errorMessage(error, 'The application could not be updated.')) } finally { setSubmitting(false) }
  }

  return <div className="page-wrap container admin-dashboard"><div className="page-heading admin-heading"><div><span className="eyebrow">MEDAURA ADMINISTRATION</span><h1>Seller verification</h1><p>Review seller applications and keep marketplace access grounded in verified business information.</p></div><span className="admin-secure-badge"><ShieldCheck size={14} /> Admin only</span></div>
    {feedback && <p className="form-message" role="status">{feedback}<button className="admin-feedback-close" aria-label="Dismiss message" onClick={() => setFeedback('')}><X size={14} /></button></p>}
    <section className="admin-metrics"><Metric label="Total applications" value={overview.ALL} tone="navy" /><Metric label="Pending review" value={overview.PENDING} tone="orange" /><Metric label="Approved" value={overview.APPROVED} tone="teal" /><Metric label="Rejected" value={overview.REJECTED} tone="red" /></section>
    <section className="admin-recent-panel"><div className="admin-section-heading"><div><span className="eyebrow">LATEST SUBMISSIONS</span><h2>Recent seller applications</h2></div><span className="admin-data-note"><Clock3 size={14} /> Sorted by submission date</span></div>{recent.length ? <div className="admin-recent-list">{recent.map((application) => <button className="admin-recent-row" key={application.id} onClick={() => loadDetail(application.id)}><span className="admin-recent-icon"><Building2 size={16} /></span><span><strong>{application.storeName || 'Unnamed business'}</strong><small>{application.ownerName || 'Owner not provided'} · {application.businessType ? categoryLabels[application.businessType] : 'Business type not provided'}</small></span><StatusPill status={application.verificationStatus} /><ChevronRight size={16} /></button>)}</div> : <p className="admin-muted">No seller applications have been submitted yet.</p>}</section>
    <section className="admin-applications-panel"><div className="admin-section-heading admin-applications-heading"><div><span className="eyebrow">APPLICATION QUEUE</span><h2>Seller applications</h2></div><form className="admin-search" onSubmit={submitSearch}><Search size={16} /><input aria-label="Search seller applications" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search store, owner or email" /><button type="submit">Search</button></form></div><div className="admin-tabs" role="tablist" aria-label="Filter applications">{tabs.map(([value, label]) => <button key={value} role="tab" aria-selected={status === value} className={status === value ? 'active' : ''} onClick={() => chooseTab(value)}>{label}<span>{overview[value]}</span></button>)}</div>{listError && <p className="form-message form-error" role="alert">{listError}</p>}{loading ? <div className="admin-loading" role="status">Loading applications…</div> : applications.length ? <div className="admin-application-list">{applications.map((application) => <button className={`admin-application-row ${selectedId === application.id ? 'selected' : ''}`} key={application.id} onClick={() => loadDetail(application.id)}><span className="admin-application-main"><span className="admin-recent-icon"><Building2 size={16} /></span><span><strong>{application.storeName || 'Unnamed business'}</strong><small>{application.ownerName || 'Owner not provided'} · {application.businessEmail || 'Email not provided'}</small></span></span><span className="admin-application-type">{categoryLabels[application.businessType] || application.businessType || 'Not provided'}</span><span className="admin-application-date">{application.applicationSubmittedAt ? new Date(application.applicationSubmittedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not submitted'}</span><StatusPill status={application.verificationStatus} /><ChevronRight size={16} /></button>)}</div> : <div className="empty-results admin-empty"><FileText size={27} /><h2>No applications found</h2><p>Try another status or search term.</p></div>}{pagination.pages > 1 && <div className="admin-pagination"><button disabled={pagination.page <= 1} aria-label="Previous page" onClick={() => loadApplications(pagination.page - 1)}><ChevronLeft size={16} /></button><span>Page {pagination.page} of {pagination.pages}</span><button disabled={pagination.page >= pagination.pages} aria-label="Next page" onClick={() => loadApplications(pagination.page + 1)}><ChevronRight size={16} /></button></div>}</section>
    {selectedId && <aside className="admin-detail-panel" aria-labelledby="admin-detail-title"><div className="admin-detail-top"><button className="admin-back-button" onClick={() => { setSelectedId(''); setDetail(null) }}><ArrowLeft size={15} /> Back to applications</button><button className="icon-button" aria-label="Close application details" onClick={() => { setSelectedId(''); setDetail(null) }}><X size={18} /></button></div>{detailLoading ? <div className="admin-loading">Loading application details…</div> : detailError ? <p className="form-message form-error" role="alert">{detailError}</p> : detail && <><div className="admin-detail-heading"><div><span className="eyebrow">APPLICATION DETAILS</span><h2 id="admin-detail-title">{detail.storeName || 'Unnamed business'}</h2><p>{detail.businessEmail || 'Business email not provided'}</p></div><StatusPill status={detail.verificationStatus} /></div><div className="admin-detail-grid"><DetailField label="Owner">{detail.ownerName}</DetailField><DetailField label="Business type">{categoryLabels[detail.businessType] || detail.businessType}</DetailField><DetailField label="Business phone">{detail.businessPhone}</DetailField><DetailField label="Licence type">{detail.licenceType}</DetailField><DetailField label="Licence number">{detail.licenceNumber}</DetailField><DetailField label="Submitted">{detail.applicationSubmittedAt ? new Date(detail.applicationSubmittedAt).toLocaleString('en-IN') : 'Not submitted'}</DetailField></div><div className="admin-detail-block"><span className="admin-detail-label">Business address</span><p>{detail.address?.line1}{detail.address?.line2 && `, ${detail.address.line2}`}<br />{detail.address?.city}, {detail.address?.state} {detail.address?.postalCode}</p></div><div className="admin-detail-block"><span className="admin-detail-label">Fulfilment options</span><p>{detail.fulfilmentOptions?.length ? detail.fulfilmentOptions.join(' · ') : 'No options provided'}</p></div><div className="admin-document-note"><FileText size={17} /><span><strong>{detail.verificationDocument?.available ? 'Verification document metadata received' : 'No verification document submitted'}</strong><small>{detail.verificationDocument?.available ? 'The document file is not available in this environment. Only metadata can be reviewed.' : 'There is no document metadata attached to this application.'}</small></span></div>{detail.rejectionReason && <div className="admin-rejection-note"><span>REJECTION REASON</span><p>{detail.rejectionReason}</p></div>}{detail.verificationStatus === 'PENDING' && <div className="admin-decision-actions"><button className="button button-primary" onClick={openApproval}><Check size={15} /> Approve application</button><button className="button button-outline admin-reject-button" onClick={openRejection}>Reject application</button></div>}</>}
    </aside>}
    {dialog && detail && <div className="modal-backdrop" role="presentation"><section className="admin-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="decision-title"><button className="modal-close icon-button" aria-label="Close confirmation" onClick={() => setDialog(null)}><X size={18} /></button><span className={`admin-dialog-icon ${dialog.type}`}><AlertCircle size={20} /></span><h2 id="decision-title">{dialog.type === 'approve' ? 'Approve this application?' : 'Reject this application?'}</h2><p>{dialog.type === 'approve' ? `You are approving ${detail.storeName || 'this seller'}. Their approved status will allow inventory management.` : `Tell ${detail.storeName || 'the seller'} what needs to be updated before resubmission.`}</p>{dialog.type === 'reject' && <label className="form-field"><span>Rejection reason</span><textarea required minLength="3" rows="4" value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} placeholder="Explain what the seller should update…" /></label>}{actionError && <p className="form-message form-error" role="alert">{actionError}</p>}<div className="admin-dialog-actions"><button className="button button-outline" onClick={() => setDialog(null)}>Cancel</button><button className={`button ${dialog.type === 'approve' ? 'button-primary' : 'admin-danger-button'}`} disabled={submitting} onClick={submitDecision}>{submitting ? 'Saving…' : dialog.type === 'approve' ? 'Confirm approval' : 'Confirm rejection'}</button></div></section></div>}
  </div>
}
