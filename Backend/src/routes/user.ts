import Router from "express";
import { signIn, register, getAllUsers, myPermissions, show, updateUser, deleteUser } from "../controllers/userControllers.js";
import { signInSchema, registerSchema, updateSchema } from "../validators/userValidators.js";
import { idParamSchema } from "../validators/commonValidators.js";
import { validate } from "../middlewares/validate.js";
import { isAuth } from "../middlewares/authMiddleware.js";
import { platformOnly, selfOrPlatformAdmin } from "../middlewares/permissionMiddleware.js";

const router = Router();

router.post('/sign_in', validate(signInSchema), signIn);
router.post('/register', validate(registerSchema), register);
router.get('/', isAuth(), platformOnly(), getAllUsers);
router.get('/me/permissions', isAuth(), myPermissions);
router.get('/:id', isAuth(), validate(idParamSchema, 'params'), selfOrPlatformAdmin(), show);
router.put('/:id', isAuth(), validate(idParamSchema, 'params'), selfOrPlatformAdmin(), validate(updateSchema), updateUser);
router.delete('/:id', isAuth(), platformOnly(), validate(idParamSchema, 'params'), deleteUser);

export default router;
