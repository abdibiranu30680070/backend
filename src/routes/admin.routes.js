import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { adminAuthMiddleware } from '../middleware/adminAuth.middleware.js';
import { lotteryService } from '../services/lottery.service.js';
import { orderService } from '../services/order.service.js';
import { userService } from '../services/user.service.js';
import { telegramService } from '../services/telegram.service.js';
import prisma from '../config/database.js';

const router = Router();

// ─── Login ────────────────────────────────────────────────────────────────────
router.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (
    username !== process.env.ADMIN_USERNAME ||
    password !== process.env.ADMIN_PASSWORD
  ) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = jwt.sign({ username, role: 'admin' }, process.env.JWT_SECRET, {
    expiresIn: '24h',
  });
  res.json({ token });
});

// ─── Dashboard Stats ──────────────────────────────────────────────────────────
router.get('/stats', adminAuthMiddleware, async (req, res, next) => {
  try {
    const stats = await lotteryService.getStats();
    res.json(stats);
  } catch (err) { next(err); }
});

// ─── Lotteries CRUD ───────────────────────────────────────────────────────────
router.get('/lotteries', adminAuthMiddleware, async (req, res, next) => {
  try {
    const lotteries = await prisma.lottery.findMany({
      orderBy: { created_at: 'desc' },
      include: {
        _count: { select: { numbers: true, orders: true } },
      },
    });
    // Attach sold/available breakdown
    const withCounts = await Promise.all(
      lotteries.map(async (l) => {
        const [sold, reserved, available] = await Promise.all([
          prisma.lotteryNumber.count({ where: { lottery_id: l.id, status: 'sold' } }),
          prisma.lotteryNumber.count({ where: { lottery_id: l.id, status: 'reserved' } }),
          prisma.lotteryNumber.count({ where: { lottery_id: l.id, status: 'available' } }),
        ]);
        return { ...l, sold_count: sold, reserved_count: reserved, available_count: available };
      })
    );
    res.json(withCounts);
  } catch (err) { next(err); }
});

router.post('/lotteries', adminAuthMiddleware, async (req, res, next) => {
  try {
    const lottery = await lotteryService.create(req.body);
    res.status(201).json(lottery);
  } catch (err) { next(err); }
});

router.put('/lotteries/:id', adminAuthMiddleware, async (req, res, next) => {
  try {
    if (req.body.status === 'upcoming') {
      const soldCount = await prisma.lotteryNumber.count({
        where: { lottery_id: Number(req.params.id), status: 'sold' },
      });
      if (soldCount > 0) {
        return res.status(400).json({
          error: 'Cannot set status to Upcoming because ticket numbers have already been sold for this lottery.',
        });
      }
    }
    const lottery = await lotteryService.update(req.params.id, req.body);
    res.json(lottery);
  } catch (err) { next(err); }
});

router.delete('/lotteries/:id', adminAuthMiddleware, async (req, res, next) => {
  try {
    await lotteryService.delete(req.params.id);
    res.json({ success: true });
  } catch (err) { next(err); }
});

// ─── Numbers ──────────────────────────────────────────────────────────────────
router.get('/lotteries/:id/numbers', adminAuthMiddleware, async (req, res, next) => {
  try {
    const numbers = await lotteryService.getNumbers(req.params.id, req.query.status);
    res.json(numbers);
  } catch (err) { next(err); }
});

// ─── Orders / Buyers ──────────────────────────────────────────────────────────
router.get('/orders', adminAuthMiddleware, async (req, res, next) => {
  try {
    const { lottery_id, search, page, limit } = req.query;
    const result = await orderService.getAllForAdmin({
      lotteryId: lottery_id ? Number(lottery_id) : undefined,
      search,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 50,
    });
    res.json(result);
  } catch (err) { next(err); }
});

router.get('/buyers', adminAuthMiddleware, async (req, res, next) => {
  try {
    const buyers = await userService.getAll();
    res.json(buyers);
  } catch (err) { next(err); }
});

// ─── Draw Winner ──────────────────────────────────────────────────────────────
router.post('/lotteries/:id/draw', adminAuthMiddleware, async (req, res, next) => {
  try {
    const winner = await lotteryService.drawWinner(req.params.id);

    // Notify via Telegram if possible
    if (winner.user?.telegram_id) {
      const lottery = await prisma.lottery.findUnique({ where: { id: Number(req.params.id) } });
      await telegramService.notifyWinner(
        winner.user.telegram_id,
        lottery.title,
        winner.number
      ).catch(() => { }); // don't fail if notification fails
    }

    res.json({ winner });
  } catch (err) { next(err); }
});

// ─── Confirm payment manually ─────────────────────────────────────────────────
router.post('/orders/:id/confirm', adminAuthMiddleware, async (req, res, next) => {
  try {
    const { orderService: os } = await import('../services/order.service.js');
    const order = await os.confirmPayment(req.params.id);
    res.json(order);
  } catch (err) { next(err); }
});

export default router;
