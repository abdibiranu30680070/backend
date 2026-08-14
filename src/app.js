import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import 'dotenv/config';

import lotteryRoutes from './routes/lottery.routes.js';
import numberRoutes from './routes/number.routes.js';
import orderRoutes from './routes/order.routes.js';
import userRoutes from './routes/user.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import adminRoutes from './routes/admin.routes.js';
import { errorMiddleware } from './middleware/error.middleware.js';

const app = express();

// ─── Security ────────────────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// ─── Routes ──────────────────────────────────────────────────────────────────
app.use('/api/lotteries', lotteryRoutes);
app.use('/api/numbers', numberRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/users', userRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/admin', adminRoutes);

// Convenience alias used by the mini-app spec
app.use('/api/my-tickets', orderRoutes);

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// ─── Error handler ───────────────────────────────────────────────────────────
app.use(errorMiddleware);

export default app;
