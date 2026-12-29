import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { create, getAllTeachers, remove, show, update } from '../controllers/teacherControllers.js';
import { createSchema, getAllSchema, updateSchema } from '../validators/teacherValidators.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/:id', isAuth(), requirePermission(PERMISSIONS.TEACHER_READ), validate(idParamSchema), show);
router.get('/', isAuth(), requirePermission(PERMISSIONS.TEACHER_LIST), validate(getAllSchema, 'query'), getAllTeachers);
router.post('/', isAuth(), requirePermission(PERMISSIONS.TEACHER_CREATE), validate(createSchema), create);
router.put('/:id', isAuth(), requirePermission(PERMISSIONS.TEACHER_UPDATE), validate(idParamSchema), validate(updateSchema), update);
router.delete('/:id', isAuth(), requirePermission(PERMISSIONS.TEACHER_DELETE), validate(idParamSchema), remove);

export default router;
