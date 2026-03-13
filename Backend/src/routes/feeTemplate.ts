import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { createSchema, updateSchema, listSchema } from '../validators/feeTemplateValidators.js';
import { show, list, create, update, remove } from '../controllers/feeTemplateControllers.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/:id', isAuth(), requirePermission(PERMISSIONS.FEE_TEMPLATE_READ), validate(idParamSchema, 'params'), show);
router.get('/', isAuth(), requirePermission(PERMISSIONS.FEE_TEMPLATE_LIST), validate(listSchema, 'query'), list);
router.post('/', isAuth(), requirePermission(PERMISSIONS.FEE_TEMPLATE_CREATE), validate(createSchema), create);
router.put('/:id', isAuth(), requirePermission(PERMISSIONS.FEE_TEMPLATE_UPDATE), validate(idParamSchema, 'params'), validate(updateSchema), update);
router.delete('/:id', isAuth(), requirePermission(PERMISSIONS.FEE_TEMPLATE_DELETE), validate(idParamSchema, 'params'), remove);

export default router;
