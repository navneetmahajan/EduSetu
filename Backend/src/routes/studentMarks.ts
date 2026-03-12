import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { createSchema, updateSchema, listSchema, bulkCreateSchema } from '../validators/studentMarksValidators.js';
import { validate } from '../middlewares/validate.js';
import { show, list, create, bulkCreate, update, remove } from '../controllers/studentMarksControllers.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/:id', isAuth(), requirePermission(PERMISSIONS.MARKS_READ), validate(idParamSchema, 'params'), show);
router.get('/', isAuth(), requirePermission(PERMISSIONS.MARKS_LIST), validate(listSchema, 'query'), list);
router.post('/', isAuth(), requirePermission(PERMISSIONS.MARKS_CREATE), validate(createSchema), create);
router.post('/bulk', isAuth(), requirePermission(PERMISSIONS.MARKS_CREATE), validate(bulkCreateSchema), bulkCreate);
router.put('/:id', isAuth(), requirePermission(PERMISSIONS.MARKS_UPDATE), validate(idParamSchema, 'params'), validate(updateSchema), update);
router.delete('/:id', isAuth(), requirePermission(PERMISSIONS.MARKS_DELETE), validate(idParamSchema, 'params'), remove);

export default router;
