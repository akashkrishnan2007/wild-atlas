import './load-env';
import { closeScriptDb, scriptSql, startJobRun } from './db';

const main = async (): Promise<void> => {
  const job = await startJobRun('purge');
  const startedAt = Date.now();

  try {
    const sessions = await scriptSql`
      DELETE FROM location_session
      WHERE started_at < now() - interval '90 days'
      RETURNING id
    `;
    const notifications = await scriptSql`
      DELETE FROM notification
      WHERE created_at < now() - interval '90 days'
      RETURNING id
    `;
    const tokens = await scriptSql`
      DELETE FROM link_token
      WHERE expires_at < now() - interval '1 day'
      RETURNING id
    `;
    const updates = await scriptSql`
      DELETE FROM telegram_update
      WHERE received_at < now() - interval '30 days'
      RETURNING update_id
    `;
    const limits = await scriptSql`
      DELETE FROM rate_limit
      WHERE expires_at < now() - interval '1 day'
      RETURNING key
    `;

    const deleted = {
      location_session: (sessions as unknown as Array<unknown>).length,
      notification: (notifications as unknown as Array<unknown>).length,
      link_token: (tokens as unknown as Array<unknown>).length,
      telegram_update: (updates as unknown as Array<unknown>).length,
      rate_limit: (limits as unknown as Array<unknown>).length,
    };

    await job.finish({ deleted, durationMs: Date.now() - startedAt });
    console.log('Purge completed:', deleted);
  } catch (error) {
    await job.fail(error);
    throw error;
  }
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeScriptDb();
  });