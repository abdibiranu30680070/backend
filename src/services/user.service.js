import prisma from '../config/database.js';

export const userService = {
  /** Upsert user from Telegram data */
  async upsertFromTelegram(telegramUser) {
    return prisma.user.upsert({
      where: { telegram_id: String(telegramUser.id) },
      update: {
        full_name: [telegramUser.first_name, telegramUser.last_name].filter(Boolean).join(' '),
      },
      create: {
        telegram_id: String(telegramUser.id),
        full_name: [telegramUser.first_name, telegramUser.last_name].filter(Boolean).join(' '),
      },
    });
  },

  /** Update profile with phone and place */
  async updateProfile(telegramId, { full_name, phone, place }) {
    return prisma.user.update({
      where: { telegram_id: String(telegramId) },
      data: { full_name, phone, place },
    });
  },

  async getByTelegramId(telegramId) {
    return prisma.user.findUnique({ where: { telegram_id: String(telegramId) } });
  },

  async getAll() {
    return prisma.user.findMany({
      orderBy: { created_at: 'desc' },
      include: {
        _count: { select: { orders: true } },
      },
    });
  },
};
