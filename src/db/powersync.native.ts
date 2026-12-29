// iOS / Android: PowerSync React Native SDK on op-sqlite.
import { PowerSyncDatabase } from '@powersync/react-native';
import { AppSchema } from './schema';

export const db = new PowerSyncDatabase({
  schema: AppSchema,
  database: { dbFilename: 'getaway.db' },
});
