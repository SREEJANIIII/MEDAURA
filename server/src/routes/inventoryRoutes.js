import { Router } from 'express'
import { createInventory, deleteInventory, getInventory, inventorySummary, listInventory, updateInventory } from '../controllers/inventoryController.js'
import { requireAuth } from '../middleware/authMiddleware.js'
import { requireRoles } from '../middleware/roleMiddleware.js'
import { validateRequest } from '../middleware/validateRequest.js'
import { createInventorySchema, inventoryIdSchema, updateInventorySchema } from '../validators/marketplaceValidator.js'
const router = Router()
router.use(requireAuth, requireRoles('seller'))
router.get('/dashboard/summary', inventorySummary)
router.get('/', listInventory)
router.post('/', validateRequest(createInventorySchema), createInventory)
router.get('/:inventoryId', validateRequest(inventoryIdSchema, 'params'), getInventory)
router.patch('/:inventoryId', validateRequest(inventoryIdSchema, 'params'), validateRequest(updateInventorySchema), updateInventory)
router.delete('/:inventoryId', validateRequest(inventoryIdSchema, 'params'), deleteInventory)
export default router
