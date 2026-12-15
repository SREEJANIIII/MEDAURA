import { Router } from 'express'
import { getApplication, submitApplication } from '../controllers/sellerController.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { requireRoles } from '../middleware/roleMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { sellerApplicationSchema } from '../validators/authValidator.js'
import { getSellerOrder, listSellerOrders, updateSellerOrderStatus } from '../controllers/orderController.js'
import { orderIdSchema, orderQuerySchema, orderStatusSchema } from '../validators/marketplaceValidator.js'

const router = Router()

router.use(requireAuth, requireRoles('seller'))
router.get('/application', getApplication)
router.put('/application', validateRequest(sellerApplicationSchema), submitApplication)
router.get('/orders', validateRequest(orderQuerySchema, 'query'), listSellerOrders)
router.get('/orders/:orderId', validateRequest(orderIdSchema, 'params'), getSellerOrder)
router.patch('/orders/:orderId/status', validateRequest(orderIdSchema, 'params'), validateRequest(orderStatusSchema), updateSellerOrderStatus)

export default router
