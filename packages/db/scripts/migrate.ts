import { migrateDatabase } from '../src/index.ts';
import { readConnection } from './connection.ts';

await migrateDatabase({ connectionString: readConnection() });
process.stdout.write('Migrations applied\n');
