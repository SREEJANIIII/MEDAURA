import { Router } from 'express'
import { requireAuth } from '../middleware/authMiddleware.js'
import { requireRoles } from '../middleware/roleMiddleware.js'
import { toPublicUser } from '../utils/publicUser.js'
import { approveSellerApplication, getSellerApplication, listSellerApplications, rejectSellerApplication } from '../controllers/adminSellerController.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { rejectSellerApplicationSchema, sellerApplicationIdSchema, sellerApplicationQuerySchema } from '../validators/adminValidator.js'

const router = Router()

router.get('/me', requireAuth, requireRoles('admin'), (req, res) => {
  res.status(200).json({ success: true, data: { user: toPublicUser(req.user) } })
})

router.use(requireAuth, requireRoles('admin'))
router.get('/seller-applications', validateRequest(sellerApplicationQuerySchema, 'query'), listSellerApplications)
router.get('/seller-applications/:applicationId', validateRequest(sellerApplicationIdSchema, 'params'), getSellerApplication)
router.patch('/seller-applications/:applicationId/approve', validateRequest(sellerApplicationIdSchema, 'params'), approveSellerApplication)
router.patch('/seller-applications/:applicationId/reject', validateRequest(sellerApplicationIdSchema, 'params'), validateRequest(rejectSellerApplicationSchema), rejectSellerApplication)

export default router
