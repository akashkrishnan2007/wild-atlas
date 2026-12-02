import './load-env';
import { Api } from 'grammy';
import { env } from '../lib/env';

const dropPending = process.argv.includes('--drop-pending');

if (!env.TELEGRAM_BOT_TOKEN) {
  console.error('TELEGRAM_BOT_TOKEN is not set.');
  process.exitCode = 1;
}

if (!env.TELEGRAM_WEBHOOK_URL) {
  console.error('TELEGRAM_WEBHOOK_URL is not set (e.g., https://your-domain.vercel.app/api/telegram/webhook).');
  process.exitCode = 1;
}

if (!env.TELEGRAM_WEBHOOK_SECRET) {
  console.error('TELEGRAM_WEBHOOK_SECRET is not set.');
  process.exitCode = 1;
}

const api = new Api(env.TELEGRAM_BOT_TOKEN);

const main = async (): Promise<void> => {
  console.log(`Setting webhook to ${env.TELEGRAM_WEBHOOK_URL}...`);

  const result = await api.setWebhook(env.TELEGRAM_WEBHOOK_URL, {
    secret_token: env.TELEGRAM_WEBHOOK_SECRET,
    allowed_updates: ['message', 'edited_message', 'callback_query'],
    drop_pending_updates: dropPending,
  });

  if (!result) throw new Error('Telegram API returned false');

  const info = await api.getWebhookInfo();
  console.log('Webhook info:', {
    url: info.url,
    has_custom_certificate: info.has_custom_certificate,
    pending_update_count: info.pending_update_count,
    last_error_date: info.last_error_date,
    last_error_message: info.last_error_message,
    max_connections: info.max_connections,
    allowed_updates: info.allowed_updates,
  });

  console.log('✓ Webhook set successfully.');
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});