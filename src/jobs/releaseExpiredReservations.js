import cron from 'node-cron';
import prisma from '../config/database.js';

/**
 * Runs every minute — releases expired reservations and marks stale orders as expired.
 */
export const startReleaseJob = () => {
  cron.schedule('* * * * *', async () => {
    const now = new Date();

    try {
      // Release expired reserved numbers → make them available again
      const released = await prisma.lotteryNumber.updateMany({
        where: {
          status: 'reserved',
          reserved_until: { lte: now },
        },
        data: {
          status: 'available',
          user_id: null,
          reserved_until: null,
        },
      });

      if (released.count > 0) {
        console.log(`⏰ Released ${released.count} expired reservation(s)`);
      }

      // Mark pending orders older than 15 min as expired
      const cutoff = new Date(now.getTime() - 15 * 60 * 1000);
      const expired = await prisma.order.updateMany({
        where: {
          payment_status: 'pending',
          created_at: { lte: cutoff },
        },
        data: { payment_status: 'expired' },
      });

      if (expired.count > 0) {
        console.log(`⏰ Marked ${expired.count} order(s) as expired`);
      }
    } catch (err) {
      console.error('❌ Release job error:', err.message);
    }
  });

  console.log('⏰ Release job scheduled (every minute)');
};
