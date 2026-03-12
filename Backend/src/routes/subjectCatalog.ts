import { Router } from 'express';
import { isAuth } from '../middlewares/authMiddleware.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { createSchema, updateSchema, listSchema } from '../validators/subjectCatalogValidators.js';
import { validate } from '../middlewares/validate.js';
import { show, list, create, update, remove } from '../controllers/subjectCatalogControllers.js';
import { platformOnly } from '../middlewares/permissionMiddleware.js';

const router = Router();

router.get('/:id', isAuth(), validate(idParamSchema, 'params'), show);
router.get('/', isAuth(), validate(listSchema, 'query'), list);
router.post('/', isAuth(), platformOnly(), validate(createSchema), create);
router.put('/:id', isAuth(), platformOnly(), validate(idParamSchema, 'params'), validate(updateSchema), update);
router.delete('/:id', isAuth(), platformOnly(), validate(idParamSchema, 'params'), remove);

export default router;
