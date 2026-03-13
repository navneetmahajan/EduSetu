import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { createSchema, updateSchema, listSchema } from '../validators/feePaymentValidators.js';
import { show, list, create, update, remove } from '../controllers/feePaymentControllers.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/', isAuth(), requirePermission(PERMISSIONS.FEE_PAYMENT_LIST), validate(listSchema, 'query'), list);
router.post('/', isAuth(), requirePermission(PERMISSIONS.FEE_PAYMENT_CREATE), validate(createSchema), create);
router.get('/:id', isAuth(), requirePermission(PERMISSIONS.FEE_PAYMENT_READ), validate(idParamSchema, 'params'), show);
router.put('/:id', isAuth(), requirePermission(PERMISSIONS.FEE_PAYMENT_UPDATE), validate(idParamSchema, 'params'), validate(updateSchema), update);
router.delete('/:id', isAuth(), requirePermission(PERMISSIONS.FEE_PAYMENT_DELETE), validate(idParamSchema, 'params'), remove);

export default router;
