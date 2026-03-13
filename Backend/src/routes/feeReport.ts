import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { requirePermission } from '../middlewares/permissionMiddleware.js';
import { validate } from '../middlewares/validate.js';
import { studentParamSchema, classroomParamSchema } from '../validators/feeReportValidators.js';
import { studentReport, classroomReport, summaryReport } from '../controllers/feeReportControllers.js';
import { PERMISSIONS } from '../permissions/registry.js';

const router = Router();

router.get('/student/:studentId', isAuth(), requirePermission(PERMISSIONS.FEE_REPORT_READ), validate(studentParamSchema, 'params'), studentReport);
router.get('/classroom/:classroomId', isAuth(), requirePermission(PERMISSIONS.FEE_REPORT_READ), validate(classroomParamSchema, 'params'), classroomReport);
router.get('/summary', isAuth(), requirePermission(PERMISSIONS.FEE_REPORT_READ), summaryReport);

export default router;
