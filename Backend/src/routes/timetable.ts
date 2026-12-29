import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { createSchema, updateSchema, updatePeriodsSchema, scheduleSchema, listSchema, viewSchema } from '../validators/timetableValidators.js';
import { show, list, create, update, remove, activate, updatePeriods, setClassroomSchedule, view } from '../controllers/timetableControllers.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/', isAuth(), requirePermission(PERMISSIONS.TIMETABLE_LIST), validate(listSchema, 'query'), list);
router.post('/', isAuth(), requirePermission(PERMISSIONS.TIMETABLE_CREATE), validate(createSchema), create);
router.get('/:id/view', isAuth(), requirePermission(PERMISSIONS.TIMETABLE_READ), validate(idParamSchema, 'params'), validate(viewSchema, 'query'), view);
router.post('/:id/activate', isAuth(), requirePermission(PERMISSIONS.TIMETABLE_UPDATE), validate(idParamSchema, 'params'), activate);
router.put('/:id/periods', isAuth(), requirePermission(PERMISSIONS.TIMETABLE_UPDATE), validate(idParamSchema, 'params'), validate(updatePeriodsSchema), updatePeriods);
router.post('/:id/schedule', isAuth(), requirePermission(PERMISSIONS.TIMETABLE_UPDATE), validate(idParamSchema, 'params'), validate(scheduleSchema), setClassroomSchedule);
router.get('/:id', isAuth(), requirePermission(PERMISSIONS.TIMETABLE_READ), validate(idParamSchema, 'params'), show);
router.put('/:id', isAuth(), requirePermission(PERMISSIONS.TIMETABLE_UPDATE), validate(idParamSchema, 'params'), validate(updateSchema), update);
router.delete('/:id', isAuth(), requirePermission(PERMISSIONS.TIMETABLE_DELETE), validate(idParamSchema, 'params'), remove);

export default router;
