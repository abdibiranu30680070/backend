import { Router } from 'express';
import { body, query, validationResult } from 'express-validator';
import { lotteryService } from '../services/lottery.service.js';
import { telegramAuthMiddleware } from '../middleware/telegramAuth.middleware.js';

const router = Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });
  next();
};

// GET /api/lotteries — list active lotteries
router.get('/', async (req, res, next) => {
  try {
    const status = req.query.status || 'active';
    const lotteries = await lotteryService.getAll(status);
    res.json(lotteries);
  } catch (err) { next(err); }
});

// GET /api/lotteries/:id — lottery details
router.get('/:id', async (req, res, next) => {
  try {
    const lottery = await lotteryService.getById(req.params.id);
    if (!lottery) return res.status(404).json({ error: 'Lottery not found' });
    res.json(lottery);
  } catch (err) { next(err); }
});

// GET /api/lotteries/:id/numbers — numbers of a lottery
router.get('/:id/numbers', async (req, res, next) => {
  try {
    const numbers = await lotteryService.getNumbers(req.params.id, req.query.status);
    res.json(numbers);
  } catch (err) { next(err); }
});

// POST /api/lotteries/:id/reserve — reserve numbers (requires Telegram auth)
router.post(
  '/:id/reserve',
  telegramAuthMiddleware,
  [body('numbers').isArray({ min: 1 }).withMessage('numbers must be a non-empty array')],
  validate,
  async (req, res, next) => {
    try {
      const { numbers } = req.body;
      const { user } = req;
      const result = await import('../services/number.service.js').then((m) =>
        m.numberService.reserve(req.params.id, numbers, user.id)
      );
      res.json(result);
    } catch (err) { next(err); }
  }
);

export default router;
