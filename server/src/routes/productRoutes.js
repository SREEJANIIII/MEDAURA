import { Router } from 'express'
import { getProduct, listProducts } from '../controllers/productController.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { productIdSchema, productQuerySchema } from '../validators/marketplaceValidator.js'
const router = Router()
router.get('/', validateRequest(productQuerySchema, 'query'), listProducts)
router.get('/:productId', validateRequest(productIdSchema, 'params'), getProduct)
export default router
