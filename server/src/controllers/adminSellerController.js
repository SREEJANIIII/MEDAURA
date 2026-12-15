import { Seller } from '../models/Seller.js'

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function documentMetadata(seller) {
  const document = seller.verificationDocument
  return {
    available: Boolean(document?.originalName),
    metadataOnly: true,
    originalName: document?.originalName || null,
    contentType: document?.contentType || null,
    size: document?.size || 0,
    uploadedAt: document?.uploadedAt || null,
  }
}

function applicationView(seller) {
  const coordinates = seller.location?.coordinates
  return {
    id: seller._id.toString(),
    storeName: seller.storeName,
    ownerName: seller.ownerName,
    businessType: seller.businessType,
    businessPhone: seller.businessPhone,
    businessEmail: seller.businessEmail,
    address: seller.address,
    location: coordinates?.length === 2 ? { longitude: coordinates[0], latitude: coordinates[1] } : null,
    serviceRadius: seller.serviceRadius,
    fulfilmentOptions: seller.fulfilmentOptions,
    licenceType: seller.licenceType,
    licenceNumber: seller.licenceNumber,
    applicationSubmittedAt: seller.applicationSubmittedAt,
    verificationStatus: seller.verificationStatus,
    adminReviewedAt: seller.adminReviewedAt,
    rejectionReason: seller.rejectionReason,
    verificationDocument: documentMetadata(seller),
    createdAt: seller.createdAt,
    updatedAt: seller.updatedAt,
  }
}

function missingApplication(res) {
  return res.status(404).json({ success: false, error: { code: 'SELLER_APPLICATION_NOT_FOUND', message: 'Seller application not found.' } })
}

export async function listSellerApplications(req, res) {
  const { status, search, page, limit, sort } = req.validatedQuery
  const filter = {}
  if (status) filter.verificationStatus = status
  if (search) {
    const expression = { $regex: escapeRegex(search), $options: 'i' }
    filter.$or = [{ storeName: expression }, { ownerName: expression }, { businessEmail: expression }]
  }
  const sortDirection = sort === 'asc' ? 1 : -1
  const [applications, total] = await Promise.all([
    Seller.find(filter).sort({ applicationSubmittedAt: sortDirection, createdAt: sortDirection }).skip((page - 1) * limit).limit(limit).lean(),
    Seller.countDocuments(filter),
  ])
  res.json({ success: true, data: { applications: applications.map(applicationView), pagination: { page, limit, total, pages: Math.ceil(total / limit) } } })
}

export async function getSellerApplication(req, res) {
  const seller = await Seller.findById(req.validatedParams.applicationId)
  if (!seller) return missingApplication(res)
  res.json({ success: true, data: { application: applicationView(seller) } })
}

export async function approveSellerApplication(req, res) {
  const applicationId = req.validatedParams.applicationId
  const seller = await Seller.findOneAndUpdate(
    { _id: applicationId, verificationStatus: 'PENDING' },
    { $set: { verificationStatus: 'APPROVED', adminReviewedAt: new Date(), rejectionReason: '' } },
    { returnDocument: 'after', runValidators: true },
  )
  if (seller) return res.json({ success: true, data: { application: applicationView(seller) } })
  const existing = await Seller.findById(applicationId).select('verificationStatus')
  if (!existing) return missingApplication(res)
  const code = existing.verificationStatus === 'APPROVED' ? 'APPLICATION_ALREADY_APPROVED' : 'APPLICATION_NOT_PENDING'
  return res.status(409).json({ success: false, error: { code, message: existing.verificationStatus === 'APPROVED' ? 'This application is already approved.' : 'Only pending applications can be approved.' } })
}

export async function rejectSellerApplication(req, res) {
  const applicationId = req.validatedParams.applicationId
  const seller = await Seller.findOneAndUpdate(
    { _id: applicationId, verificationStatus: 'PENDING' },
    { $set: { verificationStatus: 'REJECTED', adminReviewedAt: new Date(), rejectionReason: req.validatedBody.reason } },
    { returnDocument: 'after', runValidators: true },
  )
  if (seller) return res.json({ success: true, data: { application: applicationView(seller) } })
  const existing = await Seller.findById(applicationId).select('verificationStatus')
  if (!existing) return missingApplication(res)
  return res.status(409).json({ success: false, error: { code: existing.verificationStatus === 'APPROVED' ? 'APPLICATION_ALREADY_APPROVED' : 'APPLICATION_NOT_PENDING', message: 'Only pending applications can be rejected.' } })
}
