import crypto from 'crypto';
import { userService } from '../services/user.service.js';

/**
 * Validates Telegram Mini App initData and attaches `req.user` (DB user).
 */
export const telegramAuthMiddleware = async (req, res, next) => {
  const initData = req.headers['x-telegram-init-data'];

  if (!initData) {
    return res.status(401).json({ error: 'Missing Telegram initData' });
  }

  try {
    const urlParams = new URLSearchParams(initData);
    const hash = urlParams.get('hash');
    urlParams.delete('hash');

    const dataCheckString = Array.from(urlParams.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('\n');

    const secretKey = crypto
      .createHmac('sha256', 'WebAppData')
      .update(process.env.BOT_TOKEN)
      .digest();

    const expectedHash = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');

    if (expectedHash !== hash) {
      return res.status(401).json({ error: 'Invalid Telegram initData signature' });
    }

    const telegramUser = JSON.parse(urlParams.get('user') || '{}');
    req.telegramUser = telegramUser;

    // Upsert user in DB and attach to request
    const dbUser = await userService.upsertFromTelegram(telegramUser);
    req.user = dbUser;

    next();
  } catch (err) {
    return res.status(401).json({ error: 'Failed to verify initData' });
  }
};
