import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { userService } from '../services/user.service.js';
import { telegramAuthMiddleware } from '../middleware/telegramAuth.middleware.js';

const router = Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });
  next();
};

// GET /api/users/me — get current user
router.get('/me', telegramAuthMiddleware, async (req, res, next) => {
  try {
    res.json(req.user);
  } catch (err) { next(err); }
});

// PUT /api/users/profile — update phone, place, full_name
router.put(
  '/profile',
  telegramAuthMiddleware,
  [
    body('full_name').optional().isString().trim(),
    body('phone').optional().isString().trim(),
    body('place').optional().isString().trim(),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { full_name, phone, place } = req.body;
      const updated = await userService.updateProfile(req.telegramUser.id, { full_name, phone, place });
      res.json(updated);
    } catch (err) { next(err); }
  }
);

export default router;
