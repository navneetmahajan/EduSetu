import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { createSchema, updateSchema, listSchema } from '../validators/examValidators.js';
import { validate } from '../middlewares/validate.js';
import { show, list, create, update, remove } from '../controllers/examControllers.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/:id', isAuth(), requirePermission(PERMISSIONS.EXAM_READ), validate(idParamSchema, 'params'), show);
router.get('/', isAuth(), requirePermission(PERMISSIONS.EXAM_LIST), validate(listSchema, 'query'), list);
router.post('/', isAuth(), requirePermission(PERMISSIONS.EXAM_CREATE), validate(createSchema), create);
router.put('/:id', isAuth(), requirePermission(PERMISSIONS.EXAM_UPDATE), validate(idParamSchema, 'params'), validate(updateSchema), update);
router.delete('/:id', isAuth(), requirePermission(PERMISSIONS.EXAM_DELETE), validate(idParamSchema, 'params'), remove);

export default router;
