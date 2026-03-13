import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { createSchema, updateSchema, listSchema } from '../validators/eventValidators.js';
import { show, list, create, update, remove } from '../controllers/eventControllers.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/:id', isAuth(), requirePermission(PERMISSIONS.EVENT_READ), validate(idParamSchema, 'params'), show);
router.get('/', isAuth(), requirePermission(PERMISSIONS.EVENT_LIST), validate(listSchema, 'query'), list);
router.post('/', isAuth(), requirePermission(PERMISSIONS.EVENT_CREATE), validate(createSchema), create);
router.put('/:id', isAuth(), requirePermission(PERMISSIONS.EVENT_UPDATE), validate(idParamSchema, 'params'), validate(updateSchema), update);
router.delete('/:id', isAuth(), requirePermission(PERMISSIONS.EVENT_DELETE), validate(idParamSchema, 'params'), remove);

export default router;
