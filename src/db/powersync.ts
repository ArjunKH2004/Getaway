// Web: PowerSync Web SDK (wa-sqlite in a worker). Worker files are copied to public/@powersync
// by `npm run powersync:assets` (also run on postinstall).
import { PowerSyncDatabase } from '@powersync/web';
import { AppSchema } from './schema';

export const db = new PowerSyncDatabase({
  schema: AppSchema,
  database: { dbFilename: 'getaway.db', worker: '/@powersync/worker.js' },
  sync: { worker: '/@powersync/worker.js' },
});
