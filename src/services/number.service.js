import prisma from '../config/database.js';

const RESERVATION_TTL_MINUTES = 10;

export const numberService = {
  /**
   * Reserve numbers for a user within a specific lottery.
   * Uses a transaction + UPDATE WHERE status='available' to prevent double booking.
   */
  async reserve(lotteryId, numbers, userId) {
    const expiresAt = new Date(Date.now() + RESERVATION_TTL_MINUTES * 60 * 1000);

    return prisma.$transaction(async (tx) => {
      // Lock + check availability
      const slots = await tx.lotteryNumber.findMany({
        where: {
          lottery_id: Number(lotteryId),
          number: { in: numbers },
          status: 'available',
        },
      });

      if (slots.length !== numbers.length) {
        const foundNums = slots.map((s) => s.number);
        const unavailable = numbers.filter((n) => !foundNums.includes(n));
        throw Object.assign(
          new Error(`Numbers no longer available: ${unavailable.join(', ')}`),
          { status: 409 }
        );
      }

      // Reserve them
      await tx.lotteryNumber.updateMany({
        where: {
          lottery_id: Number(lotteryId),
          number: { in: numbers },
          status: 'available',
        },
        data: {
          status: 'reserved',
          user_id: Number(userId),
          reserved_until: expiresAt,
        },
      });

      return { reserved: numbers, expires_at: expiresAt };
    });
  },

  /** Release specific reserved numbers for a user */
  async release(lotteryId, numbers, userId) {
    return prisma.lotteryNumber.updateMany({
      where: {
        lottery_id: Number(lotteryId),
        number: { in: numbers },
        user_id: Number(userId),
        status: 'reserved',
      },
      data: {
        status: 'available',
        user_id: null,
        reserved_until: null,
      },
    });
  },

  /** Mark numbers as sold after payment */
  async markSold(lotteryId, numbers) {
    return prisma.lotteryNumber.updateMany({
      where: { lottery_id: Number(lotteryId), number: { in: numbers } },
      data: { status: 'sold', reserved_until: null, sold_at: new Date() },
    });
  },
};
