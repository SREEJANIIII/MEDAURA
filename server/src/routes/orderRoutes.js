import { Router } from 'express'
import { createOrder, getCustomerOrder, listCustomerOrders } from '../controllers/orderController.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { requireRoles } from '../middleware/roleMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { createOrderSchema, orderIdSchema, orderQuerySchema } from '../validators/marketplaceValidator.js'
const router = Router()
router.use(requireAuth, requireRoles('customer'))
router.post('/', validateRequest(createOrderSchema), createOrder)
router.get('/', validateRequest(orderQuerySchema, 'query'), listCustomerOrders)
router.get('/:orderId', validateRequest(orderIdSchema, 'params'), getCustomerOrder)
export default router
