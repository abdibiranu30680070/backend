import { Bot, webhookCallback } from 'grammy';
import 'dotenv/config';

let bot;

export const startBot = async () => {
  bot = new Bot(process.env.BOT_TOKEN);

  bot.command('start', async (ctx) => {
    const miniAppUrl = process.env.MINI_APP_URL;
    await ctx.reply('🎰 Welcome to the Lottery Bot!', {
      reply_markup: {
        inline_keyboard: [[
          { text: '🎟 Open Lottery App', web_app: { url: miniAppUrl } },
        ]],
      },
    });
  });

  bot.command('help', async (ctx) => {
    await ctx.reply(
      '📋 *Lottery Bot Help*\n\n' +
      '/start – Open the lottery mini app\n' +
      '/tickets – View your tickets\n' +
      '/help – Show this message',
      { parse_mode: 'Markdown' }
    );
  });

  bot.on('message', async (ctx) => {
    await ctx.reply('Use /start to open the Lottery App 🎰');
  });

  // Use polling in development, webhooks in production
  if (process.env.NODE_ENV === 'production') {
    bot.api.setWebhook(`${process.env.WEBHOOK_URL}/webhook`);
  } else {
    bot.start();
  }
};

export const getBotInstance = () => bot;
