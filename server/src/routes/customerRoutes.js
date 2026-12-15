import { Router } from 'express'
import { requireAuth } from '../middleware/authMiddleware.js'
import { requireRoles } from '../middleware/roleMiddleware.js'
import { toPublicUser } from '../utils/publicUser.js'

const router = Router()

router.get('/me', requireAuth, requireRoles('customer'), (req, res) => {
  res.status(200).json({ success: true, data: { user: toPublicUser(req.user) } })
})

export default router
