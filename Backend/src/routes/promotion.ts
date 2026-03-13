import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { validate } from '../middlewares/validate.js';
import { bulkPromoteSchema, createNextYearSchema, previewSchema } from '../validators/promotionValidators.js';
import { preview, createNextYearClassrooms, bulkPromote } from '../controllers/promotionControllers.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/preview', isAuth(), requirePermission(PERMISSIONS.PROMOTION_READ), validate(previewSchema, 'query'), preview);
router.post('/create-next-year-classrooms', isAuth(), requirePermission(PERMISSIONS.PROMOTION_CREATE), validate(createNextYearSchema), createNextYearClassrooms);
router.post('/bulk', isAuth(), requirePermission(PERMISSIONS.PROMOTION_CREATE), validate(bulkPromoteSchema), bulkPromote);

export default router;
