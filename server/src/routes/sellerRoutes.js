import { Router } from 'express'
import { getApplication, submitApplication } from '../controllers/sellerController.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { requireRoles } from '../middleware/roleMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { sellerApplicationSchema } from '../validators/authValidator.js'

const router = Router()

router.use(requireAuth, requireRoles('seller'))
router.get('/application', getApplication)
router.put('/application', validateRequest(sellerApplicationSchema), submitApplication)

export default router
