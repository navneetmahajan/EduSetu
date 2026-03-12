import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { bulkCreateSchema, listSchema } from '../validators/busAttendanceValidators.js';
import { validate } from '../middlewares/validate.js';
import { list, bulkCreate } from '../controllers/busAttendanceControllers.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/', isAuth(), requirePermission(PERMISSIONS.BUS_ATTENDANCE_LIST), validate(listSchema, 'query'), list);
router.post('/bulk', isAuth(), requirePermission(PERMISSIONS.BUS_ATTENDANCE_CREATE), validate(bulkCreateSchema), bulkCreate);

export default router;
