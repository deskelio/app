import { Router } from 'express'

import { validateBody } from '../middlewares/validate.middleware'
import { accountLoginRateLimiter, authRateLimiter, registrationRateLimiter, accountEmailRateLimiter } from '../middlewares/rate-limit.middleware'
import { authMiddleware } from '../middlewares/auth.middleware'

import { registerSchema, changePasswordSchema } from '../validators/account-auth.schema'
import { AuthController } from '../controllers/auth.controller'
import { loginSchema } from '../validators/auth.schema'
import { forgotPasswordSchema, resetPasswordSchema, verifyEmailSchema } from '../validators/account-token.schema'
import { AccountTokenController } from '../controllers/account-token.controller'

const router = Router();

router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
});

router.post('/forgot-password', accountEmailRateLimiter, validateBody(forgotPasswordSchema), AccountTokenController.forgotPassword);
router.post('/reset-password', authRateLimiter, validateBody(resetPasswordSchema), AccountTokenController.resetPassword);
router.post('/verification-email', authMiddleware, accountEmailRateLimiter, AccountTokenController.requestVerification);
router.post('/verify-email', authRateLimiter, validateBody(verifyEmailSchema), AccountTokenController.verifyEmail);

router.post('/register', registrationRateLimiter, authRateLimiter, validateBody(registerSchema), AuthController.register);
router.post('/login', authRateLimiter, validateBody(loginSchema), accountLoginRateLimiter, AuthController.login);
router.patch('/password', authMiddleware, authRateLimiter, validateBody(changePasswordSchema), AuthController.changePassword);
router.post('/logout', authMiddleware, AuthController.logout);
router.get('/sessions', authMiddleware, AuthController.listSessions);
router.delete('/sessions', authMiddleware, AuthController.revokeAllSessions);
router.delete('/sessions/:sessionId', authMiddleware, AuthController.revokeSession);

export default router;
