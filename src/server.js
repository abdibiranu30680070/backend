import 'dotenv/config';
import http from 'http';
import app from './app.js';
import { startBot } from './bot/bot.js';
import { startReleaseJob } from './jobs/releaseExpiredReservations.js';
import { initSocket } from './socket.js';

const PORT = process.env.PORT || 3000;
const server = http.createServer(app);

// Initialize Socket.io
initSocket(server);

server.listen(PORT, async () => {
  console.log(`🚀 Server running on port ${PORT}`);

  // Start Telegram bot
  await startBot();
  console.log('🤖 Telegram bot started');

  // Start cron jobs
  startReleaseJob();
  console.log('⏰ Cron jobs started');
});
