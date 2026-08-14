import { Router } from 'express';
import { orderService } from '../services/order.service.js';

const router = Router();

/**
 * POST /api/payment/webhook
 * Called by your payment provider to confirm payment.
 * Body: { order_id, reference, status }
 */
router.post('/webhook', async (req, res, next) => {
  try {
    const { order_id, status } = req.body;
    if (status !== 'paid') {
      return res.json({ received: true });
    }
    const order = await orderService.confirmPayment(order_id);
    res.json({ success: true, order });
  } catch (err) { next(err); }
});

export default router;
