import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { orderService } from '../services/order.service.js';
import { telegramAuthMiddleware } from '../middleware/telegramAuth.middleware.js';

const router = Router();

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(422).json({ errors: errors.array() });
  next();
};

// POST /api/orders — create order from reserved numbers
router.post(
  '/',
  telegramAuthMiddleware,
  [
    body('lottery_id').isInt().withMessage('lottery_id required'),
    body('numbers').isArray({ min: 1 }).withMessage('numbers required'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { lottery_id, numbers, payment_method } = req.body;
      const order = await orderService.create({
        userId: req.user.id,
        lotteryId: lottery_id,
        numbers,
        paymentMethod: payment_method,
      });
      res.status(201).json(order);
    } catch (err) { next(err); }
  }
);

// GET /api/orders/my — my tickets
router.get('/my', telegramAuthMiddleware, async (req, res, next) => {
  try {
    const orders = await orderService.getByUser(req.user.id);
    res.json(orders);
  } catch (err) { next(err); }
});

// POST /api/orders/:id/receipt — upload payment receipt (base64 image)
router.post('/:id/receipt', telegramAuthMiddleware, async (req, res, next) => {
  try {
    const { receipt_image } = req.body;
    if (!receipt_image || !receipt_image.startsWith('data:image/')) {
      return res.status(422).json({ error: 'Invalid image data. Must be a base64 image.' });
    }

    // Verify this order belongs to the user
    const order = await orderService.getById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.user_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });

    const updated = await orderService.saveReceipt(req.params.id, receipt_image);
    res.json(updated);
  } catch (err) { next(err); }
});
// POST /api/orders/:id/pay-chapa — initialize Chapa payment
router.post('/:id/pay-chapa', telegramAuthMiddleware, async (req, res, next) => {
  try {
    const { return_url_base } = req.body;
    
    // Verify this order belongs to the user
    const order = await orderService.getById(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.user_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
    if (order.payment_status === 'paid') return res.status(400).json({ error: 'Order already paid' });

    const result = await orderService.initializeChapaPayment(req.params.id, return_url_base);
    res.json(result);
  } catch (err) { next(err); }
});

// GET /api/orders/verify-chapa/:tx_ref — verify a Chapa payment
router.get('/verify-chapa/:tx_ref', async (req, res, next) => {
  try {
    const result = await orderService.verifyChapaPayment(req.params.tx_ref);
    res.json(result);
  } catch (err) { next(err); }
});

export default router;
