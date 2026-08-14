import { getBotInstance } from '../bot/bot.js';

export const telegramService = {
  async sendMessage(chatId, text, options = {}) {
    const bot = getBotInstance();
    if (!bot) return;
    await bot.api.sendMessage(chatId, text, options);
  },

  async notifyWinner(telegramId, lotteryTitle, number) {
    const text =
      `🎉 *Congratulations!* You won the *${lotteryTitle}* lottery!\n` +
      `Your winning number: *#${number}*\n\n` +
      `Please contact an admin to claim your prize.`;
    await this.sendMessage(telegramId, text, { parse_mode: 'Markdown' });
  },

  async notifyOrderConfirmed(telegramId, lotteryTitle, numbers) {
    const nums = numbers.map((n) => `#${n}`).join(', ');
    const text =
      `✅ *Payment confirmed!*\n\n` +
      `Lottery: *${lotteryTitle}*\n` +
      `Your numbers: ${nums}\n\n` +
      `Good luck! 🍀`;
    await this.sendMessage(telegramId, text, { parse_mode: 'Markdown' });
  },
};
