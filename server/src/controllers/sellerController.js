import { Seller } from '../models/Seller.js'

const legacyStatusMap = { pending: 'PENDING', verified: 'APPROVED', rejected: 'REJECTED' }
const acceptedDocumentTypes = new Set(['application/pdf', 'image/jpeg', 'image/png'])

function applicationStatus(value) {
  return legacyStatusMap[value] || value || 'NOT_SUBMITTED'
}

function publicApplication(seller) {
  const coordinates = seller.location?.coordinates
  return {
    id: seller._id.toString(), storeName: seller.storeName, businessType: seller.businessType,
    ownerName: seller.ownerName, businessPhone: seller.businessPhone, businessEmail: seller.businessEmail,
    address: seller.address,
    location: coordinates?.length === 2 ? { longitude: coordinates[0], latitude: coordinates[1] } : null,
    serviceRadius: seller.serviceRadius, fulfilmentOptions: seller.fulfilmentOptions,
    licenceType: seller.licenceType, licenceNumber: seller.licenceNumber,
    hasVerificationDocument: Boolean(seller.verificationDocument?.originalName),
    verificationStatus: applicationStatus(seller.verificationStatus), submitted: Boolean(seller.applicationSubmittedAt),
    applicationSubmittedAt: seller.applicationSubmittedAt, adminReviewedAt: seller.adminReviewedAt,
    rejectionReason: seller.rejectionReason, createdAt: seller.createdAt, updatedAt: seller.updatedAt,
  }
}

export async function getApplication(req, res) {
  const seller = await Seller.findOne({ userId: req.user._id })
  if (!seller) {
    res.status(404).json({ success: false, error: { code: 'SELLER_PROFILE_NOT_FOUND', message: 'Your seller profile could not be found.' } })
    return
  }
  res.status(200).json({ success: true, data: { seller: publicApplication(seller) } })
}

export async function submitApplication(req, res) {
  const { location, verificationDocument, ...application } = req.validatedBody
  const current = await Seller.findOne({ userId: req.user._id })
  if (!current) {
    res.status(404).json({ success: false, error: { code: 'SELLER_PROFILE_NOT_FOUND', message: 'Your seller profile could not be found.' } })
    return
  }
  if (applicationStatus(current.verificationStatus) === 'APPROVED') {
    res.status(409).json({ success: false, error: { code: 'APPLICATION_ALREADY_APPROVED', message: 'An approved application cannot be edited.' } })
    return
  }
  if (verificationDocument && !acceptedDocumentTypes.has(verificationDocument.contentType)) {
    res.status(400).json({ success: false, error: { code: 'DOCUMENT_TYPE_NOT_ALLOWED', message: 'Upload a PDF, JPG, or PNG document.' } })
    return
  }
  const seller = await Seller.findOneAndUpdate(
    { userId: req.user._id },
    { $set: {
      ...application,
      ...(verificationDocument ? { verificationDocument: { ...verificationDocument, uploadedAt: new Date() } } : {}),
      location: { type: 'Point', coordinates: [location.longitude, location.latitude] },
      verificationStatus: 'PENDING', applicationSubmittedAt: new Date(), adminReviewedAt: null, rejectionReason: '',
    } },
    { returnDocument: 'after', runValidators: true },
  )
  res.status(200).json({ success: true, data: { seller: publicApplication(seller), message: 'Your application was submitted and is pending review.' } })
}
