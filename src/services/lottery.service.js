import prisma from '../config/database.js';

export const lotteryService = {
  /** List lotteries, optionally filtered by status */
  async getAll(status = 'active') {
    const lotteries = await prisma.lottery.findMany({
      where: { status },
      orderBy: { created_at: 'desc' },
      include: {
        _count: {
          select: {
            numbers: true,
          }
        },
        numbers: {
          select: { status: true },
        },
      },
    });

    // Compute sold/available counts from included numbers
    return lotteries.map(l => {
      const sold_count = l.numbers.filter(n => n.status === 'sold').length;
      const available_count = l.numbers.filter(n => n.status === 'available').length;
      const { numbers: _, ...rest } = l;
      return { ...rest, sold_count, available_count };
    });
  },

  /** Get a single lottery with sold/reserved counts */
  async getById(id) {
    const lottery = await prisma.lottery.findUnique({
      where: { id: Number(id) },
    });
    if (!lottery) return null;

    const [sold, reserved] = await Promise.all([
      prisma.lotteryNumber.count({ where: { lottery_id: lottery.id, status: 'sold' } }),
      prisma.lotteryNumber.count({ where: { lottery_id: lottery.id, status: 'reserved' } }),
    ]);

    return { ...lottery, sold_count: sold, reserved_count: reserved };
  },

  /** Get numbers of a lottery, optional status filter */
  async getNumbers(lotteryId, statusFilter) {
    const where = { lottery_id: Number(lotteryId) };
    if (statusFilter) where.status = statusFilter;
    return prisma.lotteryNumber.findMany({
      where,
      orderBy: { number: 'asc' },
      select: {
        id: true,
        number: true,
        status: true,
        reserved_until: true,
        user_id: true,
      },
    });
  },

  async create(data) {
    const lottery = await prisma.lottery.create({ data });
    // Generate number slots in batches
    const BATCH = 500;
    for (let start = 1; start <= lottery.total_numbers; start += BATCH) {
      const end = Math.min(start + BATCH - 1, lottery.total_numbers);
      const rows = [];
      for (let n = start; n <= end; n++) rows.push({ lottery_id: lottery.id, number: n });
      await prisma.lotteryNumber.createMany({ data: rows, skipDuplicates: true });
    }
    return lottery;
  },

  async update(id, data) {
    return prisma.lottery.update({ where: { id: Number(id) }, data });
  },

  async delete(id) {
    return prisma.lottery.delete({ where: { id: Number(id) } });
  },

  /** Admin stats */
  async getStats() {
    const [
      totalLotteries,
      activeLotteries,
      totalUsers,
      soldNumbers,
      revenue,
      recentOrders,
    ] = await Promise.all([
      prisma.lottery.count(),
      prisma.lottery.count({ where: { status: 'active' } }),
      prisma.user.count(),
      prisma.lotteryNumber.count({ where: { status: 'sold' } }),
      prisma.order.aggregate({
        where: { payment_status: 'paid' },
        _sum: { total_amount: true },
      }),
      prisma.order.findMany({
        where: { payment_status: 'paid' },
        orderBy: { created_at: 'desc' },
        take: 10,
        include: {
          user: { select: { full_name: true, phone: true, place: true } },
          lottery: { select: { title: true, type: true } },
          items: { include: { lottery_number: { select: { number: true } } } },
        },
      }),
    ]);

    return {
      totalLotteries,
      activeLotteries,
      totalUsers,
      soldNumbers,
      totalRevenue: revenue._sum.total_amount || 0,
      recentOrders,
    };
  },

  /** Draw a winner from sold numbers of a lottery */
  async drawWinner(lotteryId) {
    const sold = await prisma.lotteryNumber.findMany({
      where: { lottery_id: Number(lotteryId), status: 'sold' },
      include: {
        user: { select: { full_name: true, phone: true, place: true, telegram_id: true } },
      },
    });
    if (sold.length === 0) {
      throw Object.assign(new Error('No sold numbers to draw from'), { status: 400 });
    }
    const winner = sold[Math.floor(Math.random() * sold.length)];
    await prisma.lottery.update({
      where: { id: Number(lotteryId) },
      data: { status: 'ended' },
    });
    return winner;
  },
};
