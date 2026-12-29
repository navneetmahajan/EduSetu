import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { createSchema, listSchema, updateSchema } from '../validators/schoolValidators.js';
import { show, allSchools, create, update, remove, stats } from '../controllers/schoolControllers.js';
import { platformOnly, requirePermission, ownSchoolOrPlatformAdmin } from '../middlewares/permissionMiddleware.js';
import * as members from '../controllers/memberControllers.js';
import { memberParamSchema, listSchema as memberListSchema, createSchema as memberCreateSchema, updateSchema as memberUpdateSchema, ownerSchema } from '../validators/memberValidators.js';
import { PERMISSIONS } from '../permissions/registry.js';

const route = Router();

route.get('/stats', isAuth(), platformOnly(), stats);
route.get('/:id', isAuth(), validate(idParamSchema, 'params'), show);
route.get('/', isAuth(), platformOnly(), validate(listSchema, 'query'), allSchools);
route.post('/', isAuth(), platformOnly(), validate(createSchema), create);
route.put('/:id', isAuth(), requirePermission(PERMISSIONS.SCHOOL_UPDATE), validate(idParamSchema, 'params'), validate(updateSchema), update);
route.delete('/:id', isAuth(), platformOnly(), validate(idParamSchema, 'params'), remove);

// Members, their roles and the school owner
route.get('/:id/members', isAuth(), validate(idParamSchema, 'params'), ownSchoolOrPlatformAdmin(), requirePermission(PERMISSIONS.MEMBER_LIST), validate(memberListSchema, 'query'), members.list);
route.post('/:id/members', isAuth(), validate(idParamSchema, 'params'), ownSchoolOrPlatformAdmin(), requirePermission(PERMISSIONS.MEMBER_CREATE), validate(memberCreateSchema), members.create);
route.put('/:id/members/:memberId', isAuth(), validate(memberParamSchema, 'params'), ownSchoolOrPlatformAdmin(), requirePermission(PERMISSIONS.MEMBER_UPDATE), validate(memberUpdateSchema), members.update);
route.get('/:id/roles', isAuth(), validate(idParamSchema, 'params'), ownSchoolOrPlatformAdmin(), requirePermission(PERMISSIONS.MEMBER_LIST), members.listRoles);
route.put('/:id/owner', isAuth(), validate(idParamSchema, 'params'), ownSchoolOrPlatformAdmin(), requirePermission(PERMISSIONS.SCHOOL_OWNER_UPDATE), validate(ownerSchema), members.setOwner);

export default route;
