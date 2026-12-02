import './load-env';
import { Api } from 'grammy';
import { processTelegramUpdate } from '@/lib/telegram/process';
import { isTelegramUpdate } from '@/lib/telegram/update';
import { env } from '@/lib/env';

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const main = async (): Promise<void> => {
  const token = env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.error('TELEGRAM_BOT_TOKEN is not set in .env.local');
    process.exit(1);
  }

  const api = new Api(token);
  const me = await api.getMe();
  const webhook = await api.getWebhookInfo();

  if (webhook.url) {
    console.log(`Clearing existing webhook (${webhook.url}) for local polling...`);
    await api.deleteWebhook({ drop_pending_updates: false });
  }

  console.log(`Polling updates for @${me.username} (id=${me.id})... Press Ctrl+C to stop.`);

  let offset = 0;
  let running = true;

  const stop = (): void => {
    running = false;
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);

  while (running) {
    try {
      const updates = await api.getUpdates({
        offset,
        timeout: 25,
        allowed_updates: ['message', 'edited_message', 'callback_query'],
      });

      for (const update of updates) {
        offset = Math.max(offset, update.update_id + 1);
        if (!isTelegramUpdate(update)) continue;

        try {
          await processTelegramUpdate(update);
          console.log(`[update ${update.update_id}] processed`);
        } catch (err) {
          console.error(`[update ${update.update_id}] processing failed:`, err);
        }
      }
    } catch (err) {
      if (!running) break;
      console.error('Polling error, retrying in 3s:', err);
      await sleep(3000);
    }
  }

  console.log('Telegram polling stopped.');
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
