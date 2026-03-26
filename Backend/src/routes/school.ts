import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { createSchema, listSchema, updateSchema } from '../validators/schoolValidators.js';
import { show, allSchools, create, update, remove, stats } from '../controllers/schoolControllers.js';
import { platformOnly, requirePermission } from '../middlewares/permissionMiddleware.js';
import { PERMISSIONS } from '../permissions/registry.js';

const route = Router();

route.get('/stats', isAuth(), platformOnly(), stats);
route.get('/:id', isAuth(), validate(idParamSchema, 'params'), show);
route.get('/', isAuth(), platformOnly(), validate(listSchema, 'query'), allSchools);
route.post('/', isAuth(), platformOnly(), validate(createSchema), create);
route.put('/:id', isAuth(), requirePermission(PERMISSIONS.SCHOOL_UPDATE), validate(idParamSchema, 'params'), validate(updateSchema), update);
route.delete('/:id', isAuth(), platformOnly(), validate(idParamSchema, 'params'), remove);

export default route;
