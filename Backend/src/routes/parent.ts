import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { createSchema, updateSchema } from '../validators/parentValidators.js';
import { validate } from '../middlewares/validate.js';
import { show, list, create, update } from '../controllers/parentControllers.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/:id', isAuth(), requirePermission(PERMISSIONS.PARENT_READ), validate(idParamSchema, 'params'), show);
router.get('/', isAuth(), requirePermission(PERMISSIONS.PARENT_LIST), list);
router.post('/', isAuth(), requirePermission(PERMISSIONS.PARENT_CREATE), validate(createSchema), create);
router.put('/:id', isAuth(), requirePermission(PERMISSIONS.PARENT_UPDATE), validate(idParamSchema, 'params'), validate(updateSchema), update);

export default router;
