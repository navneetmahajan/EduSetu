import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { createSchema, bulkCreateSchema, listSchema } from '../validators/feeAssignmentValidators.js';
import { show, list, create, bulkCreate, remove } from '../controllers/feeAssignmentControllers.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

// NOTE: /bulk must come before /:id to avoid Express treating "bulk" as an id
router.post('/bulk', isAuth(), requirePermission(PERMISSIONS.FEE_ASSIGNMENT_CREATE), validate(bulkCreateSchema), bulkCreate);

router.get('/', isAuth(), requirePermission(PERMISSIONS.FEE_ASSIGNMENT_LIST), validate(listSchema, 'query'), list);
router.post('/', isAuth(), requirePermission(PERMISSIONS.FEE_ASSIGNMENT_CREATE), validate(createSchema), create);
router.get('/:id', isAuth(), requirePermission(PERMISSIONS.FEE_ASSIGNMENT_READ), validate(idParamSchema, 'params'), show);
router.delete('/:id', isAuth(), requirePermission(PERMISSIONS.FEE_ASSIGNMENT_DELETE), validate(idParamSchema, 'params'), remove);

export default router;
