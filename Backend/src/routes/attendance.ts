import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { createSchema, updateSchema, listSchema, bulkCreateSchema } from '../validators/attendanceValidators.js';
import { validate } from '../middlewares/validate.js';
import { show, list, create, bulkCreate, update, remove } from '../controllers/attendanceControllers.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/:id', isAuth(), requirePermission(PERMISSIONS.ATTENDANCE_READ), validate(idParamSchema, 'params'), show);
router.get('/', isAuth(), requirePermission(PERMISSIONS.ATTENDANCE_LIST), validate(listSchema, 'query'), list);
router.post('/', isAuth(), requirePermission(PERMISSIONS.ATTENDANCE_CREATE), validate(createSchema), create);
router.post('/bulk', isAuth(), requirePermission(PERMISSIONS.ATTENDANCE_CREATE), validate(bulkCreateSchema), bulkCreate);
router.put('/:id', isAuth(), requirePermission(PERMISSIONS.ATTENDANCE_UPDATE), validate(idParamSchema, 'params'), validate(updateSchema), update);
router.delete('/:id', isAuth(), requirePermission(PERMISSIONS.ATTENDANCE_UPDATE), validate(idParamSchema, 'params'), remove);

export default router;
