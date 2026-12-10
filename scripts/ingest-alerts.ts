import { ingestAlerts } from '@/lib/alerts/ingest';
import { closeDb, db } from '@/db/client';

const main = async (): Promise<void> => {
  const result = await ingestAlerts({ force: true });
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb().catch(() => undefined);
    void db;
  });
