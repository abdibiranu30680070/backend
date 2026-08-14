import { Router } from 'express';
import { numberService } from '../services/number.service.js';
import { telegramAuthMiddleware } from '../middleware/telegramAuth.middleware.js';

const router = Router();

// Release numbers
router.post('/release', telegramAuthMiddleware, async (req, res, next) => {
  try {
    const { lottery_id, numbers } = req.body;
    await numberService.release(lottery_id, numbers, req.user.id);
    res.json({ success: true });
  } catch (err) { next(err); }
});

export default router;
